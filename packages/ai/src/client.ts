import OpenAI from "openai";

/** Token usage of one completion, surfaced for the eval harness (C3). */
export interface UsageReport {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export class AiResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiResponseError";
  }
}

let client: OpenAI | null = null;

/** Lazily built so importing this package never requires an API key. */
/** A hung completion must become reply.failed, not an indefinite stall (M3). */
const REQUEST_TIMEOUT_MS = 20_000;

export function getOpenAiClient(): OpenAI {
  if (client === null) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new AiResponseError("OPENAI_API_KEY is not set");
    }
    client = new OpenAI({ apiKey, timeout: REQUEST_TIMEOUT_MS, maxRetries: 1 });
  }
  return client;
}

export function getModel(): string {
  return process.env.OPENAI_MODEL || "gpt-4o-mini";
}
