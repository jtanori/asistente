import { describe, expect, it } from "vitest";
import {
  DEFAULT_TIME_ZONE,
  normalizeTimeZone,
  resolveTenantTimeZone,
} from "../src/services/tenant-timezone.ts";

describe("normalizeTimeZone", () => {
  it("accepts valid IANA zones and trims whitespace", () => {
    expect(normalizeTimeZone(" America/Mexico_City ")).toBe("America/Mexico_City");
    expect(normalizeTimeZone("UTC")).toBe("UTC");
  });

  it("rejects missing, non-string and invalid zones", () => {
    expect(normalizeTimeZone(undefined)).toBeNull();
    expect(normalizeTimeZone(12)).toBeNull();
    expect(normalizeTimeZone("   ")).toBeNull();
    expect(normalizeTimeZone("Zona/Invalida")).toBeNull();
  });
});

describe("resolveTenantTimeZone", () => {
  it("prefers the published business timezone", () => {
    expect(
      resolveTenantTimeZone({
        publishedConfig: { business: { timezone: "America/Mexico_City" } },
        defaultTimezone: "America/Tijuana",
      }),
    ).toBe("America/Mexico_City");
  });

  it("falls back to the tenant default when published config is missing or invalid", () => {
    expect(
      resolveTenantTimeZone({
        publishedConfig: null,
        defaultTimezone: "America/Tijuana",
      }),
    ).toBe("America/Tijuana");
    expect(
      resolveTenantTimeZone({
        publishedConfig: { business: { timezone: "Bad/Zone" } },
        defaultTimezone: "America/Tijuana",
      }),
    ).toBe("America/Tijuana");
  });

  it("falls back to America/Hermosillo when all stored zones are invalid", () => {
    expect(
      resolveTenantTimeZone({
        publishedConfig: { business: { timezone: "Bad/Zone" } },
        defaultTimezone: "Also/Bad",
      }),
    ).toBe(DEFAULT_TIME_ZONE);
  });
});
