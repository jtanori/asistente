import type { SupportedLocale } from "@ab/core";
import { zodResponseFormat } from "openai/helpers/zod";
import { parseStructuredOutput } from "./classify.ts";
import { getLlmClient, getLlmModel } from "./client.ts";
import type { UsageReport } from "./client.ts";
import { applyKnowledgeSafety } from "./knowledge.ts";
import type { ChatTurn, KnowledgeEntry, ReplyResult } from "./knowledge.ts";
import { buildReplySystemPrompt } from "./prompts.ts";
import { replySchema } from "./schemas.ts";

export interface GenerateReplyInput {
  businessName: string;
  tone: string;
  language: SupportedLocale;
  maxLength: number;
  knowledge: KnowledgeEntry[];
  history: ChatTurn[];
  text: string;
  /**
   * Chitchat (e.g. greetings) may be grounded without citing knowledge.
   * Only waives the zero-citation check when the model itself reported
   * grounded=true and did not cite any (invalid) id.
   */
  allowUncited?: boolean;
  /** C3: receives the token usage of the completion (optional, additive). */
  onUsage?: (usage: UsageReport) => void;
}

/** Grounded reply. temperature 0.3, structured output, then the safety net. */
export async function generateReply(input: GenerateReplyInput): Promise<ReplyResult> {
  const completion = await getLlmClient().chat.completions.create({
    model: getLlmModel(),
    temperature: 0.3,
    messages: [
      {
        role: "system",
        content: buildReplySystemPrompt({
          businessName: input.businessName,
          tone: input.tone,
          language: input.language,
          maxLength: input.maxLength,
          knowledge: input.knowledge,
          history: input.history,
        }),
      },
      { role: "user", content: input.text },
    ],
    response_format: zodResponseFormat(replySchema, "reply"),
  });

  if (completion.usage && input.onUsage) {
    input.onUsage({
      promptTokens: completion.usage.prompt_tokens,
      completionTokens: completion.usage.completion_tokens,
      totalTokens: completion.usage.total_tokens,
    });
  }

  const content = completion.choices[0]?.message.content;
  const model = parseStructuredOutput(content, replySchema);

  return applyKnowledgeSafety({
    knowledge: input.knowledge,
    model,
    ...(input.allowUncited !== undefined ? { allowUncited: input.allowUncited } : {}),
  });
}
