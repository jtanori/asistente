import { describe, expect, it } from "vitest";
import { translate } from "./i18n";
import { deriveHomeNextSteps, homeNextStepDescription } from "./home-next-steps";
import type { Summary } from "./types";

const EMPTY: Summary = {
  openConversations: 0,
  automatedConversations: 0,
  activeHandoffs: 0,
  newLeads: 0,
  failedMessages: 0,
  pendingReservations: 0,
  knowledgeGaps: 0,
  knowledgeDrafts: 0,
  lastEventAt: null,
};

describe("deriveHomeNextSteps", () => {
  it("returns no steps when all real counters are zero", () => {
    expect(deriveHomeNextSteps(EMPTY)).toEqual([]);
  });

  it("orders actionable items by priority and caps the list", () => {
    const steps = deriveHomeNextSteps({
      ...EMPTY,
      activeHandoffs: 2,
      pendingReservations: 1,
      knowledgeGaps: 3,
      knowledgeDrafts: 1,
      failedMessages: 4,
      newLeads: 5,
    });
    expect(steps.map((step) => step.id)).toEqual([
      "handoffs",
      "pendingReservations",
      "knowledge",
      "failedMessages",
    ]);
  });

  it("only includes knowledge when gaps or drafts exist and includes new leads when room remains", () => {
    const steps = deriveHomeNextSteps({
      ...EMPTY,
      knowledgeDrafts: 2,
      newLeads: 3,
    });
    expect(steps.map((step) => step.id)).toEqual(["knowledge", "newLeads"]);
  });

  it("localizes descriptions with real counters", () => {
    const knowledge = deriveHomeNextSteps({ ...EMPTY, knowledgeGaps: 2, knowledgeDrafts: 1 })[0];
    expect(knowledge).toBeDefined();
    const es = translate("es", "home.nextSteps.knowledge.description", { gaps: 2, drafts: 1 });
    const en = translate("en", "home.nextSteps.knowledge.description", { gaps: 2, drafts: 1 });
    expect(homeNextStepDescription(knowledge!, (key, vars) => translate("es", key, vars), {
      ...EMPTY,
      knowledgeGaps: 2,
      knowledgeDrafts: 1,
    })).toContain("2");
    expect(es).toContain("2");
    expect(en).toContain("1");
  });
});
