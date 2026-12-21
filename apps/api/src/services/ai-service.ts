import { classify, generateReply } from "@ab/ai";
import { isOfflineLlmKey } from "../env.ts";
import type { Env } from "../env.ts";
import type { Logger } from "../logger.ts";
import type { AiGateway } from "./ai-gateway.ts";
import { offlineAi } from "./offline-ai.ts";

export { isOfflineLlmKey };

export type LlmMode = Env["LLM_MODE"];
export type EffectiveLlmMode = "live" | "offline";

/**
 * Resolves the effective gateway:
 * - `offline` always forces the deterministic gateway (even with a real key).
 * - `live` requires a non-empty, non-placeholder key and throws otherwise.
 * - `auto` uses the offline gateway only for empty/placeholder-shaped keys.
 */
export function resolveLlmMode(mode: LlmMode, apiKey: string | undefined): EffectiveLlmMode {
  if (mode === "offline") return "offline";
  if (mode === "live") {
    if (isOfflineLlmKey(apiKey)) {
      throw new Error(
        "LLM_MODE=live requires a real LLM_API_KEY (empty or placeholder-shaped keys are not allowed).",
      );
    }
    return "live";
  }
  return isOfflineLlmKey(apiKey) ? "offline" : "live";
}

/**
 * Configured-LLM-backed gateway when the effective mode is live, otherwise the
 * deterministic offline gateway. The decision is logged loudly so nobody
 * mistakes offline output for a provider response.
 */
export function createAiService(env: Env, logger: Logger): AiGateway {
  const effective = resolveLlmMode(env.LLM_MODE, env.LLM_API_KEY);
  if (effective === "offline") {
    logger.warn(
      { llmMode: env.LLM_MODE, model: env.LLM_MODEL, endpoint: env.LLM_ENDPOINT },
      env.LLM_MODE === "offline"
        ? "LLM_MODE=offline — using the offline classifier and replies (no external AI calls)"
        : "LLM_API_KEY is empty or placeholder-shaped — using the offline classifier and replies (no external AI calls)",
    );
    return offlineAi;
  }

  logger.info(
    { llmMode: env.LLM_MODE, model: env.LLM_MODEL, endpoint: env.LLM_ENDPOINT },
    "using the configured LLM gateway",
  );
  return { classify, generateReply };
}
