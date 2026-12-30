import { describe, expect, it } from "vitest";
import { validateDraftConfig, validatePublishConfig } from "./validate.ts";
import { getVerticalPack } from "./verticals.ts";
import type { TenantConfig } from "./schema.ts";
import type { ValidationResult } from "./validate.ts";

function baseConfig() {
  return {
    schemaVersion: 1,
    business: {
      name: "Casa Pelícano (Demo)",
      languages: ["es", "en"],
      defaultLanguage: "es",
    },
    assistant: {
      enabled: true,
      tone: "friendly",
      fallback: "polite_decline",
      autoReplyEnabled: true,
    },
    modules: {
      faq: true,
      leadCapture: true,
      humanHandoff: true,
      vacationRental: true,
      tours: false,
      restaurant: false,
    },
    lead: { requiredFields: ["name", "service", "date", "partySize"] },
    handoff: { enabled: false, businessHoursOnly: false },
    notifications: {},
  };
}

function expectOk(result: ValidationResult): TenantConfig {
  if (!result.ok) {
    throw new Error(`expected ok, got: ${JSON.stringify(result.issues)}`);
  }
  return result.config;
}

function expectIssues(result: ValidationResult): string[] {
  if (result.ok) throw new Error("expected failure, got ok");
  return result.issues.map((issue) => issue.path);
}

describe("validateDraftConfig", () => {
  it("accepts a valid config and applies defaults", () => {
    const config = expectOk(validateDraftConfig(baseConfig()));

    expect(config.schemaVersion).toBe(1);
    expect(config.business.timezone).toBe("America/Hermosillo");
    expect(config.assistant.maxReplyLength).toBe(900);
    expect(config.lead.requiredFields).toEqual(["name", "service", "date", "partySize"]);
  });

  it("rejects a defaultLanguage that is not in languages", () => {
    const input = {
      ...baseConfig(),
      business: { ...baseConfig().business, languages: ["es"], defaultLanguage: "en" },
    };

    const result = validateDraftConfig(input);
    expect(result.ok).toBe(false);
    expect(expectIssues(result)).toEqual(["business.defaultLanguage"]);
  });

  it("rejects a malformed config with the offending path", () => {
    const input = { ...baseConfig(), assistant: { ...baseConfig().assistant, maxReplyLength: 10 } };
    const result = validateDraftConfig(input);

    expect(result.ok).toBe(false);
    expect(expectIssues(result)).toEqual(["assistant.maxReplyLength"]);
  });

  it("rejects a handoff webhook url that is not a url", () => {
    const input = {
      ...baseConfig(),
      handoff: { enabled: true, notifyWebhookUrl: "not-a-url", businessHoursOnly: false },
    };

    expect(validateDraftConfig(input).ok).toBe(false);
  });

  it("rejects an invalid owner alert phone or template language", () => {
    const badPhone = {
      ...baseConfig(),
      notifications: {
        ownerAlerts: { enabled: true, phone: "521555000000", templateName: "owner_alert", templateLanguage: "es" },
      },
    };
    expect(expectIssues(validateDraftConfig(badPhone))).toEqual(["notifications.ownerAlerts.phone"]);

    const badLanguage = {
      ...baseConfig(),
      notifications: {
        ownerAlerts: { enabled: true, phone: "+521555000000", templateName: "owner_alert", templateLanguage: "spanish" },
      },
    };
    expect(expectIssues(validateDraftConfig(badLanguage))).toEqual([
      "notifications.ownerAlerts.templateLanguage",
    ]);
  });
});

describe("validatePublishConfig", () => {
  it("publishes a draft that has no handoff webhook url", () => {
    const config = expectOk(validatePublishConfig(baseConfig()));
    expect(config.handoff.enabled).toBe(false);
  });

  it("blocks publishing when handoff is enabled without a webhook url", () => {
    const input = { ...baseConfig(), handoff: { enabled: true, businessHoursOnly: false } };

    expect(validateDraftConfig(input).ok).toBe(true);
    expect(expectIssues(validatePublishConfig(input))).toEqual(["handoff.notifyWebhookUrl"]);
  });

  it("blocks publishing when human_handoff fallback is set but handoff is disabled", () => {
    const input = {
      ...baseConfig(),
      assistant: { ...baseConfig().assistant, fallback: "human_handoff" },
    };

    expect(validateDraftConfig(input).ok).toBe(true);
    expect(expectIssues(validatePublishConfig(input))).toEqual(["assistant.fallback"]);
  });

  it("blocks publishing when handoff is enabled but the module is off", () => {
    const input = {
      ...baseConfig(),
      modules: { ...baseConfig().modules, humanHandoff: false },
      handoff: {
        enabled: true,
        notifyWebhookUrl: "https://hooks.make.com/abc",
        businessHoursOnly: false,
      },
    };

    expect(expectIssues(validatePublishConfig(input))).toEqual(["modules.humanHandoff"]);
  });

  it("publishes a fully consistent handoff configuration", () => {
    const input = {
      ...baseConfig(),
      assistant: { ...baseConfig().assistant, fallback: "human_handoff" },
      handoff: {
        enabled: true,
        notifyWebhookUrl: "https://hooks.make.com/abc",
        businessHoursOnly: true,
      },
    };

    const config = expectOk(validatePublishConfig(input));
    expect(config.handoff.notifyWebhookUrl).toBe("https://hooks.make.com/abc");
    expect(config.assistant.fallback).toBe("human_handoff");
  });

  it("requires phone, templateName and templateLanguage when owner alerts are enabled", () => {
    const input = {
      ...baseConfig(),
      notifications: { ownerAlerts: { enabled: true } },
    };

    expect(expectIssues(validatePublishConfig(input))).toEqual([
      "notifications.ownerAlerts.phone",
      "notifications.ownerAlerts.templateName",
      "notifications.ownerAlerts.templateLanguage",
    ]);

    const valid = expectOk(
      validatePublishConfig({
        ...baseConfig(),
        notifications: {
          ownerAlerts: {
            enabled: true,
            phone: "+521555000000",
            templateName: "owner_alert",
            templateLanguage: "es_MX",
          },
        },
      }),
    );
    expect(valid.notifications.ownerAlerts?.templateLanguage).toBe("es_MX");
  });
});

describe("vertical pack and structured restaurant fields", () => {
  it("defaults existing configs to generic pack without changing publishability", () => {
    const config = expectOk(validatePublishConfig(baseConfig()));
    expect(config.business.verticalId).toBe("generic");
    expect(config.business.packVersion).toBe("1.0.0");
    expect(config.hours).toBeUndefined();
    expect(config.policies).toBeUndefined();
  });

  it("preserves unknown keys through draft validation", () => {
    const config = expectOk(
      validateDraftConfig({
        ...baseConfig(),
        customField: { keep: true },
        business: { ...baseConfig().business, legacyCode: "abc" },
      }),
    ) as TenantConfig & { customField?: { keep: boolean } };
    expect(config.customField).toEqual({ keep: true });
    expect((config.business as unknown as { legacyCode?: string }).legacyCode).toBe("abc");
  });

  it("validates structured hours, policies and business facts", () => {
    const restaurant = {
      ...baseConfig(),
      business: {
        ...baseConfig().business,
        verticalId: "restaurant",
        packVersion: getVerticalPack("restaurant").version,
        address: "Av. Principal 100",
        mapsUrl: "https://maps.example.com/casa",
        currency: "MXN",
      },
      hours: {
        blocks: [
          {
            key: "dinner",
            enabled: true,
            days: ["thu", "fri", "sat"],
            open: "18:00",
            close: "23:00",
          },
        ],
        lastSeatingMinutesBeforeClose: 30,
        holidayClosures: ["2026-12-25"],
      },
      policies: { reservations: "recommended", pets: "terrace_only" },
    };
    const config = expectOk(validatePublishConfig(restaurant));
    expect(config.business.address).toBe("Av. Principal 100");
    expect(config.hours?.blocks[0]?.key).toBe("dinner");
    expect(config.policies?.reservations).toBe("recommended");

    expect(expectIssues(validateDraftConfig({ ...restaurant, business: { ...restaurant.business, mapsUrl: "bad" } }))).toEqual([
      "business.mapsUrl",
    ]);
    expect(
      expectIssues(
        validateDraftConfig({
          ...restaurant,
          business: { ...restaurant.business, currency: "mxn" },
        }),
      ),
    ).toEqual(["business.currency"]);
    const trimmed = expectOk(
      validateDraftConfig({
        ...restaurant,
        business: { ...restaurant.business, address: "  Av. Principal 100  " },
      }),
    );
    expect(trimmed.business.address).toBe("Av. Principal 100");
    expect(
      expectIssues(
        validateDraftConfig({
          ...restaurant,
          hours: { ...restaurant.hours, blocks: [{ ...restaurant.hours.blocks[0], open: "25:00" }] },
        }),
      ),
    ).toContain("hours.blocks.0.open");
    expect(
      expectIssues(
        validateDraftConfig({
          ...restaurant,
          hours: { ...restaurant.hours, holidayClosures: ["2026-02-31"] },
        }),
      ),
    ).toContain("hours.holidayClosures.0");
  });

  it("requires restaurant address, reservation policy and confirmed hours on publish", () => {
    const incomplete = {
      ...baseConfig(),
      business: { ...baseConfig().business, verticalId: "restaurant", address: undefined },
    };
    expect(expectIssues(validatePublishConfig(incomplete))).toEqual([
      "business.address",
      "policies.reservations",
      "hours.blocks",
    ]);
  });
});

describe("lead required fields with time capture", () => {
  it("accepts time and rejects unknown lead fields", () => {
    const base = {
      schemaVersion: 1,
      business: {
        name: "Casa Prueba",
        timezone: "America/Hermosillo",
        languages: ["es"],
        defaultLanguage: "es",
      },
      assistant: {
        enabled: true,
        tone: "friendly",
        fallback: "polite_decline",
        autoReplyEnabled: true,
        maxReplyLength: 900,
      },
      modules: {
        faq: true,
        leadCapture: true,
        humanHandoff: false,
        vacationRental: false,
        tours: false,
        restaurant: false,
      },
      lead: { requiredFields: ["name", "date", "time", "partySize"] },
      handoff: { enabled: false, businessHoursOnly: false },
      notifications: {},
    };
    expect(validateDraftConfig(base).ok).toBe(true);
    expect(validateDraftConfig({ ...base, lead: { requiredFields: ["unknown"] } }).ok).toBe(
      false,
    );
  });
});

describe("additional business type packs", () => {
  it("registers vacation rental and tours packs with truthful metadata and capabilities", () => {
    const rental = getVerticalPack("vacationRental");
    expect(rental.name.es).toBe("Renta vacacional");
    expect(rental.name.en).toBe("Vacation rental");
    expect(rental.moduleKey).toBe("vacationRental");
    expect(rental.vocabulary.leads).toEqual({ es: "Solicitudes", en: "Requests" });
    expect(rental.vocabulary.catalog).toEqual({ es: "Propiedades", en: "Properties" });
    expect(rental.hoursBlocks.map((block) => block.key)).toEqual(["checkin", "support"]);
    expect(rental.capabilities.realTimeAvailability).toBe(false);

    const tours = getVerticalPack("tours");
    expect(tours.name).toEqual({ es: "Tours", en: "Tours" });
    expect(tours.moduleKey).toBe("tours");
    expect(tours.vocabulary.catalog).toEqual({ es: "Tours", en: "Tours" });
    expect(tours.hoursBlocks.map((block) => block.key)).toEqual(["hours"]);
    expect(tours.capabilities.realTimeAvailability).toBe(false);
    expect(getVerticalPack("restaurant").capabilities.realTimeAvailability).toBe(false);
    expect(getVerticalPack("generic").moduleKey).toBeNull();

    const agency = getVerticalPack("agency");
    expect(agency.name).toEqual({ es: "Agencia", en: "Agency" });
    expect(agency.description.es).toContain("servicios");
    expect(agency.vocabulary).toEqual({
      lead: { es: "Prospecto", en: "Lead" },
      leads: { es: "Prospectos", en: "Leads" },
      catalog: { es: "Servicios", en: "Services" },
      catalogItem: { es: "Servicio", en: "Service" },
    });
    expect(agency.hoursBlocks.map((block) => block.key)).toEqual(["hours"]);
    expect(agency.moduleKey).toBeNull();
    expect(agency.capabilities.realTimeAvailability).toBe(false);
    expect(agency.defaultLeadFields).toEqual(["name", "service", "date"]);
  });

  it("publishes vacation rental, tours and agency without restaurant-only requirements", () => {
    for (const verticalId of ["vacationRental", "tours", "agency"] as const) {
      const pack = getVerticalPack(verticalId);
      const config = expectOk(
        validatePublishConfig({
          ...baseConfig(),
          business: {
            ...baseConfig().business,
            verticalId,
            packVersion: pack.version,
          },
        }),
      );
      expect(config.business.verticalId).toBe(verticalId);
      expect(config.business.packVersion).toBe(pack.version);
    }
  });

  it("keeps restaurant publish requirements isolated to the restaurant pack", () => {
    const incompleteRestaurant = {
      ...baseConfig(),
      business: { ...baseConfig().business, verticalId: "restaurant" },
    };
    expect(expectIssues(validatePublishConfig(incompleteRestaurant))).toEqual([
      "business.address",
      "policies.reservations",
      "hours.blocks",
    ]);
  });
});
