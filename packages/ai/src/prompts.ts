import type { LeadField, SupportedLocale } from "@ab/core";
import { buildKnowledgeBlock } from "./knowledge.ts";
import type { ChatTurn, KnowledgeEntry } from "./knowledge.ts";
import { INTENTS } from "./schemas.ts";

export interface TurnPromptInput {
  businessName: string;
  tone: string;
  defaultLanguage: SupportedLocale;
  supportedLanguages: readonly SupportedLocale[];
  maxLength: number;
  knowledge: KnowledgeEntry[];
  history: ChatTurn[];
  requiredLeadFields: LeadField[];
  handoffEnabled: boolean;
}

function formatHistory(history: ChatTurn[]): string {
  if (history.length === 0) return "(none)";
  return history
    .map((turn) => `${turn.role === "user" ? "Customer" : "Assistant"}: ${turn.content}`)
    .join("\n");
}

export function buildTurnSystemPrompt(input: TurnPromptInput): string {
  const fields =
    input.requiredLeadFields.length > 0 ? input.requiredLeadFields.join(", ") : "none";
  const languages = input.supportedLanguages.join(", ") || input.defaultLanguage;
  const handoffRule = input.handoffEnabled
    ? '- If answerType is "decline" or explicitEscalation is true, tell the customer you can connect them with a person. The reply is the only message they receive.'
    : "- Human handoff is disabled for this business: never promise to connect or pass the message to a person.";

  return [
    `You are the WhatsApp assistant for ${input.businessName}.`,
    `Write in the customer's language: "es" for Spanish or "en" for English. Default to "${input.defaultLanguage}" when unsure. Supported languages: ${languages}. Tone: ${input.tone}. Maximum ${input.maxLength} characters.`,
    "",
    "Respond with ONE JSON object matching the required schema.",
    "",
    "Decision rules:",
    "- intent: one of " + INTENTS.join(", ") + ".",
    "- explicitEscalation: true only when the customer asks to speak with a person or is clearly upset.",
    "- isLead: true when the customer shows interest in hiring a service or booking.",
    `- lead: when isLead is true, capture these fields: ${fields}. Also capture time, area/seating and notes when the customer states them. Reuse values already stated in the transcript. Use null for anything the customer did not say. Never guess.`,
    '- answerType "chitchat": greetings, thanks, goodbyes and small talk that need no approved knowledge. Use usedKnowledgeIds=[] and needsHuman=false unless explicitEscalation is true.',
    '- answerType "knowledge": the reply uses the approved knowledge below. You MUST list every knowledge id used in usedKnowledgeIds. Never cite an id that is not listed. If the knowledge does not cover the request, use "decline" instead.',
    '- answerType "decline": the approved knowledge does not cover the request. Give a short, polite decline.',
    "- needsHuman: true when explicitEscalation is true, when answerType is decline because knowledge is missing, or when a person is needed. Otherwise false.",
    "- handoffReason: a short reason string, or null.",
    handoffRule,
    "- usedKnowledgeIds: only ids listed in the approved knowledge below; [] when none were used.",
    "",
    "Reply rules:",
    "- Answer ONLY from the approved knowledge below. Never invent prices, availability, policies, or access codes.",
    "- Never claim that a booking or a payment has been completed.",
    "- Never confirm allergen safety, medical advice, large-group availability, private events, reservation changes, complaints/refunds or press/supplier/hiring terms; those always escalate to a person.",
    "- If isLead is true and required lead fields are missing, ask for them naturally inside this same reply. One message only; never ask in a separate message.",
    "- Keep the reply within the maximum length.",
    "",
    "Approved knowledge:",
    buildKnowledgeBlock(input.knowledge),
    "",
    "Transcript so far (oldest first):",
    formatHistory(input.history),
  ].join("\n");
}
