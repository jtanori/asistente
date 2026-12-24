import type { PreviewAnswerType, PreviewHistoryTurn } from "./types";

export const PREVIEW_TEXT_MAX = 2000;
export const PREVIEW_HISTORY_MAX = 10;
export const PREVIEW_HISTORY_CHARS_MAX = 4000;

export const PREVIEW_EXAMPLES = [
  { label: "Hola", text: "Hola" },
  { label: "¿A qué hora es el check-in?", text: "¿A qué hora es el check-in?" },
  { label: "Hello", text: "Hello" },
  { label: "What time is check-in?", text: "What time is check-in?" },
] as const;

export function trimPreviewHistory(turns: PreviewHistoryTurn[]): PreviewHistoryTurn[] {
  const trimmed = turns
    .slice(-PREVIEW_HISTORY_MAX)
    .map((turn) => ({
      role: turn.role,
      content: turn.content.slice(0, PREVIEW_TEXT_MAX),
    }));
  let totalChars = trimmed.reduce((sum, turn) => sum + turn.content.length, 0);
  while (totalChars > PREVIEW_HISTORY_CHARS_MAX && trimmed.length > 1) {
    const dropped = trimmed.shift();
    if (!dropped) break;
    totalChars -= dropped.content.length;
  }
  return trimmed;
}

export function languageLabel(locale: string | null | undefined): string {
  if (locale === "es") return "Español";
  if (locale === "en") return "Inglés";
  return locale ?? "—";
}

export function answerTypeLabel(answerType: PreviewAnswerType | null): string {
  if (answerType === "chitchat") return "Charla";
  if (answerType === "knowledge") return "Conocimiento";
  if (answerType === "decline") return "Sin respuesta aprobada";
  return "—";
}

export const LEAD_FIELD_LABELS: Record<string, string> = {
  name: "Nombre",
  service: "Servicio",
  date: "Fecha",
  partySize: "Personas",
};
