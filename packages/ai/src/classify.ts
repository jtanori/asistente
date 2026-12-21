import type { Classification, LeadDraft, LeadField } from "@ab/core";
import { zodResponseFormat } from "openai/helpers/zod";
import type { z } from "zod";
import { getLlmClient, getLlmModel } from "./client.ts";
import type { UsageReport } from "./client.ts";
import { AiResponseError } from "./client.ts";
import { buildClassificationSystemPrompt } from "./prompts.ts";
import { classificationSchema } from "./schemas.ts";
import type { ClassificationModelOutput } from "./schemas.ts";

export function parseStructuredOutput<Schema extends z.ZodType>(
  content: string | null | undefined,
  schema: Schema,
): z.output<Schema> {
  if (!content) {
    throw new AiResponseError("The model returned an empty response");
  }

  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    throw new AiResponseError("The model returned invalid JSON");
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new AiResponseError("The model returned an unexpected payload");
  }
  return parsed.data;
}

function toClassification(raw: ClassificationModelOutput): Classification {
  const draft: LeadDraft = {};
  if (raw.lead) {
    if (raw.lead.name) draft.name = raw.lead.name;
    if (raw.lead.service) draft.service = raw.lead.service;
    if (raw.lead.date) draft.date = raw.lead.date;
    if (raw.lead.partySize !== null) draft.partySize = raw.lead.partySize;
  }

  const hasLeadFields = Object.keys(draft).length > 0;

  return {
    language: raw.language,
    intent: raw.intent,
    isLead: raw.isLead,
    explicitEscalation: raw.explicitEscalation,
    confidence: raw.confidence,
    ...(raw.isLead && hasLeadFields ? { lead: draft } : {}),
  };
}

export interface ClassifyOptions {
  /** C3: receives the token usage of the completion (optional, additive). */
  onUsage?: (usage: UsageReport) => void;
}

/** Classifies one customer message. temperature 0, structured output. */
export async function classify(
  text: string,
  requiredLeadFields: LeadField[],
  options?: ClassifyOptions,
): Promise<Classification> {
  const completion = await getLlmClient().chat.completions.create({
    model: getLlmModel(),
    temperature: 0,
    messages: [
      { role: "system", content: buildClassificationSystemPrompt(requiredLeadFields) },
      { role: "user", content: text },
    ],
    response_format: zodResponseFormat(classificationSchema, "classification"),
  });

  if (completion.usage && options?.onUsage) {
    options.onUsage({
      promptTokens: completion.usage.prompt_tokens,
      completionTokens: completion.usage.completion_tokens,
      totalTokens: completion.usage.total_tokens,
    });
  }

  const content = completion.choices[0]?.message.content;
  return toClassification(parseStructuredOutput(content, classificationSchema));
}
