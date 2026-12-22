import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { metaErrorAction, WhatsAppApiError } from "@ab/whatsapp";
import { contacts, conversations, messages, tenantChannels } from "@ab/database";
import type { Db } from "@ab/database";
import { ConflictError, NotFoundError, OutsideServiceWindowError } from "../errors.ts";
import { withRetry } from "../retry.ts";
import type { PipelineDeps } from "./pipeline-deps.ts";

export async function resolveChannelPhoneNumber(
  db: Db,
  tenantId: string,
): Promise<string | null> {
  const rows = await db
    .select({ phoneNumberId: tenantChannels.phoneNumberId })
    .from(tenantChannels)
    .where(and(eq(tenantChannels.tenantId, tenantId), eq(tenantChannels.isActive, true)))
    .orderBy(desc(tenantChannels.createdAt))
    .limit(1);
  return rows[0]?.phoneNumberId ?? null;
}

export interface OutboundInput {
  tenantId: string;
  conversationId: string;
  to: string;
  text: string;
  sender: "assistant" | "staff";
  phoneNumberId?: string | undefined;
}

/**
 * Outbound send: insert the row first (status processing), send with retry,
 * then mark sent + providerId or failed + alert.
 */
export async function sendOutbound(deps: PipelineDeps, input: OutboundInput): Promise<string> {
  const { db, logger, notifier, wa } = deps;
  const messageId = randomUUID();

  await db.insert(messages).values({
    id: messageId,
    tenantId: input.tenantId,
    conversationId: input.conversationId,
    direction: "outbound",
    sender: input.sender,
    status: "processing",
    body: input.text,
  });

  const phoneNumberId =
    input.phoneNumberId ?? (await resolveChannelPhoneNumber(db, input.tenantId));

  if (!phoneNumberId) {
    await db.update(messages).set({ status: "failed" }).where(eq(messages.id, messageId));
    await notifier.notify(input.tenantId, "alert.raised", messageId, {
      reason: "channel_not_configured",
      conversationId: input.conversationId,
    });
    logger.error(
      { messageId, conversationId: input.conversationId, tenantId: input.tenantId },
      "[ALERT] reply.failed: no WhatsApp channel",
    );
    return messageId;
  }

  try {
    const sent = await withRetry(
      () => wa.sendText({ phoneNumberId, to: input.to, body: input.text }),
      {
        retries: 2,
        baseMs: 300,
        shouldRetry: (error) => error instanceof WhatsAppApiError && error.retryable,
      },
    );

    await db
      .update(messages)
      .set({ status: "sent", providerId: sent.providerMessageId })
      .where(eq(messages.id, messageId));

    logger.info(
      { messageId, conversationId: input.conversationId, tenantId: input.tenantId },
      "reply.sent",
    );
  } catch (error) {
    const errorCode =
      error instanceof WhatsAppApiError ? `${error.status}:${error.code}` : "unknown_error";
    const action = error instanceof WhatsAppApiError ? metaErrorAction(error.code) : undefined;

    await db.update(messages).set({ status: "failed" }).where(eq(messages.id, messageId));
    await notifier.notify(input.tenantId, "alert.raised", messageId, {
      reason: "send_failed",
      errorCode,
      ...(action ? { action } : {}),
      conversationId: input.conversationId,
    });
    logger.error(
      { err: error, messageId, errorCode, tenantId: input.tenantId, conversationId: input.conversationId },
      "[ALERT] reply.failed: outbound send failed",
    );
  }

  return messageId;
}

/** Staff reply. Only allowed while a person owns the conversation. */
export async function sendStaffMessage(
  deps: PipelineDeps,
  input: { tenantId: string; conversationId: string; text: string },
): Promise<{ messageId: string }> {
  const { db } = deps;

  const rows = await db
    .select({ owner: conversations.owner, phone: contacts.phone })
    .from(conversations)
    .innerJoin(contacts, eq(conversations.contactId, contacts.id))
    .where(
      and(
        eq(conversations.id, input.conversationId),
        eq(conversations.tenantId, input.tenantId),
      ),
    )
    .limit(1);

  const conversation = rows[0];
  if (!conversation) throw new NotFoundError("conversation not found");
  if (conversation.owner !== "human_owned") {
    throw new ConflictError("the conversation must be taken over before replying");
  }

  // C2: WhatsApp only accepts free-form replies for 24h after the customer's
  // last message. Blocked here so the staff never sees Meta's after-the-fact
  // rejection — no outbound row is created and no API call is made.
  const lastInboundRows = await db
    .select({ at: messages.createdAt })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, input.conversationId),
        eq(messages.direction, "inbound"),
      ),
    )
    .orderBy(desc(messages.createdAt))
    .limit(1);

  const lastInboundAt = lastInboundRows[0]?.at;
  if (lastInboundAt && Date.now() - lastInboundAt.getTime() > 24 * 60 * 60 * 1000) {
    deps.logger.info(
      {
        tenantId: input.tenantId,
        conversationId: input.conversationId,
        lastInboundAt: lastInboundAt.toISOString(),
      },
      "reply.blocked_window",
    );
    throw new OutsideServiceWindowError(lastInboundAt);
  }

  const messageId = await sendOutbound(deps, {
    tenantId: input.tenantId,
    conversationId: input.conversationId,
    to: conversation.phone,
    text: input.text,
    sender: "staff",
  });

  await db
    .update(conversations)
    .set({ lastMessageAt: new Date(), updatedAt: new Date() })
    .where(eq(conversations.id, input.conversationId));

  return { messageId };
}
