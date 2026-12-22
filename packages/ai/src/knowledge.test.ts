import { describe, expect, it } from "vitest";
import {
  NO_KNOWLEDGE_MARKER,
  applyKnowledgeSafety,
  buildKnowledgeBlock,
} from "./knowledge.ts";
import type { KnowledgeEntry, ReplyModelOutput } from "./knowledge.ts";

const KNOWLEDGE: KnowledgeEntry[] = [
  {
    id: "kn-checkin",
    question: "¿A qué hora es el check-in?",
    answer: "El check-in es a partir de las 15:00.",
    locale: "es",
  },
  {
    id: "kn-wifi",
    question: "¿Hay Wi-Fi?",
    answer: "Sí, hay Wi-Fi en toda la casa.",
    locale: "es",
  },
];

function model(overrides: Partial<ReplyModelOutput>): ReplyModelOutput {
  return {
    reply: "El check-in es a partir de las 15:00.",
    grounded: true,
    escalate: false,
    escalationReason: null,
    usedKnowledgeIds: [],
    ...overrides,
  };
}

describe("buildKnowledgeBlock", () => {
  it("renders each item as an [id] Q/A pair", () => {
    const block = buildKnowledgeBlock(KNOWLEDGE);

    expect(block).toContain("[kn-checkin] Q: ¿A qué hora es el check-in?");
    expect(block).toContain("A: El check-in es a partir de las 15:00.");
    expect(block).toContain("[kn-wifi]");
  });

  it("says explicitly when there is no approved information", () => {
    expect(buildKnowledgeBlock([])).toBe(NO_KNOWLEDGE_MARKER);
    expect(NO_KNOWLEDGE_MARKER).toBe("(no approved information available)");
  });
});

describe("applyKnowledgeSafety", () => {
  it("drops knowledge ids that do not exist in the provided knowledge", () => {
    const result = applyKnowledgeSafety({
      knowledge: KNOWLEDGE,
      model: model({ usedKnowledgeIds: ["kn-checkin", "kn-made-up"] }),
    });

    expect(result.usedKnowledgeIds).toEqual(["kn-checkin"]);
    expect(result.grounded).toBe(true);
    expect(result.escalate).toBe(false);
  });

  it("treats a grounded claim that cites only unknown ids as ungrounded", () => {
    const result = applyKnowledgeSafety({
      knowledge: KNOWLEDGE,
      model: model({ usedKnowledgeIds: ["kn-invented"], reply: "La casa cuesta 100 pesos." }),
    });

    expect(result.grounded).toBe(false);
    expect(result.escalate).toBe(true);
    expect(result.usedKnowledgeIds).toEqual([]);
    expect(result.escalationReason).toBe("knowledge_gap");
  });

  it("treats a grounded claim with no citations as ungrounded when knowledge exists", () => {
    const result = applyKnowledgeSafety({
      knowledge: KNOWLEDGE,
      model: model({ usedKnowledgeIds: [] }),
    });

    expect(result.grounded).toBe(false);
    expect(result.escalate).toBe(true);
  });

  it("keeps a grounded claim when there is no knowledge at all", () => {
    const result = applyKnowledgeSafety({
      knowledge: [],
      model: model({ reply: "Hola, ¿en qué te puedo ayudar?", usedKnowledgeIds: [] }),
    });

    expect(result.grounded).toBe(true);
    expect(result.escalate).toBe(false);
    expect(result.usedKnowledgeIds).toEqual([]);
  });

  it("always escalates when the model reports it is not grounded", () => {
    const result = applyKnowledgeSafety({
      knowledge: KNOWLEDGE,
      model: model({
        grounded: false,
        escalate: false,
        escalationReason: null,
        usedKnowledgeIds: [],
      }),
    });

    expect(result.grounded).toBe(false);
    expect(result.escalate).toBe(true);
    expect(result.escalationReason).toBe("knowledge_gap");
  });

  it("keeps a model-provided escalation reason", () => {
    const result = applyKnowledgeSafety({
      knowledge: KNOWLEDGE,
      model: model({ grounded: false, escalate: true, escalationReason: "price_not_approved" }),
    });

    expect(result.escalationReason).toBe("price_not_approved");
    expect(result.escalate).toBe(true);
  });

  it("allowUncited keeps an uncited grounded reply grounded (greeting)", () => {
    const result = applyKnowledgeSafety({
      knowledge: KNOWLEDGE,
      model: model({ reply: "¡Hola! ¿En qué te ayudo?", usedKnowledgeIds: [] }),
      allowUncited: true,
    });

    expect(result.grounded).toBe(true);
    expect(result.escalate).toBe(false);
    expect(result.escalationReason).toBeNull();
    expect(result.usedKnowledgeIds).toEqual([]);
  });

  it("allowUncited does not override a model grounded=false signal", () => {
    const result = applyKnowledgeSafety({
      knowledge: KNOWLEDGE,
      model: model({
        reply: "No estoy seguro.",
        grounded: false,
        escalate: false,
        escalationReason: null,
        usedKnowledgeIds: [],
      }),
      allowUncited: true,
    });

    expect(result.grounded).toBe(false);
    expect(result.escalate).toBe(true);
    expect(result.escalationReason).toBe("knowledge_gap");
  });

  it("allowUncited still rejects invented citations", () => {
    const result = applyKnowledgeSafety({
      knowledge: KNOWLEDGE,
      model: model({ usedKnowledgeIds: ["kn-invented"] }),
      allowUncited: true,
    });

    expect(result.grounded).toBe(false);
    expect(result.escalate).toBe(true);
    expect(result.usedKnowledgeIds).toEqual([]);
  });

  it("rejects invented citations even when no knowledge exists", () => {
    const result = applyKnowledgeSafety({
      knowledge: [],
      model: model({ usedKnowledgeIds: ["kn-ghost"] }),
      allowUncited: true,
    });

    expect(result.grounded).toBe(false);
    expect(result.escalate).toBe(true);
    expect(result.usedKnowledgeIds).toEqual([]);
  });

  it("allowUncited preserves an explicit model escalation", () => {
    const result = applyKnowledgeSafety({
      knowledge: KNOWLEDGE,
      model: model({
        reply: "Te conecto con una persona.",
        grounded: true,
        escalate: true,
        escalationReason: "explicit_request",
        usedKnowledgeIds: [],
      }),
      allowUncited: true,
    });

    expect(result.grounded).toBe(true);
    expect(result.escalate).toBe(true);
    expect(result.escalationReason).toBe("explicit_request");
  });
});
