import { expect, test } from "vitest";
import { listVerticalPacks, getVerticalPack } from "@ab/config";
import { createTranslator, LOCALES } from "./i18n";
import {
  LEAD_FIELD_KEYS,
  leadFieldGuidanceFor,
  leadFieldLabel,
  listLeadFieldGuidance,
  recommendedLeadFieldsSummary,
} from "./lead-field-guidance";

test("all packs provide non-empty guidance and recommendations in ES and EN", () => {
  for (const pack of listVerticalPacks()) {
    for (const locale of LOCALES) {
      const t = createTranslator(locale);
      const guidance = listLeadFieldGuidance(pack.id, locale, t);
      expect(guidance.map((item) => item.key)).toEqual([...LEAD_FIELD_KEYS]);
      for (const item of guidance) {
        expect(item.label.trim().length).toBeGreaterThan(0);
        expect(item.description.trim().length).toBeGreaterThan(0);
        expect(item.example.trim().length).toBeGreaterThan(0);
        expect(item.impact.trim().length).toBeGreaterThan(0);
        expect(item.description).not.toContain("assistant.leadFields.");
        expect(item.description).not.toMatch(/\{[a-z]+\}/);
        expect(item.recommended).toBe(
          pack.defaultLeadFields.includes(item.key),
        );
        expect(item.describedBy).toBe(
          `assistant-lead-field-${item.key}-description`,
        );
      }
      const summary = recommendedLeadFieldsSummary(pack.id, locale, t);
      expect(summary).not.toContain("{fields}");
      for (const field of pack.defaultLeadFields) {
        expect(summary).toContain(
          leadFieldLabel(pack, locale, t, field as (typeof LEAD_FIELD_KEYS)[number]),
        );
      }
    }
  }
});

test("service label follows pack vocabulary only for vacation rental and tours", () => {
  const es = createTranslator("es");
  const en = createTranslator("en");

  expect(
    leadFieldGuidanceFor("generic", "es", es, "service").label,
  ).toBe("Servicio");
  expect(
    leadFieldGuidanceFor("restaurant", "es", es, "service").label,
  ).toBe("Servicio");
  expect(
    leadFieldGuidanceFor("agency", "es", es, "service").label,
  ).toBe("Servicio");
  expect(
    leadFieldGuidanceFor("vacationRental", "es", es, "service").label,
  ).toBe("Propiedad");
  expect(leadFieldGuidanceFor("tours", "es", es, "service").label).toBe("Tour");

  expect(
    leadFieldGuidanceFor("vacationRental", "en", en, "service").label,
  ).toBe("Property");
  expect(leadFieldGuidanceFor("tours", "en", en, "service").label).toBe("Tour");
  expect(leadFieldGuidanceFor("agency", "en", en, "service").label).toBe(
    "Service",
  );

  expect(
    leadFieldGuidanceFor("tours", "es", es, "service").description,
  ).toContain("Tour");
  expect(leadFieldGuidanceFor("tours", "es", es, "name").description).toContain(
    "Solicitud",
  );
  expect(
    leadFieldGuidanceFor("generic", "es", es, "service").description,
  ).toBe("Servicio que solicita la persona.");
  expect(
    leadFieldGuidanceFor("restaurant", "es", es, "service").description,
  ).toBe("Servicio que solicita la persona.");
  expect(
    leadFieldGuidanceFor("agency", "en", en, "service").description,
  ).toBe("Requested Service: what the person is asking about.");
  expect(
    en("assistant.leadFields.intro", { lead: "Lead" }),
  ).toContain("record a request with missing data");
});

test("agency defaults recommend three fields while other packs recommend four", () => {
  const es = createTranslator("es");
  const restaurant = listLeadFieldGuidance("restaurant", "es", es);
  expect(restaurant.filter((item) => item.recommended).map((item) => item.key)).toEqual(
    getVerticalPack("restaurant").defaultLeadFields,
  );
  const agency = listLeadFieldGuidance("agency", "es", es);
  expect(agency.filter((item) => item.recommended).map((item) => item.key)).toEqual(
    ["name", "service", "date"],
  );
  expect(recommendedLeadFieldsSummary("agency", "es", es)).toBe(
    "Recomendado por el paquete: Nombre, Servicio, Fecha",
  );
});
