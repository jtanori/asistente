import { getVerticalPack, type VerticalId, type VerticalPack } from "@ab/config";
import type { LeadField } from "@/lib/config-model";
import type { Locale, MessageKey, Translator } from "@/lib/i18n";

export const LEAD_FIELD_KEYS = [
  "name",
  "service",
  "date",
  "time",
  "partySize",
] as const satisfies readonly LeadField[];

export type ReservationLeadField = (typeof LEAD_FIELD_KEYS)[number];

const BASE_LABEL_KEYS: Record<ReservationLeadField, MessageKey> = {
  name: "leadField.name",
  service: "leadField.service",
  date: "leadField.date",
  time: "leadField.time",
  partySize: "leadField.partySize",
};

function isReservationLeadField(field: LeadField): field is ReservationLeadField {
  return (LEAD_FIELD_KEYS as readonly string[]).includes(field);
}

export interface LeadFieldGuidance {
  key: ReservationLeadField;
  label: string;
  description: string;
  example: string;
  impact: string;
  recommended: boolean;
  describedBy: string;
}

export function leadFieldLabel(
  pack: VerticalPack,
  locale: Locale,
  t: Translator,
  field: ReservationLeadField,
): string {
  if (
    field === "service" &&
    (pack.id === "vacationRental" || pack.id === "tours")
  ) {
    return pack.vocabulary.catalogItem[locale];
  }
  return t(BASE_LABEL_KEYS[field]);
}

export function leadFieldGuidanceFor(
  verticalId: VerticalId,
  locale: Locale,
  t: Translator,
  field: ReservationLeadField,
): LeadFieldGuidance {
  const pack = getVerticalPack(verticalId);
  const lead = pack.vocabulary.lead[locale];
  const item =
    pack.id === "vacationRental" || pack.id === "tours"
      ? pack.vocabulary.catalogItem[locale]
      : t("leadField.service");
  return {
    key: field,
    label: leadFieldLabel(pack, locale, t, field),
    description: t(`assistant.leadFields.description.${field}` as MessageKey, {
      lead,
      item,
    }),
    example: t(`assistant.leadFields.example.${field}` as MessageKey, {
      lead,
      item,
    }),
    impact: t("assistant.leadFields.impact", { lead, item }),
    recommended: pack.defaultLeadFields.includes(field),
    describedBy: `assistant-lead-field-${field}-description`,
  };
}

export function listLeadFieldGuidance(
  verticalId: VerticalId,
  locale: Locale,
  t: Translator,
): LeadFieldGuidance[] {
  return LEAD_FIELD_KEYS.filter(isReservationLeadField).map((field) =>
    leadFieldGuidanceFor(verticalId, locale, t, field),
  );
}

export function recommendedLeadFieldsSummary(
  verticalId: VerticalId,
  locale: Locale,
  t: Translator,
): string {
  const pack = getVerticalPack(verticalId);
  const fields = pack.defaultLeadFields
    .filter(isReservationLeadField)
    .map((field) => leadFieldLabel(pack, locale, t, field))
    .join(", ");
  return t("assistant.leadFields.packageSummary", { fields });
}
