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

export const DEFAULT_LLM_ENDPOINT = "https://api.openai.com/v1";
export const DEFAULT_LLM_MODEL = "gpt-4o-mini";

/** Lazily built so importing this package never requires an API key. */
let client: OpenAI | null = null;
let clientApiKey: string | null = null;
let clientEndpoint: string | null = null;
let clientTimeoutMs: number | null = null;

/** A hung completion must become reply.failed, not an indefinite stall (M3). */
const DEFAULT_LLM_TIMEOUT_MS = 20_000;

/**
 * Base URL of the OpenAI-compatible provider. `LLM_ENDPOINT` is trimmed and
 * trailing slashes are stripped so the SDK can append `/chat/completions`
 * without producing `//`.
 */
export function getLlmEndpoint(): string {
  const raw = (process.env.LLM_ENDPOINT ?? "").trim();
  const endpoint = raw.length > 0 ? raw : DEFAULT_LLM_ENDPOINT;
  return endpoint.replace(/\/+$/, "");
}

export function getLlmModel(): string {
  const raw = (process.env.LLM_MODEL ?? "").trim();
  return raw.length > 0 ? raw : DEFAULT_LLM_MODEL;
}

/** Per-request timeout in ms. Invalid/empty values fall back to the safe default. */
export function getLlmTimeoutMs(): number {
  const raw = (process.env.LLM_TIMEOUT_MS ?? "").trim();
  if (raw.length === 0) return DEFAULT_LLM_TIMEOUT_MS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= 0) {
    return DEFAULT_LLM_TIMEOUT_MS;
  }
  return parsed;
}

/**
 * Rebuilds the client when the key or endpoint changes so tests and
 * long-running processes never reuse a stale credential/config.
 */
export function getLlmClient(): OpenAI {
  const apiKey = (process.env.LLM_API_KEY ?? "").trim();
  if (!apiKey) {
    throw new AiResponseError("LLM_API_KEY is not set");
  }
  const endpoint = getLlmEndpoint();
  const timeoutMs = getLlmTimeoutMs();
  if (
    client === null ||
    clientApiKey !== apiKey ||
    clientEndpoint !== endpoint ||
    clientTimeoutMs !== timeoutMs
  ) {
    client = new OpenAI({
      apiKey,
      baseURL: endpoint,
      timeout: timeoutMs,
      // Retry is owned by the caller (withRetry) to avoid multiplying attempts.
      maxRetries: 0,
    });
    clientApiKey = apiKey;
    clientEndpoint = endpoint;
    clientTimeoutMs = timeoutMs;
  }
  return client;
}
