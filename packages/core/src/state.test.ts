import { describe, expect, it } from "vitest";
import { InvalidTransitionError, shouldAutoRespond, transition } from "./state.ts";
import type { ConversationAction, ConversationOwner } from "./types.ts";

const OWNERS: ConversationOwner[] = ["automated", "handoff_requested", "human_owned"];
const ACTIONS: ConversationAction[] = ["request_handoff", "acknowledge", "release", "resolve"];

const LEGAL: Record<ConversationOwner, ConversationAction[]> = {
  automated: ["request_handoff", "acknowledge"],
  handoff_requested: ["acknowledge", "release", "resolve"],
  human_owned: ["release", "resolve"],
};

describe("conversation state machine", () => {
  it("walks the happy path automated → handoff_requested → human_owned → automated", () => {
    expect(transition("automated", "request_handoff")).toBe("handoff_requested");
    expect(transition("handoff_requested", "acknowledge")).toBe("human_owned");
    expect(transition("human_owned", "release")).toBe("automated");
    expect(transition("handoff_requested", "resolve")).toBe("automated");
    expect(transition("automated", "acknowledge")).toBe("human_owned");
    expect(transition("handoff_requested", "release")).toBe("automated");
    expect(transition("human_owned", "resolve")).toBe("automated");
  });

  it("accepts exactly the legal transitions and throws on every other combination", () => {
    for (const owner of OWNERS) {
      for (const action of ACTIONS) {
        const legal = LEGAL[owner].includes(action);
        if (legal) {
          expect(() => transition(owner, action)).not.toThrow();
        } else {
          expect(() => transition(owner, action)).toThrow(InvalidTransitionError);
        }
      }
    }
  });

  it("refuses a direct jump from automated to human_owned without an acknowledged action", () => {
    // `acknowledge` is the sanctioned path from automated to human_owned;
    // release/resolve are not valid shortcuts out of automated.
    expect(transition("automated", "acknowledge")).toBe("human_owned");
    expect(() => transition("automated", "release")).toThrow(InvalidTransitionError);
    expect(() => transition("automated", "resolve")).toThrow(InvalidTransitionError);
    expect(() => transition("human_owned", "request_handoff")).toThrow(InvalidTransitionError);
  });

  it("reports the owner and action on illegal transitions", () => {
    try {
      transition("human_owned", "request_handoff");
      expect.unreachable("should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidTransitionError);
      const typed = error as InvalidTransitionError;
      expect(typed.name).toBe("InvalidTransitionError");
      expect(typed.owner).toBe("human_owned");
      expect(typed.action).toBe("request_handoff");
      expect(typed.message).toContain("human_owned + request_handoff");
    }
  });
});

describe("shouldAutoRespond", () => {
  it("is true only for automated", () => {
    for (const owner of OWNERS) {
      expect(shouldAutoRespond(owner)).toBe(owner === "automated");
    }
  });

  it("never auto-responds once a human is involved", () => {
    expect(shouldAutoRespond("handoff_requested")).toBe(false);
    expect(shouldAutoRespond("human_owned")).toBe(false);
  });
});
