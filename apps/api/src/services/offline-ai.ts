import type { Classification, Intent, LeadDraft, SupportedLocale } from "@ab/core";
import type { GenerateReplyInput, ReplyResult } from "@ab/ai";
import { FALLBACK_NO_HANDOFF, GREETING_REPLY } from "../copy.ts";
import type { AiGateway } from "./ai-gateway.ts";

/**
 * Deterministic offline classifier + reply generator.
 *
 * Used only when no real OpenAI credential is configured, so the pipeline can
 * be exercised end to end. It never calls an external service.
 */

const ENGLISH_MARKERS = new Set([
  "the", "is", "are", "do", "does", "can", "you", "your", "we", "for", "and",
  "how", "much", "what", "when", "where", "have", "there", "included", "cost",
  "night", "time", "check", "hi", "hello", "thanks", "please", "there",
]);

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

  const name = text.match(/me llamo ([a-záéíóúñ ]{2,40})/);
  if (name?.[1]) draft.name = name[1].trim();

  const party = text.match(/(\d+) (personas|adultos|gente|people|adults)/);
  if (party?.[1]) draft.partySize = Number(party[1]);

  const date = text.match(/(\d{4}-\d{2}-\d{2}|\d{1,2} de [a-z]+)/);
  if (date?.[1]) draft.date = date[1];

  return Object.keys(draft).length > 0 ? draft : undefined;
}

export function offlineClassify(text: string): Classification {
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
  const booking = /(reserva|reservar|booking|disponibilidad|available|alojamiento)/.test(normalized);
  const service = /(precio|cuanto cuesta|cost|price|incluye|servicio|tour|pesca|kayak|charters?)\b/.test(
    normalized,
  );
  const greeting =
    /^(hola|buenas|buenos dias|buenas tardes|hello|hi|hey|good morning|good afternoon)\b/.test(
      normalized,
    ) && !hasQuestion;

  let intent: Intent = "other";
  if (explicitEscalation) intent = "escalation_request";
  else if (complaint) intent = "complaint";
  else if (hasQuestion) intent = "faq_question";
  else if (booking) intent = "booking_request";
  else if (service) intent = "service_inquiry";
  else if (greeting) intent = "greeting";

  const isLead = intent === "booking_request" || intent === "service_inquiry";
  const lead = isLead ? extractLead(normalized) : undefined;

  return {
    language,
    intent,
    isLead,
    explicitEscalation,
    confidence: intent === "other" ? 0.4 : 0.8,
    ...(lead ? { lead } : {}),
  };
}

export function offlineReply(input: GenerateReplyInput): ReplyResult {
  const normalized = normalize(input.text);

  // Question marks live in the raw text: normalize() strips punctuation.
  const asksSomething = input.text.includes("?");

  if (
    !asksSomething &&
    /^(hola|buenas|hello|hi|gracias|thanks|thank you|thank you very much)\b/.test(normalized)
  ) {
    return {
      reply: GREETING_REPLY[input.language],
      grounded: true,
      escalate: false,
      escalationReason: null,
      usedKnowledgeIds: [],
    };
  }

  const queryTokens = tokens(input.text);
  let best: { id: string; answer: string; score: number } | null = null;

  for (const item of input.knowledge) {
    const questionTokens = tokens(item.question);
    if (questionTokens.size === 0) continue;

    let overlap = 0;
    for (const token of queryTokens) if (questionTokens.has(token)) overlap += 1;
    if (overlap === 0) continue;

    const score = overlap / Math.max(queryTokens.size, questionTokens.size);
    if (!best || score > best.score) best = { id: item.id, answer: item.answer, score };
  }

  if (best && best.score >= 0.34) {
    return {
      reply: best.answer,
      grounded: true,
      escalate: false,
      escalationReason: null,
      usedKnowledgeIds: [best.id],
    };
  }

  return {
    reply: FALLBACK_NO_HANDOFF[input.language],
    grounded: false,
    escalate: true,
    escalationReason: "knowledge_gap",
    usedKnowledgeIds: [],
  };
}

export const offlineAi: AiGateway = {
  classify: async (text) => offlineClassify(text),
  generateReply: async (input) => offlineReply(input),
};
