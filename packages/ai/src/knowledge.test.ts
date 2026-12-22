import { describe, expect, it } from "vitest";
import { NO_KNOWLEDGE_MARKER, buildKnowledgeBlock } from "./knowledge.ts";
import type { KnowledgeEntry } from "./knowledge.ts";

const KNOWLEDGE: KnowledgeEntry[] = [
  {
    id: "kn-checkin",
    question: "¿A qué hora es el check-in?",
    answer: "El check-in es a partir de las 15:00.",
    locale: "es",
  },
  {
    id: "kn-wifi",
    question: "Is there Wi-Fi?",
    answer: "Yes, Wi-Fi is available throughout the house.",
    locale: "en",
  },
];

describe("buildKnowledgeBlock", () => {
  it("renders each item as an [id] (locale) Q/A pair", () => {
    const block = buildKnowledgeBlock(KNOWLEDGE);

    expect(block).toContain("[kn-checkin] (es) Q: ¿A qué hora es el check-in?");
    expect(block).toContain("A: El check-in es a partir de las 15:00.");
    expect(block).toContain("[kn-wifi] (en) Q: Is there Wi-Fi?");
  });

  it("says explicitly when there is no approved information", () => {
    expect(buildKnowledgeBlock([])).toBe(NO_KNOWLEDGE_MARKER);
    expect(NO_KNOWLEDGE_MARKER).toBe("(no approved information available)");
  });
});
