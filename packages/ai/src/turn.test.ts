import { describe, expect, it } from "vitest";
import { applyTurnSafety } from "./turn.ts";
import type { TurnModelOutput } from "./schemas.ts";

function model(overrides: Partial<TurnModelOutput> = {}): TurnModelOutput {
  return {
    language: "es",
    intent: "faq_question",
    explicitEscalation: false,
    isLead: false,
    lead: null,
    answerType: "knowledge",
    needsHuman: false,
    handoffReason: null,
    usedKnowledgeIds: ["kn-checkin"],
    reply: "El check-in es a las 15:00.",
    ...overrides,
  };
}

const VALID_IDS = new Set(["kn-checkin", "kn-wifi"]);

describe("applyTurnSafety", () => {
  it("keeps a knowledge answer with a valid citation", () => {
    const result = applyTurnSafety(model(), VALID_IDS);

    expect(result.answerType).toBe("knowledge");
    expect(result.needsHuman).toBe(false);
    expect(result.usedKnowledgeIds).toEqual(["kn-checkin"]);
  });

  it("filters invented ids and degrades knowledge without valid citation to decline", () => {
    const result = applyTurnSafety(model({ usedKnowledgeIds: ["kn-invented"] }), VALID_IDS);

    expect(result.answerType).toBe("decline");
    expect(result.needsHuman).toBe(true);
    expect(result.handoffReason).toBe("knowledge_gap");
    expect(result.usedKnowledgeIds).toEqual([]);
  });

  it("degrades knowledge answers even when no knowledge is loaded", () => {
    const result = applyTurnSafety(model({ usedKnowledgeIds: [] }), new Set());

    expect(result.answerType).toBe("decline");
    expect(result.needsHuman).toBe(true);
  });

  it("never requires citations or handoff for chitchat", () => {
    const result = applyTurnSafety(
      model({
        intent: "greeting",
        answerType: "chitchat",
        needsHuman: true,
        handoffReason: "unnecessary",
        usedKnowledgeIds: ["kn-checkin"],
        reply: "¡Hola! ¿En qué te ayudo?",
      }),
      VALID_IDS,
    );

    expect(result.answerType).toBe("chitchat");
    expect(result.needsHuman).toBe(false);
    expect(result.handoffReason).toBeNull();
    expect(result.usedKnowledgeIds).toEqual([]);
  });

  it("preserves an explicit escalation inside chitchat", () => {
    const result = applyTurnSafety(
      model({
        intent: "greeting",
        explicitEscalation: true,
        answerType: "chitchat",
        needsHuman: false,
        usedKnowledgeIds: [],
        reply: "Te conecto con una persona.",
      }),
      VALID_IDS,
    );

    expect(result.answerType).toBe("chitchat");
    expect(result.needsHuman).toBe(true);
    expect(result.handoffReason).toBe("explicit_escalation");
  });

  it("marks decline and explicit escalation as handoff candidates", () => {
    const decline = applyTurnSafety(
      model({
        answerType: "decline",
        needsHuman: false,
        usedKnowledgeIds: [],
        reply: "No tengo esa información.",
      }),
      VALID_IDS,
    );
    expect(decline.needsHuman).toBe(true);
    expect(decline.handoffReason).toBe("decline");

    const escalated = applyTurnSafety(
      model({
        explicitEscalation: true,
        usedKnowledgeIds: ["kn-checkin"],
      }),
      VALID_IDS,
    );
    expect(escalated.needsHuman).toBe(true);
    expect(escalated.handoffReason).toBe("explicit_escalation");
  });

  it("degrades an empty reply to decline", () => {
    const result = applyTurnSafety(model({ reply: "   " }), VALID_IDS);

    expect(result.answerType).toBe("decline");
    expect(result.needsHuman).toBe(true);
    expect(result.handoffReason).toBe("empty_reply");
  });

  it("degrades an empty chitchat reply to decline", () => {
    const result = applyTurnSafety(
      model({ answerType: "chitchat", needsHuman: false, reply: "   " }),
      VALID_IDS,
    );

    expect(result.answerType).toBe("decline");
    expect(result.needsHuman).toBe(true);
    expect(result.handoffReason).toBe("empty_reply");
  });
});
