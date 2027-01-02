import { describe, expect, it } from "vitest";
import { filterHelpSections, HELP_SECTIONS } from "./help-sections";
import { createTranslator } from "./i18n";
import es from "./i18n/messages/es.json";

describe("HELP_SECTIONS", () => {
  it("has unique ids and internal route links only", () => {
    const ids = HELP_SECTIONS.map((section) => section.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const section of HELP_SECTIONS) {
      expect(section.href.startsWith("/")).toBe(true);
      expect(section.href.startsWith("#")).toBe(false);
    }
  });

  it("every section has ES copy keys", () => {
    const dictionary = es as Record<string, string>;
    for (const section of HELP_SECTIONS) {
      expect(dictionary[section.titleKey]).toBeTruthy();
      expect(dictionary[section.bodyKey]).toBeTruthy();
      expect(dictionary[section.nextKey]).toBeTruthy();
      expect(dictionary[section.linkKey]).toBeTruthy();
    }
  });

  it("filters guides using normalized localized content", () => {
    const t = createTranslator("es");
    expect(filterHelpSections(HELP_SECTIONS, "  ", t)).toHaveLength(HELP_SECTIONS.length);
    const matches = filterHelpSections(HELP_SECTIONS, "whatsapp", t);
    expect(matches.length).toBeGreaterThan(0);
    expect(filterHelpSections(HELP_SECTIONS, "zzz-no-match", t)).toEqual([]);
  });
});
