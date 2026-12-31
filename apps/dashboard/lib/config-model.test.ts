import { expect, test } from "vitest";
import {
  applyVerticalSelection,
  defaultConfig,
  previewVerticalSelection,
  isHandoffWebhookMissing,
  normalizeLoadedConfig,
  setAssistantFallback,
  setHandoffEnabled,
  setModuleEnabled,
  validateClient,
} from "./config-model";
import { createTranslator } from "./i18n";

const t = createTranslator("es");

test("normalizeLoadedConfig repairs legacy handoff dependencies", () => {
  const fromHandoff = normalizeLoadedConfig({
    handoff: { enabled: true },
    modules: { humanHandoff: false },
  });
  expect(fromHandoff.handoff.enabled).toBe(true);
  expect(fromHandoff.modules.humanHandoff).toBe(true);

  const fromFallback = normalizeLoadedConfig({
    assistant: { fallback: "human_handoff" },
    modules: { humanHandoff: false },
    handoff: { enabled: false },
  });
  expect(fromFallback.assistant.fallback).toBe("human_handoff");
  expect(fromFallback.handoff.enabled).toBe(true);
  expect(fromFallback.modules.humanHandoff).toBe(true);

  const untouched = normalizeLoadedConfig({
    assistant: { fallback: "polite_decline" },
    handoff: { enabled: false },
    modules: { humanHandoff: false },
  });
  expect(untouched.handoff.enabled).toBe(false);
  expect(untouched.modules.humanHandoff).toBe(false);
});

test("handoff editor helpers keep module and fallback coherent", () => {
  const config = defaultConfig("Casa Prueba");

  setHandoffEnabled(config, true);
  expect(config.handoff.enabled).toBe(true);
  expect(config.modules.humanHandoff).toBe(true);

  setHandoffEnabled(config, false);
  expect(config.handoff.enabled).toBe(false);
  expect(config.modules.humanHandoff).toBe(true);
  expect(config.assistant.fallback).toBe("polite_decline");

  setAssistantFallback(config, "human_handoff");
  expect(config.assistant.fallback).toBe("human_handoff");
  expect(config.handoff.enabled).toBe(true);
  expect(config.modules.humanHandoff).toBe(true);

  setModuleEnabled(config, "humanHandoff", false);
  expect(config.modules.humanHandoff).toBe(false);
  expect(config.handoff.enabled).toBe(false);
  expect(config.assistant.fallback).toBe("polite_decline");
});

test("publish validation explains the missing handoff webhook", () => {
  const config = defaultConfig("Casa Prueba");
  setHandoffEnabled(config, true);
  expect(isHandoffWebhookMissing(config)).toBe(true);

  const blocked = validateClient(config, t, "publish");
  expect(blocked.map((issue) => issue.path)).toContain("handoff.notifyWebhookUrl");

  config.handoff.notifyWebhookUrl = "https://hooks.example.test/handoff";
  expect(isHandoffWebhookMissing(config)).toBe(false);
  expect(validateClient(config, t, "publish")).toEqual([]);
});

test("normalizeLoadedConfig keeps the optional time lead field", () => {
  const normalized = normalizeLoadedConfig({
    lead: { requiredFields: ["name", "date", "time"] },
  });
  expect(normalized.lead.requiredFields).toEqual(["name", "date", "time"]);
});

test("applyVerticalSelection applies pack-driven defaults and module mapping", () => {
  const fresh = defaultConfig("Casa Prueba");
  const rental = applyVerticalSelection(fresh, "vacationRental");
  expect(rental.business).toMatchObject({
    verticalId: "vacationRental",
    packVersion: "1.0.0",
    currency: "MXN",
  });
  expect(rental.hours?.blocks.map((block) => block.key)).toEqual([
    "checkin",
    "support",
  ]);
  expect(rental.modules).toMatchObject({
    vacationRental: true,
    tours: false,
    restaurant: false,
    faq: true,
    leadCapture: true,
  });

  const tours = applyVerticalSelection(rental, "tours");
  expect(tours.business.verticalId).toBe("tours");
  expect(tours.modules).toMatchObject({
    vacationRental: false,
    tours: true,
    restaurant: false,
  });
  // Existing edited hours are preserved instead of being overwritten.
  expect(tours.hours?.blocks.map((block) => block.key)).toEqual([
    "checkin",
    "support",
  ]);
});

test("applyVerticalSelection preserves edited currency, hours and policies", () => {
  const edited = defaultConfig("Casa Prueba");
  edited.business.currency = "USD";
  edited.hours = {
    blocks: [
      {
        key: "custom",
        enabled: true,
        days: ["mon", "tue"],
        open: "10:00",
        close: "14:00",
      },
    ],
    lastSeatingMinutesBeforeClose: 15,
    holidayClosures: [],
  };
  edited.policies = { reservations: "required", pets: "yes" };
  const selected = applyVerticalSelection(edited, "vacationRental");
  expect(selected.business.currency).toBe("USD");
  expect(selected.hours?.blocks[0]?.key).toBe("custom");
  expect(selected.policies).toEqual({
    reservations: "required",
    pets: "yes",
  });
});

test("validateClient publish uses pack publish requirements", () => {
  const rental = applyVerticalSelection(defaultConfig("Casa Prueba"), "vacationRental");
  expect(validateClient(rental, t, "publish")).toEqual([]);
  const restaurant = applyVerticalSelection(defaultConfig("Casa Prueba"), "restaurant");
  const restaurantIssues = validateClient(restaurant, t, "publish").map(
    (issue) => issue.path,
  );
  expect(restaurantIssues).toEqual(
    expect.arrayContaining([
      "business.address",
      "policies.reservations",
      "hours.blocks",
    ]),
  );
});

test("applyVerticalSelection applies agency default lead fields and preserves custom ones", () => {
  const base = defaultConfig("Estudio Norte");
  const agency = applyVerticalSelection(base, "agency");
  expect(agency.business).toMatchObject({
    verticalId: "agency",
    packVersion: "1.0.0",
    currency: "MXN",
  });
  expect(agency.lead.requiredFields).toEqual(["name", "service", "date"]);
  expect(agency.hours?.blocks[0]?.key).toBe("hours");
  expect(agency.modules).toMatchObject({
    vacationRental: false,
    tours: false,
    restaurant: false,
  });
  expect(validateClient(agency, t, "publish")).toEqual([]);

  const customized = defaultConfig("Estudio Norte");
  customized.lead.requiredFields = ["name", "service"];
  const preserved = applyVerticalSelection(customized, "agency");
  expect(preserved.lead.requiredFields).toEqual(["name", "service"]);
});

test("normalizeLoadedConfig preserves all registered vertical pack ids", () => {
  for (const verticalId of ["vacationRental", "tours", "agency"] as const) {
    const normalized = normalizeLoadedConfig({
      business: { name: "Casa Prueba", verticalId },
    });
    expect(normalized.business.verticalId).toBe(verticalId);
  }
});


test("previewVerticalSelection returns the same next config as applyVerticalSelection", () => {
  for (const verticalId of ["generic", "restaurant", "vacationRental", "tours", "agency"] as const) {
    const base = defaultConfig("Casa Prueba");
    const preview = previewVerticalSelection(base, verticalId);
    const applied = applyVerticalSelection(base, verticalId);
    expect(preview.next).toEqual(applied);
    expect(base.business.verticalId).toBe("generic");
    expect(preview.impact.toVerticalId).toBe(verticalId);
    expect(preview.impact.fromVerticalId).toBe("generic");
  }
});

test("previewVerticalSelection reports defaulted vs preserved values", () => {
  const defaulted = previewVerticalSelection(defaultConfig("Casa Prueba"), "restaurant");
  expect(defaulted.impact.currency.outcome).toBe("defaulted");
  expect(defaulted.impact.leadFields.outcome).toBe("defaulted");
  expect(defaulted.impact.hours.outcome).toBe("created");
  expect(defaulted.impact.policies.outcome).toBe("created");
  expect(defaulted.impact.modules).toContainEqual({
    key: "restaurant",
    from: false,
    to: true,
  });
  expect(defaulted.impact.vocabularyChanged).toBe(true);

  const custom = defaultConfig("Casa Prueba");
  custom.business.currency = "USD";
  custom.lead.requiredFields = ["name", "service"];
  custom.hours = {
    blocks: [{ key: "custom", enabled: true, days: ["mon"], open: "09:00", close: "17:00" }],
    lastSeatingMinutesBeforeClose: 0,
    holidayClosures: [],
  };
  custom.policies = { pets: "Sí" };
  const preserved = previewVerticalSelection(custom, "restaurant");
  expect(preserved.impact.currency).toEqual({ outcome: "preserved", value: "USD" });
  expect(preserved.impact.leadFields.outcome).toBe("preserved");
  expect(preserved.impact.leadFields.next).toEqual(["name", "service"]);
  expect(preserved.impact.hours.outcome).toBe("preserved");
  expect(preserved.impact.policies.outcome).toBe("preserved");
  expect(preserved.next.business.currency).toBe("USD");
  expect(preserved.next.hours?.blocks[0]?.key).toBe("custom");
  expect(preserved.next.policies?.pets).toBe("Sí");
});
