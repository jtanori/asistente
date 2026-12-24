const dateTimeFormatter = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Hermosillo",
});

const timeFormatter = new Intl.DateTimeFormat("es-MX", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Hermosillo",
});

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return dateTimeFormatter.format(new Date(iso));
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return timeFormatter.format(new Date(iso));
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
