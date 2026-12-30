import { and, eq, isNull, lt, ne, or, sql } from "drizzle-orm";
import { computeMissingFields, shouldAutoRespond } from "@ab/core";
import type { SupportedLocale } from "@ab/core";
import type { TurnResult } from "@ab/ai";
import { contacts, conversations, knowledgeItems, leads, messages } from "@ab/database";
import {
  buildFastPathReply,
  DECLINE_NO_HANDOFF,
  FALLBACK_NO_HANDOFF,
  HANDOFF_NOTICE,
} from "../copy.ts";
import { withRetry } from "../retry.ts";
import { matchFastPath, resolveFastPathLocale } from "./fast-path.ts";
import { applyLockedSafetyToTurn, lockedSafetyTurnFromText } from "./locked-safety.ts";
import { recordKnowledgeGap } from "./knowledge-gap-service.ts";
import type { PipelineDeps } from "./pipeline-deps.ts";
import { resolveChannelPhoneNumber, sendOutbound } from "./reply-sender.ts";
import {
  HISTORY_LIMIT,
  buildGenerateTurnInput,
  buildHistory,
  leadDraftFromTurn,
} from "./turn-input.ts";

export type ProcessResult = { status: "skipped" } | { status: "processed" };

/** A row claimed by a live run is younger than this before the sweeper may steal it. */
const CLAIM_MAX_AGE_MS = 5 * 60 * 1000;

/**
 * The non-durable half of the inbound path: one unified LLM turn → lead
 * logic → single reply → gated handoff. Keys off the persisted message row,
 * so it can be re-entered after a crash without duplicating anything (B6).
 *
 * Claim protocol: status 'received' → 'processing' only when the row has never
 * been processed; a second caller gets zero rows back and stops. Completion
 * stamps processed_at and restores 'received' (never clobbering 'failed').
 */
export async function processInboundMessage(
  deps: PipelineDeps,
  messageId: string,
  phoneNumberIdHint?: string,
): Promise<ProcessResult> {
  const { db, logger } = deps;

  const fiveMinutesAgo = new Date(Date.now() - CLAIM_MAX_AGE_MS);
  const claimed = await db
    .update(messages)
    .set({ status: "processing" })
    .where(
      and(
        eq(messages.id, messageId),
        isNull(messages.processedAt),
        or(
          eq(messages.status, "received"),
          and(eq(messages.status, "processing"), lt(messages.createdAt, fiveMinutesAgo)),
        ),
      ),
    )
    .returning({ id: messages.id });

  if (claimed.length === 0) {
    logger.info({ messageId }, "inbound.skipped: already claimed or processed");
    return { status: "skipped" };
  }

  try {
    await runProcessor(deps, messageId, phoneNumberIdHint);
    return { status: "processed" };
  } finally {
    try {
      await db.execute(sql`
        update messages
        set status = case when status = 'processing' then 'received' else status end,
            processed_at = now()
        where id = ${messageId}
      `);
    } catch (error) {
      logger.error({ err: error, messageId }, "could not stamp processed_at");
    }
  }
}

async function runProcessor(
  deps: PipelineDeps,
  messageId: string,
  phoneNumberIdHint?: string,
): Promise<void> {
  const { db, logger } = deps;

  const rows = await db
    .select({
      id: messages.id,
      direction: messages.direction,
      text: messages.body,
      providerId: messages.providerId,
      tenantId: messages.tenantId,
      conversationId: messages.conversationId,
      owner: conversations.owner,
      contactId: contacts.id,
      phone: contacts.phone,
      contactName: contacts.name,
    })
    .from(messages)
    .innerJoin(conversations, eq(messages.conversationId, conversations.id))
    .innerJoin(contacts, eq(conversations.contactId, contacts.id))
    .where(eq(messages.id, messageId))
    .limit(1);

  const row = rows[0];
  if (!row || row.direction !== "inbound") return;

  const tenantId = row.tenantId;
  const conversationId = row.conversationId;

  // best-effort read receipt (was part of ingest; now after the ACK)
  const phoneNumberId: string | undefined =
    phoneNumberIdHint ?? (await resolveChannelPhoneNumber(db, tenantId)) ?? undefined;
  if (phoneNumberId && row.providerId) {
    await deps.wa.markAsRead({ phoneNumberId, messageId: row.providerId });
  }

  // published config + ownership gate (T-06)
  const config = await deps.configService.getPublishedConfig(tenantId);
  if (!config) {
    logger.warn({ tenantId, conversationId, messageId }, "no valid published config, persisting only");
    return;
  }
  if (!config.assistant.enabled || !config.assistant.autoReplyEnabled) {
    logger.info({ tenantId, conversationId, messageId }, "assistant disabled in config, persisting only");
    return;
  }

  const freshRows = await db
    .select({ owner: conversations.owner })
    .from(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.tenantId, tenantId)))
    .limit(1);
  const owner = freshRows[0]?.owner ?? "automated";

  if (!shouldAutoRespond(owner)) {
    logger.info(
      { owner, conversationId, tenantId, messageId },
      "owner is not automated, no auto reply (T-06)",
    );
    return;
  }

  // Locked safety rules always win over fast path and the LLM. They cannot be
  // disabled by tenant configuration.
  const lockedSafety = lockedSafetyTurnFromText(row.text, config);
  if (lockedSafety) {
    await sendOutbound(deps, {
      tenantId,
      conversationId,
      to: row.phone,
      text: lockedSafety.turn.reply,
      sender: "assistant",
      phoneNumberId,
    });
    if (config.handoff.enabled) {
      const result = await deps.handoffService.request(tenantId, conversationId, {
        reason: lockedSafety.turn.handoffReason ?? `safety_${lockedSafety.ruleId}`,
        customerName: row.contactName ?? row.phone,
        language: lockedSafety.turn.language,
      });
      if (result.changed) {
        logger.info(
          { tenantId, conversationId, reason: lockedSafety.turn.handoffReason, tier: 0 },
          "handoff.requested",
        );
      }
    } else {
      logger.info(
        {
          tenantId,
          conversationId,
          messageId,
          reason: lockedSafety.turn.handoffReason,
          tier: 0,
        },
        "handoff.skipped",
      );
    }
    logger.info(
      {
        tier: 0,
        rule: lockedSafety.ruleId,
        language: lockedSafety.turn.language,
        tenantId,
        conversationId,
        messageId,
      },
      "locked_safety.replied",
    );
    return;
  }

  // Tier 0 deterministic fast path: exact chitchat and explicit escalation
  // never need the LLM or knowledge grounding.
  const fastMatch = matchFastPath(row.text);
  if (fastMatch) {
    const locale: SupportedLocale = resolveFastPathLocale(
      fastMatch.locale,
      config.business.languages,
      config.business.defaultLanguage,
    );

    if (fastMatch.kind === "chitchat") {
      await sendOutbound(deps, {
        tenantId,
        conversationId,
        to: row.phone,
        text: buildFastPathReply(fastMatch.intent, locale, config.business.name),
        sender: "assistant",
        phoneNumberId,
      });
      logger.info(
        { tier: 0, intent: fastMatch.intent, language: locale, tenantId, conversationId, messageId },
        "fast_path.replied",
      );
      return;
    }

    await sendOutbound(deps, {
      tenantId,
      conversationId,
      to: row.phone,
      text: config.handoff.enabled ? HANDOFF_NOTICE[locale] : DECLINE_NO_HANDOFF[locale],
      sender: "assistant",
      phoneNumberId,
    });

    if (config.handoff.enabled) {
      const result = await deps.handoffService.request(tenantId, conversationId, {
        reason: "explicit_escalation",
        customerName: row.contactName ?? row.phone,
        language: locale,
      });
      if (result.changed) {
        logger.info(
          { tenantId, conversationId, reason: "explicit_escalation", tier: 0 },
          "handoff.requested",
        );
      }
    } else {
      logger.info(
        { tenantId, conversationId, messageId, reason: "explicit_escalation", tier: 0 },
        "handoff.skipped",
      );
    }
    logger.info(
      {
        tier: 0,
        intent: "escalation_request",
        language: locale,
        tenantId,
        conversationId,
        messageId,
      },
      "fast_path.replied",
    );
    return;
  }

  // Reply-eligibility gates have passed and this turn needs the LLM: show the
  // typing indicator now (the initial mark-as-read above stays receipt-only).
  if (phoneNumberId && row.providerId) {
    await deps.wa.markAsRead({
      phoneNumberId,
      messageId: row.providerId,
      typingIndicator: true,
    });
  }

  const knowledgeRows = await db
    .select({
      id: knowledgeItems.id,
      question: knowledgeItems.question,
      answer: knowledgeItems.answer,
      locale: knowledgeItems.locale,
    })
    .from(knowledgeItems)
    .where(and(eq(knowledgeItems.tenantId, tenantId), eq(knowledgeItems.status, "published")));

  const historyRows = await db
    .select({ sender: messages.sender, body: messages.body })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        ne(messages.id, messageId),
        or(ne(messages.direction, "outbound"), ne(messages.status, "failed")),
      ),
    )
    .orderBy(sql`${messages.createdAt} desc`)
    .limit(HISTORY_LIMIT);

  const history = buildHistory(historyRows);

  let turn: TurnResult;
  const turnInput = buildGenerateTurnInput({
    config,
    knowledge: knowledgeRows,
    history,
    text: row.text,
  });
  try {
    turn = await withRetry(
      () =>
        deps.llmCapacity
          ? deps.llmCapacity.runLive(() => deps.ai.generateTurn(turnInput))
          : deps.ai.generateTurn(turnInput),
      { retries: 1, baseMs: 250 },
    );
  } catch (error) {
    const fallbackLocale: SupportedLocale = config.business.defaultLanguage;
    await deps.notifier.notify(tenantId, "alert.raised", messageId, {
      reason: "reply_failed",
      conversationId,
      customerName: row.contactName ?? row.phone,
      language: fallbackLocale,
    });
    logger.error(
      { err: error, messageId, tenantId, conversationId },
      "[ALERT] reply.failed: turn generation failed",
    );
    await sendOutbound(deps, {
      tenantId,
      conversationId,
      to: row.phone,
      text: config.handoff.enabled
        ? FALLBACK_NO_HANDOFF[fallbackLocale]
        : DECLINE_NO_HANDOFF[fallbackLocale],
      sender: "assistant",
      phoneNumberId,
    });
    return;
  }

  const postSafety = applyLockedSafetyToTurn(turn, config);
  if (postSafety) {
    turn = postSafety.turn;
    logger.info(
      {
        tenantId,
        conversationId,
        messageId,
        rule: postSafety.ruleId,
        reason: turn.handoffReason,
      },
      "locked_safety.override",
    );
  }

  const locale: SupportedLocale = turn.language;
  logger.info(
    {
      language: turn.language,
      intent: turn.intent,
      answerType: turn.answerType,
      isLead: turn.isLead,
      explicitEscalation: turn.explicitEscalation,
      needsHuman: turn.needsHuman,
      handoffReason: turn.handoffReason,
      usedKnowledgeIds: turn.usedKnowledgeIds,
      tenantId,
      conversationId,
      messageId,
    },
    "turn.generated",
  );

  // Record questions the assistant could not answer from approved knowledge.
  // Technical failures, explicit escalations and empty replies are not knowledge gaps.
  const isKnowledgeGap =
    turn.answerType === "decline" &&
    !turn.explicitEscalation &&
    turn.handoffReason !== "empty_reply" &&
    turn.reply.trim().length > 0;

  // Lead capture: missing fields are asked inside the same reply (no extra outbound).
  if (turn.isLead && config.modules.leadCapture) {
    const leadFields = leadDraftFromTurn(turn.lead);
    const missing = computeMissingFields(leadFields, config.lead.requiredFields);

    const insertedLeads = await db
      .insert(leads)
      .values({
        tenantId,
        contactId: row.contactId ?? undefined,
        status: "new",
        payload: {
          intent: turn.intent,
          ...leadFields,
          missingFields: missing,
        },
      })
      .returning({ id: leads.id });

    const leadId = insertedLeads[0]?.id;
    if (leadId) {
      await deps.notifier.notify(tenantId, "lead.created", leadId, {
        customerName: row.contactName ?? row.phone,
        language: locale,
        reason: turn.intent,
        missingFields: missing,
      });
      logger.info({ tenantId, leadId, conversationId, missingFields: missing }, "lead.created");
    }
  }

  const isDeclineOrEscalation = turn.answerType === "decline" || turn.explicitEscalation;
  const replyText =
    !config.handoff.enabled && isDeclineOrEscalation && !postSafety
      ? DECLINE_NO_HANDOFF[locale]
      : turn.reply.trim() ||
        (config.handoff.enabled ? FALLBACK_NO_HANDOFF[locale] : DECLINE_NO_HANDOFF[locale]);

  await sendOutbound(deps, {
    tenantId,
    conversationId,
    to: row.phone,
    text: replyText,
    sender: "assistant",
    phoneNumberId,
  });

  // Best-effort bookkeeping after the customer reply is out: a stalled insert
  // must not delay the reply.
  if (isKnowledgeGap) {
    await recordKnowledgeGap(deps, {
      tenantId,
      conversationId,
      messageId,
      locale,
      question: row.text,
      reason: turn.handoffReason ?? "knowledge_gap",
    });
  }

  const handoffCandidate =
    turn.explicitEscalation || turn.needsHuman || turn.answerType === "decline";

  if (config.handoff.enabled && handoffCandidate) {
    const reason =
      turn.handoffReason ??
      (turn.explicitEscalation
        ? "explicit_escalation"
        : turn.answerType === "decline"
          ? "knowledge_gap"
          : "needs_human");
    const handoff = await deps.handoffService.request(tenantId, conversationId, {
      reason,
      customerName: row.contactName ?? row.phone,
      language: locale,
    });
    if (handoff.changed) {
      logger.info({ tenantId, conversationId, reason }, "handoff.requested");
    }
  } else if (!config.handoff.enabled && handoffCandidate) {
    logger.info(
      { tenantId, conversationId, messageId, reason: turn.handoffReason ?? "handoff_disabled" },
      "handoff.skipped",
    );
  }
}
