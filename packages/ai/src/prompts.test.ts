import { describe, expect, it } from "vitest";
import { buildClassificationSystemPrompt, buildReplySystemPrompt } from "./prompts.ts";
import { NO_KNOWLEDGE_MARKER } from "./knowledge.ts";
import type { KnowledgeEntry } from "./knowledge.ts";

describe("buildClassificationSystemPrompt", () => {
  it("states the language default and the required lead fields", () => {
    const prompt = buildClassificationSystemPrompt(["name", "date"]);

    expect(prompt).toContain('Default to "es" when unsure');
    expect(prompt).toContain("capture these fields: name, date");
    expect(prompt).toContain("escalation_request");
    expect(prompt).toContain("Never guess");
  });

  it("handles an empty required field list", () => {
    expect(buildClassificationSystemPrompt([])).toContain("capture these fields: none");
  });
});

describe("buildReplySystemPrompt", () => {
  const knowledge: KnowledgeEntry[] = [
    { id: "kn-checkin", question: "¿A qué hora es el check-in?", answer: "A las 15:00." },
  ];

  function build(knowledgeItems: KnowledgeEntry[]) {
    return buildReplySystemPrompt({
      businessName: "Casa Pelícano (Demo)",
      tone: "friendly",
      language: "es",
      maxLength: 900,
      knowledge: knowledgeItems,
      history: [
        { role: "user", content: "hola" },
        { role: "assistant", content: "Hola, ¿en qué te puedo ayudar?" },
      ],
    });
  }

  it("enforces the grounding rules", () => {
    const prompt = build(knowledge);

    expect(prompt).toContain("Answer ONLY from the approved knowledge below");
    expect(prompt).toContain("Never invent prices, availability, policies, or access codes");
    expect(prompt).toContain("Never claim that a booking or a payment has been completed");
    expect(prompt).toContain("grounded=false");
    expect(prompt).toContain(
      "Greetings, thank-you, and goodbye messages may be answered freely with grounded=true, escalate=false, and usedKnowledgeIds=[]",
    );
    expect(prompt).toContain("Maximum 900 characters");
    expect(prompt).toContain("[kn-checkin] Q:");
  });

  it("marks the absence of approved knowledge", () => {
    expect(build([])).toContain(NO_KNOWLEDGE_MARKER);
  });

  it("includes the transcript", () => {
    const prompt = build(knowledge);

    expect(prompt).toContain("Customer: hola");
    expect(prompt).toContain("Assistant: Hola, ¿en qué te puedo ayudar?");
  });
});
