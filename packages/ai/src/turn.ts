import type { LeadField, SupportedLocale } from "@ab/core";
import { zodResponseFormat } from "openai/helpers/zod";
import { getLlmClient, getLlmModel } from "./client.ts";
import type { UsageReport } from "./client.ts";
import type { ChatTurn, KnowledgeEntry } from "./knowledge.ts";
import { parseStructuredOutput } from "./parse.ts";
import { buildTurnSystemPrompt } from "./prompts.ts";
import { turnSchema } from "./schemas.ts";
import type { TurnModelOutput } from "./schemas.ts";

export interface GenerateTurnInput {
  businessName: string;
  tone: string;
  defaultLanguage: SupportedLocale;
  supportedLanguages: readonly SupportedLocale[];
  maxLength: number;
  knowledge: KnowledgeEntry[];
  history: ChatTurn[];
  text: string;
  requiredLeadFields: LeadField[];
  handoffEnabled: boolean;
  /** C3: receives the token usage of the completion (optional, additive). */
  onUsage?: (usage: UsageReport) => void;
}

export type TurnResult = TurnModelOutput;

/**
 * Code-level safety net for the unified turn:
 *  - usedKnowledgeIds only keeps ids that exist in the provided knowledge
 *  - "knowledge" without any valid citation degrades to "decline" (never a silent
 *    ungrounded factual answer, even when the tenant has no knowledge loaded)
 *  - "chitchat" never hands off unless the customer explicitly asked for a person
 *  - decline / explicit escalation / empty reply are handoff candidates; the
 *    caller still gates handoff on config.handoff.enabled
 */
export function applyTurnSafety(
  model: TurnModelOutput,
  validKnowledgeIds: ReadonlySet<string>,
): TurnResult {
  const usedKnowledgeIds = model.usedKnowledgeIds.filter((id) => validKnowledgeIds.has(id));
  let answerType = model.answerType;
  let needsHuman = model.needsHuman;
  let handoffReason = model.handoffReason;

  if (answerType === "knowledge" && usedKnowledgeIds.length === 0) {
    answerType = "decline";
    needsHuman = true;
    handoffReason = handoffReason ?? "knowledge_gap";
  }

  if (model.reply.trim().length === 0) {
    answerType = "decline";
    needsHuman = true;
    handoffReason = handoffReason ?? "empty_reply";
  }

  if (answerType === "chitchat") {
    if (model.explicitEscalation) {
      needsHuman = true;
      handoffReason = handoffReason ?? "explicit_escalation";
    } else {
      needsHuman = false;
      handoffReason = null;
    }
    return { ...model, answerType, needsHuman, handoffReason, usedKnowledgeIds: [] };
  }

  if (model.explicitEscalation) {
    needsHuman = true;
    handoffReason = handoffReason ?? "explicit_escalation";
  }

  if (answerType === "decline") {
    needsHuman = true;
    handoffReason = handoffReason ?? "decline";
  }

  return { ...model, answerType, needsHuman, handoffReason, usedKnowledgeIds };
}

/** Unified single LLM call: classify + decide + write the reply. */
export async function generateTurn(input: GenerateTurnInput): Promise<TurnResult> {
  const completion = await getLlmClient().chat.completions.create({
    model: getLlmModel(),
    temperature: 0,
    messages: [
      {
        role: "system",
        content: buildTurnSystemPrompt({
          businessName: input.businessName,
          tone: input.tone,
          defaultLanguage: input.defaultLanguage,
          supportedLanguages: input.supportedLanguages,
          maxLength: input.maxLength,
          knowledge: input.knowledge,
          history: input.history,
          requiredLeadFields: input.requiredLeadFields,
          handoffEnabled: input.handoffEnabled,
        }),
      },
      { role: "user", content: input.text },
    ],
    response_format: zodResponseFormat(turnSchema, "turn"),
  });

  if (completion.usage && input.onUsage) {
    input.onUsage({
      promptTokens: completion.usage.prompt_tokens,
      completionTokens: completion.usage.completion_tokens,
      totalTokens: completion.usage.total_tokens,
    });
  }

  const content = completion.choices[0]?.message.content;
  const model = parseStructuredOutput(content, turnSchema);
  return applyTurnSafety(model, new Set(input.knowledge.map((item) => item.id)));
}
