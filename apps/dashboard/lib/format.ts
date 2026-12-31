import { formatUiLocale, normalizeLocale, type MessageKey, type Translator } from "./i18n";

export const DEFAULT_TIME_ZONE = "America/Hermosillo";

const timeZoneCache = new Map<string, string>();
const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>();
const timeFormatters = new Map<string, Intl.DateTimeFormat>();

export function resolveTimeZone(timeZone?: string | null): string {
  if (typeof timeZone !== "string") return DEFAULT_TIME_ZONE;
  const candidate = timeZone.trim();
  if (candidate.length === 0) return DEFAULT_TIME_ZONE;
  const cached = timeZoneCache.get(candidate);
  if (cached) return cached;
  try {
    new Intl.DateTimeFormat("es-MX", { timeZone: candidate }).format();
    timeZoneCache.set(candidate, candidate);
    return candidate;
  } catch {
    timeZoneCache.set(candidate, DEFAULT_TIME_ZONE);
    return DEFAULT_TIME_ZONE;
  }
}

function dateTimeFormatterFor(
  timeZone?: string | null,
  locale?: string | null,
): Intl.DateTimeFormat {
  const zone = resolveTimeZone(timeZone);
  const tag = formatUiLocale(normalizeLocale(locale));
  const key = `${zone}|${tag}`;
  let formatter = dateTimeFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(tag, {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: zone,
    });
    dateTimeFormatters.set(key, formatter);
  }
  return formatter;
}

function timeFormatterFor(
  timeZone?: string | null,
  locale?: string | null,
): Intl.DateTimeFormat {
  const zone = resolveTimeZone(timeZone);
  const tag = formatUiLocale(normalizeLocale(locale));
  const key = `${zone}|${tag}`;
  let formatter = timeFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(tag, {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: zone,
    });
    timeFormatters.set(key, formatter);
  }
  return formatter;
}

export function formatDateTime(
  iso: string | null | undefined,
  timeZone?: string | null,
  locale?: string | null,
): string {
  if (!iso) return "—";
  return dateTimeFormatterFor(timeZone, locale).format(new Date(iso));
}

export function formatTime(
  iso: string | null | undefined,
  timeZone?: string | null,
  locale?: string | null,
): string {
  if (!iso) return "—";
  return timeFormatterFor(timeZone, locale).format(new Date(iso));
}

export function formatNumber(
  value: number | null | undefined,
  locale?: string | null,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  try {
    return new Intl.NumberFormat(formatUiLocale(normalizeLocale(locale))).format(value);
  } catch {
    return String(value);
  }
}

export const OWNER_LABEL_KEYS: Record<string, MessageKey> = {
  automated: "owner.automated",
  handoff_requested: "owner.handoff_requested",
  human_owned: "owner.human_owned",
};

/** 8px status dot using ACME semantic tokens. */
export const OWNER_DOT_CLASS: Record<string, string> = {
  automated: "size-2 shrink-0 rounded-full bg-muted-foreground",
  handoff_requested: "size-2 shrink-0 rounded-full bg-warning",
  human_owned: "size-2 shrink-0 rounded-full bg-primary",
};

export const LEAD_STATUS_OPTIONS: ReadonlyArray<{
  value: string;
  labelKey: MessageKey;
}> = [
  { value: "new", labelKey: "leadStatus.new" },
  { value: "contacted", labelKey: "leadStatus.contacted" },
  { value: "converted", labelKey: "leadStatus.converted" },
  { value: "lost", labelKey: "leadStatus.lost" },
];

export const LEAD_STATUS_LABEL_KEYS: Record<string, MessageKey> = Object.fromEntries(
  LEAD_STATUS_OPTIONS.map((option) => [option.value, option.labelKey]),
);

export const INTENT_LABEL_KEYS: Record<string, MessageKey> = {
  faq_question: "intent.faq_question",
  service_inquiry: "intent.service_inquiry",
  booking_request: "intent.booking_request",
  complaint: "intent.complaint",
  greeting: "intent.greeting",
  escalation_request: "intent.escalation_request",
  other: "intent.other",
  thanks: "intent.thanks",
  bye: "intent.bye",
};

export const LEAD_FIELD_LABEL_KEYS: Record<string, MessageKey> = {
  name: "leadField.name",
  service: "leadField.service",
  date: "leadField.date",
  time: "leadField.time",
  partySize: "leadField.partySize",
  area: "leadField.area",
  notes: "leadField.notes",
};

export function ownerLabel(owner: string, t: Translator): string {
  const key = OWNER_LABEL_KEYS[owner];
  return key ? t(key) : owner;
}

export function leadStatusLabel(status: string, t: Translator): string {
  const key = LEAD_STATUS_LABEL_KEYS[status];
  return key ? t(key) : status;
}

export function intentLabel(intent: string, t: Translator): string {
  const key = INTENT_LABEL_KEYS[intent];
  return key ? t(key) : intent;
}

export function leadFieldLabel(field: string, t: Translator): string {
  const key = LEAD_FIELD_LABEL_KEYS[field];
  return key ? t(key) : field;
}
