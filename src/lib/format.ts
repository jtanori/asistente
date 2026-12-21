const TIME_ZONE = "America/Hermosillo";

const timeFormatter = new Intl.DateTimeFormat("es-MX", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: TIME_ZONE,
});

const dateTimeFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: TIME_ZONE,
});

export function fmtTime(value: Date | string): string {
  return timeFormatter.format(typeof value === "string" ? new Date(value) : value);
}

export function fmtDateTime(value: Date | string): string {
  return dateTimeFormatter.format(typeof value === "string" ? new Date(value) : value);
}

const STATUS_LABELS: Record<string, string> = {
  asistente: "Asistente",
  espera: "Espera atención",
  persona: "La atiende una persona",
};

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

const STATUS_DOTS: Record<string, string> = {
  asistente: "var(--text-faint)",
  espera: "var(--attention)",
  persona: "var(--accent)",
};

export function statusDotColor(status: string): string {
  return STATUS_DOTS[status] ?? "var(--text-faint)";
}

export const LEAD_STATUS_LABELS: Record<string, string> = {
  nuevo: "Nuevo",
  contactado: "Contactado",
  calificado: "Calificado",
  convertido: "Convertido",
  perdido: "Perdido",
};
