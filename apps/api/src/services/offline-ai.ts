import type { LeadDraft, SupportedLocale } from "@ab/core";
import type { GenerateTurnInput, TurnResult } from "@ab/ai";
import { DECLINE_NO_HANDOFF, FALLBACK_NO_HANDOFF, GREETING_REPLY, HANDOFF_NOTICE } from "../copy.ts";
import type { AiGateway } from "./ai-gateway.ts";

/**
 * Deterministic offline turn generator.
 *
 * Used only when no real LLM credential is configured so the pipeline can be
 * exercised end to end. It never calls an external service.
 */

const ENGLISH_MARKERS = new Set([
  "the", "is", "are", "do", "does", "can", "you", "your", "we", "for", "and",
  "how", "much", "what", "when", "where", "have", "there", "included", "cost",
  "night", "time", "check", "hi", "hello", "thanks", "please", "there",
]);

interface OfflineClassification {
  language: SupportedLocale;
  intent: TurnResult["intent"];
  isLead: boolean;
  explicitEscalation: boolean;
  lead?: LeadDraft;
}

export function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(value: string): Set<string> {
  return new Set(normalize(value).split(" ").filter((word) => word.length > 1));
}

function detectLocale(text: string): SupportedLocale {
  const words = normalize(text).split(" ").filter(Boolean);
  let hits = 0;
  for (const word of words) if (ENGLISH_MARKERS.has(word)) hits += 1;
  return hits >= 2 ? "en" : "es";
}

function extractLead(text: string): LeadDraft | undefined {
  const draft: LeadDraft = {};
  const normalized = normalize(text);

  const name = normalized.match(/me llamo ([a-z ]{2,40})/);
  if (name?.[1]) draft.name = name[1].trim();

  const party = normalized.match(/(\d+) (personas|adultos|gente|people|adults)/);
  if (party?.[1]) draft.partySize = Number(party[1]);

  const date = normalized.match(/(\d{4}-\d{2}-\d{2}|\d{1,2} de [a-z]+)/);
  if (date?.[1]) draft.date = date[1];

  const time = text.match(/\b(?:a\s+las|at)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i);
  if (time?.[1]) draft.time = time[1].trim().toLowerCase();

  const area = normalized.match(/\b(terraza|interior|salon|barra|bar|patio|privado|private room|terrace|indoor)\b/);
  if (area?.[1]) draft.area = area[1].trim();

  return Object.keys(draft).length > 0 ? draft : undefined;
}

export function offlineClassify(text: string): OfflineClassification {
  const language = detectLocale(text);
  const normalized = normalize(text);

  const hasQuestion =
    text.includes("?") ||
    /^(que|cuando|donde|como|cuanto|cual|what|when|where|how|is there|do you|can you)\b/.test(
      normalized,
    );
  const explicitEscalation =
    /(persona|humano|gerente|manager|human being|speak to (someone|a person)|hablar con)/.test(
      normalized,
    );
  const complaint = /(queja|reclamo|problema|defectu|roto|angry|enojad|complaint|broken)/.test(
    normalized,
  );
  const booking = /(reserva|reservar|book(?:ing)?|disponibilidad|available|alojamiento)/.test(normalized);
  const service = /(precio|cuanto cuesta|cost|price|incluye|servicio|tour|pesca|kayak|charters?)\b/.test(
    normalized,
  );
  const greeting =
    /^(hola|buenas|buenos dias|buenas tardes|hello|hi|hey|good morning|good afternoon)\b/.test(
      normalized,
    ) && !hasQuestion;

  let intent: TurnResult["intent"] = "other";
  if (explicitEscalation) intent = "escalation_request";
  else if (complaint) intent = "complaint";
  else if (hasQuestion) intent = "faq_question";
  else if (booking) intent = "booking_request";
  else if (service) intent = "service_inquiry";
  else if (greeting) intent = "greeting";

  const isLead = intent === "booking_request" || intent === "service_inquiry";
  const lead = isLead ? extractLead(text) : undefined;

  return {
    language,
    intent,
    isLead,
    explicitEscalation,
    ...(lead ? { lead } : {}),
  };
}

function toTurnLead(draft: LeadDraft | undefined): TurnResult["lead"] {
  if (!draft) return null;
  return {
    name: draft.name ?? null,
    service: draft.service ?? null,
    date: draft.date ?? null,
    time: draft.time ?? null,
    partySize: draft.partySize ?? null,
    area: draft.area ?? null,
    notes: draft.notes ?? null,
  };
}

function findKnowledgeMatch(
  text: string,
  knowledge: GenerateTurnInput["knowledge"],
): { id: string; answer: string } | null {
  const queryTokens = tokens(text);
  let best: { id: string; answer: string; score: number } | null = null;

  for (const item of knowledge) {
    const questionTokens = tokens(item.question);
    if (questionTokens.size === 0) continue;

    let overlap = 0;
    for (const token of queryTokens) if (questionTokens.has(token)) overlap += 1;
    if (overlap === 0) continue;

    const score = overlap / Math.max(queryTokens.size, questionTokens.size);
    if (!best || score > best.score) best = { id: item.id, answer: item.answer, score };
  }

  return best && best.score >= 0.34 ? { id: best.id, answer: best.answer } : null;
}

export async function offlineTurn(input: GenerateTurnInput): Promise<TurnResult> {
  const cls = offlineClassify(input.text);
  const language: SupportedLocale = input.supportedLanguages.includes(cls.language)
    ? cls.language
    : input.defaultLanguage;
  const base = {
    language,
    explicitEscalation: cls.explicitEscalation,
    isLead: cls.isLead,
    lead: toTurnLead(cls.lead),
  };

  if (cls.explicitEscalation) {
    return {
      ...base,
      intent: "escalation_request",
      answerType: "decline",
      needsHuman: true,
      handoffReason: "explicit_escalation",
      usedKnowledgeIds: [],
      reply: input.handoffEnabled ? HANDOFF_NOTICE[language] : DECLINE_NO_HANDOFF[language],
    };
  }

  const normalized = normalize(input.text);
  const asksSomething = input.text.includes("?");
  const isChitchat =
    !asksSomething &&
    /^(hola|buenas|hello|hi|gracias|thanks|thank you|adios|bye)\b/.test(normalized);

  if (isChitchat || cls.intent === "greeting") {
    return {
      ...base,
      intent: "greeting",
      answerType: "chitchat",
      needsHuman: false,
      handoffReason: null,
      usedKnowledgeIds: [],
      reply: GREETING_REPLY[language],
    };
  }

  const knowledge = input.knowledge.filter(
    (item) => item.locale === undefined || item.locale === language,
  );
  const match = findKnowledgeMatch(input.text, knowledge);
  if (match) {
    return {
      ...base,
      intent: cls.intent,
      answerType: "knowledge",
      needsHuman: false,
      handoffReason: null,
      usedKnowledgeIds: [match.id],
      reply: match.answer,
    };
  }

  return {
    ...base,
    intent: cls.intent,
    answerType: "decline",
    needsHuman: true,
    handoffReason: "knowledge_gap",
    usedKnowledgeIds: [],
    reply: input.handoffEnabled ? FALLBACK_NO_HANDOFF[language] : DECLINE_NO_HANDOFF[language],
  };
}

export const offlineAi: AiGateway = {
  generateTurn: async (input) => offlineTurn(input),
};
