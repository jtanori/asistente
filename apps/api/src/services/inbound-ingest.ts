import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import type { InboundTextMessage } from "@ab/whatsapp";
import { contacts, conversations, messages, tenantChannels } from "@ab/database";
import type { Db } from "@ab/database";
import type { Logger } from "../logger.ts";
import type { PipelineDeps } from "./pipeline-deps.ts";

export type IngestResult =
  | { status: "unknown_channel" }
  | { status: "duplicate" }
  | {
      status: "ingested";
      messageId: string;
      tenantId: string;
      conversationId: string;
      contactId: string;
    };

async function upsertContact(
  db: Db,
  tenantId: string,
  inbound: InboundTextMessage,
): Promise<{ id: string; phone: string; name: string | null }> {
  const existing = await db
    .select({ id: contacts.id, phone: contacts.phone, name: contacts.name })
    .from(contacts)
    .where(and(eq(contacts.tenantId, tenantId), eq(contacts.phone, inbound.from)))
    .limit(1);

  const row = existing[0];
  if (!row) {
    const inserted = await db
      .insert(contacts)
      .values({
        tenantId,
        phone: inbound.from,
        name: inbound.customerName ?? null,
        waId: inbound.from,
      })
      .returning({ id: contacts.id, phone: contacts.phone, name: contacts.name });
    const created = inserted[0];
    if (!created) throw new Error("contact insert failed");
    return created;
  }

  if (!row.name && inbound.customerName) {
    await db
      .update(contacts)
      .set({ name: inbound.customerName, updatedAt: new Date() })
      .where(eq(contacts.id, row.id));
    return { ...row, name: inbound.customerName };
  }

  return row;
}

async function findOrCreateConversation(
  db: Db,
  tenantId: string,
  contactId: string,
): Promise<{ id: string }> {
  const open = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(
      and(
        eq(conversations.tenantId, tenantId),
        eq(conversations.contactId, contactId),
        eq(conversations.status, "open"),
      ),
    )
    .limit(1);

  const found = open[0];
  if (found) return found;

  const created = await db
    .insert(conversations)
    .values({ tenantId, contactId, status: "open", owner: "automated" })
    .onConflictDoNothing()
    .returning({ id: conversations.id });

  const row = created[0];
  if (row) return row;

  // Lost the race: the partial unique index made this a no-op, so the open
  // conversation already exists.
  const again = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(
      and(
        eq(conversations.tenantId, tenantId),
        eq(conversations.contactId, contactId),
        eq(conversations.status, "open"),
      ),
    )
    .limit(1);

  const reselected = again[0];
  if (!reselected) throw new Error("conversation could not be created");
  return reselected;
}

/**
 * Durable half of the inbound path (B6 inbox pattern): everything here is a
 * database write and is awaited BEFORE the webhook returns 200 to Meta.
 * No AI, no outbound calls, no side effects that can be lost on a crash.
 */
export async function ingestInbound(
  deps: PipelineDeps,
  inbound: InboundTextMessage,
): Promise<IngestResult> {
  const { db, logger } = deps;

  // 1. tenant resolution — from metadata.phone_number_id only.
  const channelRows = await db
    .select({ tenantId: tenantChannels.tenantId })
    .from(tenantChannels)
    .where(eq(tenantChannels.phoneNumberId, inbound.phoneNumberId))
    .limit(1);

  const channel = channelRows[0];
  if (!channel) {
    logger.warn(
      { phoneNumberId: inbound.phoneNumberId, providerMessageId: inbound.providerMessageId },
      "inbound.unknown_channel",
    );
    return { status: "unknown_channel" };
  }
  const tenantId = channel.tenantId;

  // 2. contact upsert
  const contact = await upsertContact(db, tenantId, inbound);

  // 3. the one open conversation for this contact
  const conversation = await findOrCreateConversation(db, tenantId, contact.id);

  // 4. inbound message, deduplicated on provider_id (T-08)
  const inserted = await db
    .insert(messages)
    .values({
      id: randomUUID(),
      tenantId,
      conversationId: conversation.id,
      providerId: inbound.providerMessageId,
      direction: "inbound",
      sender: "customer",
      status: "received",
      body: inbound.text,
      externalCreatedAt: new Date(inbound.timestamp * 1000),
    })
    .onConflictDoNothing({ target: messages.providerId, where: sql`provider_id is not null` })
    .returning({ id: messages.id });

  const messageId = inserted[0]?.id;
  if (!messageId) {
    logger.info(
      { providerMessageId: inbound.providerMessageId, conversationId: conversation.id },
      "inbound.duplicate",
    );
    return { status: "duplicate" };
  }

  // 5. touch the conversation
  await db
    .update(conversations)
    .set({ lastMessageAt: new Date(), updatedAt: new Date() })
    .where(eq(conversations.id, conversation.id));

  logger.info(
    {
      providerMessageId: inbound.providerMessageId,
      tenantId,
      conversationId: conversation.id,
      messageId,
    },
    "inbound.received",
  );

  return {
    status: "ingested",
    messageId,
    tenantId,
    conversationId: conversation.id,
    contactId: contact.id,
  };
}
