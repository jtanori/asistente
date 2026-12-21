import { classify, generateReply } from "@ab/ai";
import type { Env } from "../env.ts";
import type { Logger } from "../logger.ts";
import type { AiGateway } from "./ai-gateway.ts";
import { offlineAi } from "./offline-ai.ts";

/**
 * Real OpenAI-backed gateway when a real key is configured, otherwise the
 * deterministic offline gateway. The switch is logged loudly so nobody mistakes
 * offline output for a provider response.
 */
/** Single source of truth for "are we on the offline gateway?" (C3). */
export function isOfflineApiKey(apiKey: string | undefined): boolean {
  const key = (apiKey ?? "").trim();
  return !(key.length > 20 && !key.startsWith("sk-dev-"));
}

export function createAiService(env: Env, logger: Logger): AiGateway {
  if (isOfflineApiKey(env.OPENAI_API_KEY)) {
    logger.warn(
      { model: env.OPENAI_MODEL },
      "OPENAI_API_KEY is not a real credential — using the offline classifier and replies (no external AI calls)",
    );
    return offlineAi;
  }

  logger.info({ model: env.OPENAI_MODEL }, "using the OpenAI gateway");
  return { classify, generateReply };
}
