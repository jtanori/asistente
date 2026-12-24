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

function dateTimeFormatterFor(timeZone?: string | null): Intl.DateTimeFormat {
  const zone = resolveTimeZone(timeZone);
  let formatter = dateTimeFormatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("es-MX", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: zone,
    });
    dateTimeFormatters.set(zone, formatter);
  }
  return formatter;
}

function timeFormatterFor(timeZone?: string | null): Intl.DateTimeFormat {
  const zone = resolveTimeZone(timeZone);
  let formatter = timeFormatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("es-MX", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: zone,
    });
    timeFormatters.set(zone, formatter);
  }
  return formatter;
}

export function formatDateTime(iso: string | null | undefined, timeZone?: string | null): string {
  if (!iso) return "—";
  return dateTimeFormatterFor(timeZone).format(new Date(iso));
}

export function formatTime(iso: string | null | undefined, timeZone?: string | null): string {
  if (!iso) return "—";
  return timeFormatterFor(timeZone).format(new Date(iso));
}

export const OWNER_LABELS: Record<string, string> = {
  automated: "Asistente",
  handoff_requested: "Espera atención",
  human_owned: "La atiende una persona",
};

/** 8px dot only — colour lives in globals.css, never inline. */
export const OWNER_DOT_CLASS: Record<string, string> = {
  automated: "dot",
  handoff_requested: "dot dot-espera",
  human_owned: "dot dot-persona",
};

export const LEAD_STATUS_LABELS: Record<string, string> = {
  new: "Nuevo",
  contacted: "Contactado",
  converted: "Convertido",
  lost: "Perdido",
};

export const INTENT_LABELS: Record<string, string> = {
  faq_question: "Pregunta",
  service_inquiry: "Servicio",
  booking_request: "Reserva",
  complaint: "Queja",
  greeting: "Saludo",
  escalation_request: "Escalación",
  other: "Consulta",
  thanks: "Agradecimiento",
  bye: "Despedida",
};
