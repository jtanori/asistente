import type { LeadDraft, LeadField, SupportedLocale } from "./types.ts";

function hasValue(value: string | number | undefined): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  return Number.isFinite(value);
}

/**
 * Required-field logic lives in code, never in a model prompt.
 * Output keeps the order of `requiredFields` so results are deterministic.
 */
export function computeMissingFields(lead: LeadDraft, requiredFields: LeadField[]): LeadField[] {
  return requiredFields.filter((field) => !hasValue(lead[field]));
}

const QUESTIONS: Record<SupportedLocale, Record<LeadField, string>> = {
  es: {
    name: "me podrías indicar tu nombre",
    service: "qué servicio te interesa",
    date: "para qué fecha lo necesitas",
    time: "a qué hora te gustaría",
    partySize: "para cuántas personas",
  },
  en: {
    name: "could you tell me your name",
    service: "which service are you interested in",
    date: "what date do you need it for",
    time: "what time would you like",
    partySize: "how many people will there be",
  },
};

const OPENERS: Record<SupportedLocale, string> = {
  es: "Para poder ayudarte mejor, ",
  en: "So I can help you better, ",
};

const CONJUNCTIONS: Record<SupportedLocale, string> = {
  es: " y ",
  en: " and ",
};

/** Polite bilingual follow-up question. Returns "" when nothing is missing. */
export function buildMissingFieldsPrompt(missing: LeadField[], locale: SupportedLocale): string {
  if (missing.length === 0) return "";

  const parts = missing.map((field) => QUESTIONS[locale][field]);
  const head = parts.slice(0, -1);
  const tail = parts[parts.length - 1] ?? "";
  const body = head.length === 0 ? tail : `${head.join(", ")}${CONJUNCTIONS[locale]}${tail}`;

  return `${OPENERS[locale]}${body}?`;
}
