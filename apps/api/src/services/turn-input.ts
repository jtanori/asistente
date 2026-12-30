import type { GenerateTurnInput, TurnResult } from "@ab/ai";
import type { TenantConfig } from "@ab/config";
import type { LeadDraft, SupportedLocale } from "@ab/core";

export const HISTORY_LIMIT = 10;
export const HISTORY_MAX_CHARS = 4000;

export interface HistoryRow {
  sender: string;
  body: string;
}

export interface TurnKnowledgeRow {
  id: string;
  question: string;
  answer: string;
  locale: string;
}

export function leadDraftFromTurn(lead: TurnResult["lead"]): LeadDraft {
  if (!lead) return {};
  const draft: LeadDraft = {};
  if (lead.name) draft.name = lead.name;
  if (lead.service) draft.service = lead.service;
  if (lead.date) draft.date = lead.date;
  if (lead.time) draft.time = lead.time;
  if (lead.partySize !== null) draft.partySize = lead.partySize;
  if (lead.area) draft.area = lead.area;
  if (lead.notes) draft.notes = lead.notes;
  return draft;
}

/** Persisted rows arrive newest-first; reverse and trim to the shared budget. */
export function buildHistory(
  rows: HistoryRow[],
): Array<{ role: "user" | "assistant"; content: string }> {
  const mapped = rows
    .slice()
    .reverse()
    .map((item) => ({
      role: item.sender === "customer" ? ("user" as const) : ("assistant" as const),
      content: item.body,
    }));

  let totalChars = mapped.reduce((sum, item) => sum + item.content.length, 0);
  while (totalChars > HISTORY_MAX_CHARS && mapped.length > 1) {
    const dropped = mapped.shift();
    if (!dropped) break;
    totalChars -= dropped.content.length;
  }
  return mapped;
}

/**
 * Single place that maps config + knowledge + history to the AI gateway input,
 * shared by the real pipeline and the read-only preview.
 */
export function buildGenerateTurnInput(args: {
  config: TenantConfig;
  knowledge: ReadonlyArray<TurnKnowledgeRow>;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  text: string;
}): GenerateTurnInput {
  const { config, knowledge, history, text } = args;
  return {
    businessName: config.business.name,
    tone: config.assistant.tone,
    defaultLanguage: config.business.defaultLanguage,
    supportedLanguages: config.business.languages,
    maxLength: config.assistant.maxReplyLength,
    knowledge: knowledge.map((item) => ({
      id: item.id,
      question: item.question,
      answer: item.answer,
      locale: item.locale as SupportedLocale,
    })),
    history,
    text,
    requiredLeadFields: config.lead.requiredFields,
    handoffEnabled: config.handoff.enabled,
  };
}
