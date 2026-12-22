import { and, eq, isNull, lt, ne, or, sql } from "drizzle-orm";
import {
  buildMissingFieldsPrompt,
  computeMissingFields,
  shouldAutoRespond,
} from "@ab/core";
import type { Classification, SupportedLocale } from "@ab/core";
import { contacts, conversations, knowledgeItems, leads, messages } from "@ab/database";
import {
  buildFastPathReply,
  DECLINE_NO_HANDOFF,
  FALLBACK_NO_HANDOFF,
  HANDOFF_NOTICE,
} from "../copy.ts";
import { withRetry } from "../retry.ts";
import { matchFastPath, resolveFastPathLocale } from "./fast-path.ts";
import type { PipelineDeps } from "./pipeline-deps.ts";
import { resolveChannelPhoneNumber, sendOutbound } from "./reply-sender.ts";

export type ProcessResult = { status: "skipped" } | { status: "processed" };

/** A row claimed by a live run is younger than this before the sweeper may steal it. */
const CLAIM_MAX_AGE_MS = 5 * 60 * 1000;

/**
 * The non-durable half of the inbound path: classify → lead logic → grounded
 * reply → handoff. Keys off the persisted message row, so it can be re-entered
 * after a crash without duplicating anything (B6).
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

  // classify with one retry
  let classification: Classification;
  try {
    classification = await withRetry(
      () => deps.ai.classify(row.text, config.lead.requiredFields),
      { retries: 1, baseMs: 250 },
    );
  } catch (error) {
    await db.update(messages).set({ status: "failed" }).where(eq(messages.id, messageId));
    await deps.notifier.notify(tenantId, "alert.raised", messageId, {
      reason: "classification_failed",
      conversationId,
      customerName: row.contactName ?? row.phone,
    });
    logger.error(
      { err: error, messageId, tenantId, conversationId },
      "[ALERT] reply.failed: classification failed",
    );
    return;
  }

  const locale: SupportedLocale = classification.language;
  logger.info(
    {
      intent: classification.intent,
      language: classification.language,
      isLead: classification.isLead,
      explicitEscalation: classification.explicitEscalation,
      tenantId,
      conversationId,
      messageId,
    },
    "classified",
  );

  // explicit escalation
  if (classification.explicitEscalation) {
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
        logger.info({ tenantId, conversationId, reason: "explicit_escalation" }, "handoff.requested");
      }
    } else {
      logger.info(
        { tenantId, conversationId, messageId, reason: "explicit_escalation" },
        "handoff.skipped",
      );
    }
    return;
  }

  // lead capture (required fields are computed in code, never by the model)
  if (classification.isLead && config.modules.leadCapture) {
    const leadFields = classification.lead ?? {};
    const missing = computeMissingFields(leadFields, config.lead.requiredFields);

    const insertedLeads = await db
      .insert(leads)
      .values({
        tenantId,
        contactId: row.contactId ?? undefined,
        status: "new",
        payload: {
          intent: classification.intent,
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
        reason: classification.intent,
        missingFields: missing,
      });
      logger.info({ tenantId, leadId, conversationId, missingFields: missing }, "lead.created");
    }

    if (missing.length > 0) {
      await sendOutbound(deps, {
        tenantId,
        conversationId,
        to: row.phone,
        text: buildMissingFieldsPrompt(missing, locale),
        sender: "assistant",
        phoneNumberId,
      });
    }
  }

  // knowledge + history + reply
  const knowledgeRows = await db
    .select({
      id: knowledgeItems.id,
      question: knowledgeItems.question,
      answer: knowledgeItems.answer,
      locale: knowledgeItems.locale,
    })
    .from(knowledgeItems)
    .where(
      and(
        eq(knowledgeItems.tenantId, tenantId),
        eq(knowledgeItems.locale, locale),
        eq(knowledgeItems.status, "published"),
      ),
    );

  const historyRows = await db
    .select({ sender: messages.sender, body: messages.body })
    .from(messages)
    .where(and(eq(messages.conversationId, conversationId), ne(messages.id, messageId)))
    .orderBy(sql`${messages.createdAt} desc`)
    .limit(10);

  const history = historyRows
    .reverse()
    .map((item) => ({
      role: item.sender === "customer" ? ("user" as const) : ("assistant" as const),
      content: item.body,
    }));

  let result;
  try {
    result = await withRetry(
      () =>
        deps.ai.generateReply({
          businessName: config.business.name,
          tone: config.assistant.tone,
          language: locale,
          maxLength: config.assistant.maxReplyLength,
          knowledge: knowledgeRows.map((item) => ({
            id: item.id,
            question: item.question,
            answer: item.answer,
            locale: item.locale as SupportedLocale,
          })),
          history,
          text: row.text,
          allowUncited: classification.intent === "greeting",
        }),
      { retries: 1, baseMs: 250 },
    );
  } catch (error) {
    await deps.notifier.notify(tenantId, "alert.raised", messageId, {
      reason: "reply_failed",
      conversationId,
      customerName: row.contactName ?? row.phone,
      language: locale,
    });
    logger.error(
      { err: error, messageId, tenantId, conversationId },
      "[ALERT] reply.failed: reply generation failed",
    );
    await sendOutbound(deps, {
      tenantId,
      conversationId,
      to: row.phone,
      text: config.handoff.enabled ? FALLBACK_NO_HANDOFF[locale] : DECLINE_NO_HANDOFF[locale],
      sender: "assistant",
      phoneNumberId,
    });
    return;
  }

  logger.info(
    {
      usedKnowledgeIds: result.usedKnowledgeIds,
      grounded: result.grounded,
      escalate: result.escalate,
      tenantId,
      conversationId,
      messageId,
    },
    "reply.generated",
  );

  // ungrounded or escalating → polite decline + handoff (gated by config)
  if (!result.grounded || result.escalate) {
    const decline = config.handoff.enabled
      ? result.reply.trim() || FALLBACK_NO_HANDOFF[locale]
      : DECLINE_NO_HANDOFF[locale];
    await sendOutbound(deps, {
      tenantId,
      conversationId,
      to: row.phone,
      text: decline,
      sender: "assistant",
      phoneNumberId,
    });

    if (!config.handoff.enabled) {
      logger.info(
        { tenantId, conversationId, messageId, reason: result.escalationReason ?? "ungrounded" },
        "handoff.skipped",
      );
      return;
    }

    const handoff = await deps.handoffService.request(tenantId, conversationId, {
      reason: result.escalationReason ?? "ungrounded",
      customerName: row.contactName ?? row.phone,
      language: locale,
    });
    if (handoff.changed) {
      logger.info(
        { tenantId, conversationId, reason: result.escalationReason ?? "ungrounded" },
        "handoff.requested",
      );
    }
    return;
  }

  await sendOutbound(deps, {
    tenantId,
    conversationId,
    to: row.phone,
    text: result.reply,
    sender: "assistant",
    phoneNumberId,
  });
}
