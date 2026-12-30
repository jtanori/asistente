import { getVerticalPack, lockedSafetyRuleById, type VerticalPack } from "@ab/config";
import { leadFieldLabel } from "./format";
import type { MessageKey, Translator } from "./i18n";
import type { PreviewAnswerType, PreviewHistoryTurn } from "./types";

export const PREVIEW_TEXT_MAX = 2000;
export const PREVIEW_HISTORY_MAX = 10;
export const PREVIEW_HISTORY_CHARS_MAX = 4000;

export const PREVIEW_EXAMPLES: ReadonlyArray<{ key: MessageKey }> = [
  { key: "preview.example.greeting" },
  { key: "preview.example.checkin" },
  { key: "preview.example.hello" },
  { key: "preview.example.checkinEn" },
];

export const PREVIEW_SCENARIOS: ReadonlyArray<{
  key: MessageKey;
  group: "general" | "safety";
}> = [
  { key: "preview.scenario.hours", group: "general" },
  { key: "preview.scenario.catalog", group: "general" },
  { key: "preview.scenario.reservation", group: "general" },
  { key: "preview.scenario.unknown", group: "general" },
  { key: "preview.scenario.allergy", group: "safety" },
  { key: "preview.scenario.largeGroup", group: "safety" },
  { key: "preview.scenario.complaint", group: "safety" },
  { key: "preview.scenario.reservationChange", group: "safety" },
];

export function previewScenarioText(
  key: MessageKey,
  pack: VerticalPack | null,
  locale: "es" | "en",
  t: Translator,
): string {
  if (key === "preview.scenario.catalog") {
    const activePack = pack ?? getVerticalPack("generic");
    return t(key, {
      catalog: activePack.vocabulary.catalog[locale].toLocaleLowerCase(),
    });
  }
  return t(key);
}

export function previewSafetyRuleLabel(
  ruleId: string | null | undefined,
  locale: "es" | "en",
): string | null {
  if (!ruleId) return null;
  const rule = lockedSafetyRuleById(ruleId);
  return rule ? rule.name[locale] : ruleId;
}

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

export function languageLabel(locale: string | null | undefined, t: Translator): string {
  if (locale === "es") return t("config.locale.es");
  if (locale === "en") return t("config.locale.en");
  return locale ?? "—";
}

export function answerTypeLabel(
  answerType: PreviewAnswerType | null,
  t: Translator,
): string {
  if (answerType === "chitchat") return t("preview.answerType.chitchat");
  if (answerType === "knowledge") return t("preview.answerType.knowledge");
  if (answerType === "decline") return t("preview.answerType.decline");
  return "—";
}

export function previewLeadFieldLabel(field: string, t: Translator): string {
  return leadFieldLabel(field, t);
}
