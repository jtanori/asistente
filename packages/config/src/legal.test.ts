import { describe, expect, it } from "vitest";
import {
  analyzeLegalContent,
  extractLegalPlaceholders,
  legalContentPatchSchema,
  legalContentSchema,
} from "./legal.ts";

describe("legal content schemas", () => {
  it("accepts a valid patch with optional locale documents and settings", () => {
    const parsed = legalContentPatchSchema.safeParse({
      settings: {
        entityName: "Wasistant, S.A. de C.V.",
        websiteUrl: "https://wasistant.com",
        arcoEmail: "privacidad@wasistant.com",
        lastUpdated: "2026-12-22",
      },
      documents: {
        "privacy-policy": { es: "Texto {{legal.entityName}}", en: null },
      },
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects invalid urls, emails and impossible calendar dates", () => {
    expect(
      legalContentPatchSchema.safeParse({
        settings: { websiteUrl: "not-a-url", arcoEmail: "bad", lastUpdated: "22-12-2026" },
      }).success,
    ).toBe(false);
    expect(
      legalContentPatchSchema.safeParse({ settings: { lastUpdated: "2026-02-31" } }).success,
    ).toBe(false);
    expect(
      legalContentPatchSchema.safeParse({ settings: { lastUpdated: "2026-02-28" } }).success,
    ).toBe(true);
  });

  it("extracts placeholder keys and analyzes unknown/unresolved/missing docs", () => {
    expect(
      extractLegalPlaceholders("{{legal.entityName}} y {{ legal.noticeUrl }} y {{legal.entityName}}"),
    ).toEqual(["entityName", "noticeUrl"]);

    const content = legalContentSchema.parse({
      settings: { entityName: "Wasistant" },
      documents: {
        "privacy-policy": {
          es: "{{legal.entityName}} {{legal.arcoEmail}} {{legal.bogus}}",
          en: "English without placeholders",
        },
        terms: { es: "" },
      },
    });

    const analysis = analyzeLegalContent(content);
    expect(analysis.unknown).toEqual([
      { slug: "privacy-policy", locale: "es", key: "bogus" },
    ]);
    expect(analysis.unresolved).toEqual([
      { slug: "privacy-policy", locale: "es", key: "arcoEmail" },
    ]);
    expect(analysis.missingDocuments).toEqual(["terms", "data-rights"]);
  });
});
