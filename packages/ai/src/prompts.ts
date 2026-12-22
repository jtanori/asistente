import type { LeadField } from "@ab/core";
import { buildKnowledgeBlock } from "./knowledge.ts";
import type { ChatTurn, KnowledgeEntry } from "./knowledge.ts";
import { INTENTS } from "./schemas.ts";

export function buildClassificationSystemPrompt(requiredLeadFields: LeadField[]): string {
  const fields = requiredLeadFields.length > 0 ? requiredLeadFields.join(", ") : "none";

  return [
    "You classify a single customer WhatsApp message for a small business.",
    "Respond with JSON that matches the required schema.",
    "",
    "Rules:",
    '- language: "es" for Spanish, "en" for English. Default to "es" when unsure.',
    `- intent: one of ${INTENTS.join(", ")}.`,
    "- explicitEscalation: true only when the customer asks to speak with a person or is clearly upset.",
    "- isLead: true when the customer shows interest in hiring a service or booking.",
    `- When isLead is true, capture these fields: ${fields}. Use null for anything the customer did not say. Never guess.`,
    "- confidence: a number between 0 and 1.",
  ].join("\n");
}

export interface ReplyPromptInput {
  businessName: string;
  tone: string;
  language: "es" | "en";
  maxLength: number;
  knowledge: KnowledgeEntry[];
  history: ChatTurn[];
}

function formatHistory(history: ChatTurn[]): string {
  if (history.length === 0) return "(none)";
  return history
    .map((turn) => `${turn.role === "user" ? "Customer" : "Assistant"}: ${turn.content}`)
    .join("\n");
}

export function buildReplySystemPrompt(input: ReplyPromptInput): string {
  const languageName = input.language === "es" ? "Spanish" : "English";

  return [
    `You are the WhatsApp assistant for ${input.businessName}.`,
    `Write in ${languageName}. Tone: ${input.tone}. Maximum ${input.maxLength} characters.`,
    "",
    "Rules:",
    "- Answer ONLY from the approved knowledge below.",
    "- Never invent prices, availability, policies, or access codes.",
    "- Never claim that a booking or a payment has been completed.",
    "- If the approved knowledge does not cover the question, set grounded=false, set escalate=true, and give a polite decline that offers to connect the customer with a person.",
    "- Greetings, thank-you, and goodbye messages may be answered freely with grounded=true, escalate=false, and usedKnowledgeIds=[] unless the customer asks for a person or a factual answer not covered below.",
    "- List every knowledge id you used in usedKnowledgeIds, using only ids that appear below. Use [] when none were used.",
    "",
    "Approved knowledge:",
    buildKnowledgeBlock(input.knowledge),
    "",
    "Transcript so far:",
    formatHistory(input.history),
  ].join("\n");
}
