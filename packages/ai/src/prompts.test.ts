import { describe, expect, it } from "vitest";
import { NO_KNOWLEDGE_MARKER } from "./knowledge.ts";
import type { KnowledgeEntry } from "./knowledge.ts";
import { buildTurnSystemPrompt } from "./prompts.ts";

const knowledge: KnowledgeEntry[] = [
  { id: "kn-checkin", question: "¿A qué hora es el check-in?", answer: "A las 15:00.", locale: "es" },
  { id: "kn-wifi", question: "Is there Wi-Fi?", answer: "Yes.", locale: "en" },
];

function build(overrides: Partial<Parameters<typeof buildTurnSystemPrompt>[0]> = {}) {
  return buildTurnSystemPrompt({
    businessName: "Casa Pelícano (Demo)",
    tone: "friendly",
    defaultLanguage: "es",
    supportedLanguages: ["es", "en"],
    maxLength: 900,
    knowledge,
    history: [
      { role: "user", content: "hola" },
      { role: "assistant", content: "Hola, ¿en qué te puedo ayudar?" },
    ],
    requiredLeadFields: ["name", "date"],
    handoffEnabled: false,
    ...overrides,
  });
}

describe("buildTurnSystemPrompt", () => {
  it("includes business context, language default and required lead fields", () => {
    const prompt = build();

    expect(prompt).toContain("Casa Pelícano (Demo)");
    expect(prompt).toContain('Default to "es" when unsure');
    expect(prompt).toContain("capture these fields: name, date");
    expect(prompt).toContain("escalation_request");
    expect(prompt).toContain("Never guess");
    expect(prompt).toContain("Maximum 900 characters");
  });

  it("includes approved knowledge with ids and locales", () => {
    const prompt = build();

    expect(prompt).toContain("[kn-checkin] (es) Q: ¿A qué hora es el check-in?");
    expect(prompt).toContain("[kn-wifi] (en) Q: Is there Wi-Fi?");
    expect(build({ knowledge: [] })).toContain(NO_KNOWLEDGE_MARKER);
  });

  it("includes the transcript", () => {
    const prompt = build();

    expect(prompt).toContain("Customer: hola");
    expect(prompt).toContain("Assistant: Hola, ¿en qué te puedo ayudar?");
  });

  it("tells the model whether human handoff is available", () => {
    expect(build({ handoffEnabled: true })).toContain("tell the customer you can connect them with a person");
    expect(build({ handoffEnabled: false })).toContain(
      "never promise to connect or pass the message to a person",
    );
  });

  it("requires missing lead fields to be asked inside the same reply", () => {
    expect(build()).toContain("inside this same reply");
  });

  it("captures optional time, area and notes and warns never to confirm safety topics", () => {
    const prompt = build();
    expect(prompt).toContain("capture time, area/seating and notes");
    expect(prompt).toContain("Never confirm allergen safety");
  });
});
