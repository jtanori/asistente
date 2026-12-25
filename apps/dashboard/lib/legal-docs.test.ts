import { describe, expect, it } from "vitest";
import { loadSeedLegalContent, tryLoadLegalDoc } from "./legal-docs";

describe("legal docs seed/fallback", () => {
  it("ships approved public legal documents in the repo snapshot", () => {
    for (const slug of ["privacy-policy", "terms", "data-rights"] as const) {
      const doc = tryLoadLegalDoc(`${slug}.md`);
      expect(doc, `${slug}.md should exist`).not.toBeNull();
      expect(doc?.status, `${slug}.md should be approved`).toBe("approved");
    }
  });

  it("loads bilingual ES/EN bodies for every public document", () => {
    const content = loadSeedLegalContent();
    for (const slug of ["privacy-policy", "terms", "data-rights"] as const) {
      expect(content.documents[slug]?.es?.trim()).toBeTruthy();
      expect(content.documents[slug]?.en?.trim()).toBeTruthy();
    }
  });
});
