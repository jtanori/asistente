import { and, asc, desc, eq, ne } from "drizzle-orm";
import { computeMissingFields } from "@ab/core";
import type { LeadField, SupportedLocale } from "@ab/core";
import { validateDraftConfig, validatePublishConfig } from "@ab/config";
import type { TenantConfig } from "@ab/config";
import type { TurnResult } from "@ab/ai";
import { configVersions, knowledgeItems } from "@ab/database";
import type { Db } from "@ab/database";
import {
  buildFastPathReply,
  DECLINE_NO_HANDOFF,
  FALLBACK_NO_HANDOFF,
  HANDOFF_NOTICE,
} from "../copy.ts";
import { matchFastPath, resolveFastPathLocale } from "./fast-path.ts";
import type { AiGateway } from "./ai-gateway.ts";
import type { ConfigService } from "./config-service.ts";
import type { LlmCapacityGuard } from "./llm-capacity.ts";
import { applyLockedSafetyToTurn, lockedSafetyTurnFromText } from "./locked-safety.ts";
import { buildGenerateTurnInput, leadDraftFromTurn } from "./turn-input.ts";

export const PREVIEW_TEXT_MAX = 2000;
export const PREVIEW_HISTORY_MAX = 10;
export const PREVIEW_HISTORY_CHARS_MAX = 4000;
export const PREVIEW_RATE_LIMIT_MAX = 20;
export const PREVIEW_RATE_LIMIT_WINDOW_MS = 60_000;

export type PreviewSkipReason = "assistant_disabled" | "auto_reply_disabled";
export type PreviewIntent = TurnResult["intent"] | "thanks" | "bye";

export interface PreviewHistoryTurn {
  role: "user" | "assistant";
  content: string;
}

export interface PreviewKnowledgeSource {
  id: string;
  question: string;
  locale: string;
  status: "published" | "draft";
}

export interface PreviewContext {
  configSource: "draft" | "published";
  configVersion: number | null;
  knowledgePublished: number;
  knowledgeDraft: number;
}

export interface PreviewResponse {
  wouldReply: boolean;
  skipReason: PreviewSkipReason | null;
  tier: 0 | 1 | null;
  reply: string | null;
  language: SupportedLocale | null;
  intent: PreviewIntent | null;
  answerType: TurnResult["answerType"] | null;
  explicitEscalation: boolean;
  isLead: boolean;
  lead: TurnResult["lead"] | null;
  missingFields: LeadField[];
  needsHuman: boolean;
  handoffReason: string | null;
  safetyRule: string | null;
  wouldHandoff: boolean;
  usedKnowledgeIds: string[];
  sources: PreviewKnowledgeSource[];
  context: PreviewContext;
}

export class PreviewConfigUnavailableError extends Error {
  constructor() {
    super("config unavailable");
    this.name = "PreviewConfigUnavailableError";
  }
}

export class PreviewDraftValidationError extends Error {
  readonly issues: Array<{ path: string; message: string }>;

  constructor(issues: Array<{ path: string; message: string }>) {
    super("draft config invalid");
    this.name = "PreviewDraftValidationError";
    this.issues = issues;
  }
}

export interface PreviewDeps {
  db: Db;
  configService: ConfigService;
  ai: AiGateway;
  capacity?: LlmCapacityGuard;
}

export interface BuildPreviewInput {
  tenantId: string;
  text: string;
  history: PreviewHistoryTurn[];
}

export interface PreviewRateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface PreviewRateLimiterOptions {
  max?: number;
  windowMs?: number;
  now?: () => number;
}

/**
 * In-memory limiter keyed after authentication (`tenantId:userId`). The global
 * Fastify limiter is IP-based, which would throttle every tenant behind the
 * dashboard's server-side proxy.
 */
export function createPreviewRateLimiter(options: PreviewRateLimiterOptions = {}) {
  const max = options.max ?? PREVIEW_RATE_LIMIT_MAX;
  const windowMs = options.windowMs ?? PREVIEW_RATE_LIMIT_WINDOW_MS;
  const now = options.now ?? (() => Date.now());
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return {
    check(key: string): PreviewRateLimitDecision {
      const current = now();
      if (buckets.size > 1000) {
        for (const [bucketKey, bucket] of buckets) {
          if (bucket.resetAt <= current) buckets.delete(bucketKey);
        }
      }
      let bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= current) {
        bucket = { count: 0, resetAt: current + windowMs };
        buckets.set(key, bucket);
      }
      bucket.count += 1;
      if (bucket.count > max) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - current) / 1000)),
        };
      }
      return { allowed: true, retryAfterSeconds: 0 };
    },
  };
}

function skippedResponse(
  skipReason: PreviewSkipReason,
  context: PreviewContext,
): PreviewResponse {
  return {
    wouldReply: false,
    skipReason,
    tier: null,
    reply: null,
    language: null,
    intent: null,
    answerType: null,
    explicitEscalation: false,
    isLead: false,
    lead: null,
    missingFields: [],
    needsHuman: false,
    handoffReason: null,
    safetyRule: null,
    wouldHandoff: false,
    usedKnowledgeIds: [],
    sources: [],
    context,
  };
}

async function resolvePreviewConfig(
  deps: PreviewDeps,
  tenantId: string,
): Promise<{ config: TenantConfig; source: "draft" | "published"; version: number | null }> {
  const draft = await deps.configService.getLatestDraft(tenantId);
  if (draft) {
    const validated = validateDraftConfig(draft.config);
    if (!validated.ok) {
      throw new PreviewDraftValidationError(validated.issues);
    }
    return { config: validated.config, source: "draft", version: draft.version };
  }

  // Read config and version from the same row so a concurrent publish cannot
  // make the response report a version that was not actually tested.
  const publishedRows = await deps.db
    .select({ config: configVersions.config, version: configVersions.version })
    .from(configVersions)
    .where(
      and(
        eq(configVersions.tenantId, tenantId),
        eq(configVersions.status, "published"),
      ),
    )
    .orderBy(desc(configVersions.version))
    .limit(1);
  const publishedRow = publishedRows[0];
  if (!publishedRow) throw new PreviewConfigUnavailableError();
  const validated = validatePublishConfig(publishedRow.config);
  if (!validated.ok) throw new PreviewConfigUnavailableError();

  return {
    config: validated.config,
    source: "published",
    version: publishedRow.version,
  };
}

export async function buildPreviewTurn(
  deps: PreviewDeps,
  input: BuildPreviewInput,
): Promise<PreviewResponse> {
  const resolved = await resolvePreviewConfig(deps, input.tenantId);
  const { config } = resolved;

  const knowledgeRows = await deps.db
    .select({
      id: knowledgeItems.id,
      question: knowledgeItems.question,
      answer: knowledgeItems.answer,
      locale: knowledgeItems.locale,
      status: knowledgeItems.status,
    })
    .from(knowledgeItems)
    .where(
      and(
        eq(knowledgeItems.tenantId, input.tenantId),
        ne(knowledgeItems.status, "archived"),
      ),
    )
    .orderBy(
      asc(knowledgeItems.category),
      asc(knowledgeItems.question),
      asc(knowledgeItems.id),
    );

  const context: PreviewContext = {
    configSource: resolved.source,
    configVersion: resolved.version,
    knowledgePublished: knowledgeRows.filter((row) => row.status === "published").length,
    knowledgeDraft: knowledgeRows.filter((row) => row.status === "draft").length,
  };

  if (!config.assistant.enabled) return skippedResponse("assistant_disabled", context);
  if (!config.assistant.autoReplyEnabled) return skippedResponse("auto_reply_disabled", context);

  const lockedSafety = lockedSafetyTurnFromText(input.text, config);
  if (lockedSafety) {
    const safetyTurn = lockedSafety.turn;
    return {
      wouldReply: true,
      skipReason: null,
      tier: 0,
      reply: safetyTurn.reply,
      language: safetyTurn.language,
      intent: safetyTurn.intent,
      answerType: safetyTurn.answerType,
      explicitEscalation: true,
      isLead: false,
      lead: null,
      missingFields: [],
      needsHuman: true,
      handoffReason: safetyTurn.handoffReason,
      safetyRule: lockedSafety.ruleId,
      wouldHandoff: config.handoff.enabled,
      usedKnowledgeIds: [],
      sources: [],
      context,
    };
  }

  const fastMatch = matchFastPath(input.text);
  if (fastMatch) {
    const locale: SupportedLocale = resolveFastPathLocale(
      fastMatch.locale,
      config.business.languages,
      config.business.defaultLanguage,
    );

    if (fastMatch.kind === "chitchat") {
      return {
        wouldReply: true,
        skipReason: null,
        tier: 0,
        reply: buildFastPathReply(fastMatch.intent, locale, config.business.name),
        language: locale,
        intent: fastMatch.intent,
        answerType: "chitchat",
        explicitEscalation: false,
        isLead: false,
        lead: null,
        missingFields: [],
        needsHuman: false,
        handoffReason: null,
        safetyRule: null,
        wouldHandoff: false,
        usedKnowledgeIds: [],
        sources: [],
        context,
      };
    }

    return {
      wouldReply: true,
      skipReason: null,
      tier: 0,
      reply: config.handoff.enabled ? HANDOFF_NOTICE[locale] : DECLINE_NO_HANDOFF[locale],
      language: locale,
      intent: "escalation_request",
      answerType: "decline",
      explicitEscalation: true,
      isLead: false,
      lead: null,
      missingFields: [],
      needsHuman: true,
      handoffReason: "explicit_escalation",
      safetyRule: null,
      wouldHandoff: config.handoff.enabled,
      usedKnowledgeIds: [],
      sources: [],
      context,
    };
  }

  const releasePreviewCapacity = deps.capacity?.acquirePreview();
  let turn: TurnResult;
  try {
    turn = await deps.ai.generateTurn(
      buildGenerateTurnInput({
        config,
        knowledge: knowledgeRows,
        history: input.history,
        text: input.text,
      }),
    );
  } finally {
    releasePreviewCapacity?.();
  }

  const postSafety = applyLockedSafetyToTurn(turn, config);
  let safetyRule: string | null = null;
  if (postSafety) {
    turn = postSafety.turn;
    safetyRule = postSafety.ruleId;
  }

  const locale: SupportedLocale = turn.language;
  const isDeclineOrEscalation = turn.answerType === "decline" || turn.explicitEscalation;
  const reply =
    !config.handoff.enabled && isDeclineOrEscalation && !postSafety
      ? DECLINE_NO_HANDOFF[locale]
      : turn.reply.trim() ||
        (config.handoff.enabled ? FALLBACK_NO_HANDOFF[locale] : DECLINE_NO_HANDOFF[locale]);

  const leadCaptured = turn.isLead && config.modules.leadCapture;
  const missingFields: LeadField[] = leadCaptured
    ? computeMissingFields(leadDraftFromTurn(turn.lead), config.lead.requiredFields)
    : [];

  const knowledgeById = new Map(knowledgeRows.map((row) => [row.id, row]));
  const sources: PreviewKnowledgeSource[] = [];
  const seenSourceIds = new Set<string>();
  for (const id of turn.usedKnowledgeIds) {
    if (seenSourceIds.has(id)) continue;
    seenSourceIds.add(id);
    const row = knowledgeById.get(id);
    if (!row) continue;
    sources.push({
      id: row.id,
      question: row.question,
      locale: row.locale,
      status: row.status as "published" | "draft",
    });
  }

  return {
    wouldReply: true,
    skipReason: null,
    tier: 1,
    reply,
    language: locale,
    intent: turn.intent,
    answerType: turn.answerType,
    explicitEscalation: turn.explicitEscalation,
    isLead: turn.isLead,
    lead: leadCaptured ? turn.lead : null,
    missingFields,
    needsHuman: turn.needsHuman,
    handoffReason: turn.handoffReason,
    safetyRule,
    wouldHandoff:
      config.handoff.enabled &&
      (turn.explicitEscalation || turn.needsHuman || turn.answerType === "decline"),
    usedKnowledgeIds: turn.usedKnowledgeIds,
    sources,
    context,
  };
}
