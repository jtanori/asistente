import { matchLockedSafetyRule } from "@ab/config";
import type { LockedSafetyRuleId, TenantConfig } from "@ab/config";
import type { TurnResult } from "@ab/ai";
import type { SupportedLocale } from "@ab/core";
import { SAFETY_HANDOFF_NOTICE, SAFETY_NO_HANDOFF_NOTICE } from "../copy.ts";
import { resolveFastPathLocale } from "./fast-path.ts";

export function safetyHandoffReason(ruleId: LockedSafetyRuleId): string {
  return `safety_${ruleId}`;
}

export function buildLockedSafetyTurnForRule(
  ruleId: LockedSafetyRuleId,
  locale: SupportedLocale,
  config: TenantConfig,
): TurnResult {
  return {
    language: locale,
    intent: ruleId === "complaints_safety" ? "complaint" : "escalation_request",
    explicitEscalation: true,
    isLead: false,
    lead: null,
    answerType: "decline",
    needsHuman: true,
    handoffReason: safetyHandoffReason(ruleId),
    usedKnowledgeIds: [],
    reply: config.handoff.enabled
      ? SAFETY_HANDOFF_NOTICE[ruleId][locale]
      : SAFETY_NO_HANDOFF_NOTICE[locale],
  };
}

/** Deterministic pre-LLM safety check shared by live pipeline and preview. */
export function lockedSafetyTurnFromText(
  text: string,
  config: TenantConfig,
): { ruleId: LockedSafetyRuleId; turn: TurnResult } | null {
  const match = matchLockedSafetyRule(text);
  if (!match) return null;
  const locale = resolveFastPathLocale(
    match.locale,
    config.business.languages,
    config.business.defaultLanguage,
  );
  return {
    ruleId: match.ruleId,
    turn: buildLockedSafetyTurnForRule(match.ruleId, locale, config),
  };
}

/** Post-LLM safety net for captured data that must never be auto-handled. */
export function applyLockedSafetyToTurn(
  turn: TurnResult,
  config: TenantConfig,
): { ruleId: LockedSafetyRuleId; turn: TurnResult } | null {
  if (turn.lead?.partySize !== null && turn.lead?.partySize !== undefined && turn.lead.partySize > 8) {
    return {
      ruleId: "large_groups",
      turn: buildLockedSafetyTurnForRule("large_groups", turn.language, config),
    };
  }
  return null;
}
