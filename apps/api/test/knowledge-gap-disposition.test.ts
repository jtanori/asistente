import { describe, expect, it } from "vitest";
import { knowledgeGapKey } from "../src/services/knowledge-gap-disposition.ts";

describe("knowledgeGapKey", () => {
  it("hashes normalized question + NUL + locale deterministically", () => {
    const es = knowledgeGapKey("cuanto cuesta", "es");
    expect(es).toMatch(/^[0-9a-f]{64}$/);
    expect(knowledgeGapKey("cuanto cuesta", "es")).toBe(es);
    expect(knowledgeGapKey("cuanto cuesta", "en")).not.toBe(es);
    expect(knowledgeGapKey("cuanto cuesta", null)).not.toBe(es);
    expect(knowledgeGapKey("cuanto cuesta", undefined)).toBe(
      knowledgeGapKey("cuanto cuesta", null),
    );
    expect(es).toBe(
      "4c291ca6e0ef104b0cc0e5e0d407664a9bad283696d6132b0f03d5778d47160f",
    );
  });
});
