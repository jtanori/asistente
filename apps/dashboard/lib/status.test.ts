import { describe, expect, test } from "vitest";
import {
  CONFIGURATION_BADGE_VARIANT,
  OPERATIONAL_BADGE_VARIANT,
  OWNER_DOT_CLASS,
  OWNERSHIP_DOT_CLASS,
  SEVERE_ALLERGY_BADGE_CLASS,
} from "./status";

describe("Warm Coral status family maps", () => {
  test("operational statuses use distinct semantic badge variants", () => {
    expect(OPERATIONAL_BADGE_VARIANT.neutral).toBe("secondarySoft");
    expect(OPERATIONAL_BADGE_VARIANT.success).toBe("successSoft");
    expect(OPERATIONAL_BADGE_VARIANT.warning).toBe("warningSoft");
    expect(OPERATIONAL_BADGE_VARIANT.danger).toBe("destructiveSoft");
    expect(OPERATIONAL_BADGE_VARIANT.info).toBe("infoSoft");
    expect(OPERATIONAL_BADGE_VARIANT.brand).toBe("defaultSoft");
  });

  test("configuration lifecycle separates published, draft/unsaved and error states", () => {
    expect(CONFIGURATION_BADGE_VARIANT.production).toBe("successSoft");
    expect(CONFIGURATION_BADGE_VARIANT.draft).toBe("warningSoft");
    expect(CONFIGURATION_BADGE_VARIANT.unsaved).toBe("warningSoft");
    expect(CONFIGURATION_BADGE_VARIANT.error).toBe("destructiveSoft");
  });

  test("ownership dots keep assistant info-blue, attention warning, human indigo distinct", () => {
    expect(OWNERSHIP_DOT_CLASS.assistant).toContain("bg-info");
    expect(OWNERSHIP_DOT_CLASS.attention).toContain("bg-warning");
    expect(OWNERSHIP_DOT_CLASS.human).toContain("bg-human");
    expect(OWNER_DOT_CLASS.automated).toBe(OWNERSHIP_DOT_CLASS.assistant);
    expect(OWNER_DOT_CLASS.handoff_requested).toBe(OWNERSHIP_DOT_CLASS.attention);
    expect(OWNER_DOT_CLASS.human_owned).toBe(OWNERSHIP_DOT_CLASS.human);
  });

  test("severe allergy signal uses danger soft tokens and compact radius", () => {
    expect(SEVERE_ALLERGY_BADGE_CLASS).toContain("bg-destructive-soft");
    expect(SEVERE_ALLERGY_BADGE_CLASS).toContain("text-destructive-soft-foreground");
    expect(SEVERE_ALLERGY_BADGE_CLASS).toContain("rounded-md");
    expect(SEVERE_ALLERGY_BADGE_CLASS).not.toMatch(/#[0-9a-f]{3,6}/i);
  });
});
