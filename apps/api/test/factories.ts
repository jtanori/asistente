import { randomUUID } from "node:crypto";
import { hashSync } from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { validatePublishConfig } from "@ab/config";
import {
  configVersions,
  contacts,
  conversations,
  knowledgeItems,
  leads,
  messages,
  tenantChannels,
  tenants,
  users,
} from "@ab/database";
import type { Db } from "@ab/database";

export interface TenantFixture {
  tenantId: string;
  phoneNumberId: string;
  ownerUserId: string;
}

/** Published config with the handoff off — the default for tests. */
export function publishedConfigFixture() {
  const config = {
    schemaVersion: 1,
    business: {
      name: "Integration Test",
      timezone: "America/Hermosillo",
      languages: ["es", "en"],
      defaultLanguage: "es",
    },
    assistant: {
      enabled: true,
      tone: "friendly",
      fallback: "polite_decline",
      autoReplyEnabled: true,
      maxReplyLength: 900,
    },
    modules: {
      faq: true,
      leadCapture: true,
      humanHandoff: false,
      vacationRental: true,
      tours: false,
      restaurant: false,
    },
    lead: { requiredFields: ["name", "date"] },
    handoff: { enabled: false, businessHoursOnly: false },
    notifications: {},
  };

  const validated = validatePublishConfig(config);
  if (!validated.ok) {
    throw new Error(`fixture config invalid: ${JSON.stringify(validated.issues)}`);
  }
  return validated.config;
}

/**
 * Fresh tenant + WhatsApp channel + published config + owner user.
 * Removes any previous tenant with the same slug first (cascade), so every
 * run starts from an empty conversation set.
 */
export async function createTenantFixture(
  db: Db,
  options: { slug: string; phoneNumberId: string; email?: string; password?: string },
): Promise<TenantFixture> {
  await db.delete(tenants).where(eq(tenants.slug, options.slug));

  const [tenant] = await db
    .insert(tenants)
    .values({ name: "Integration Test Tenant", slug: options.slug })
    .returning();
  if (!tenant) throw new Error("fixture tenant insert failed");

  await db.insert(tenantChannels).values({
    tenantId: tenant.id,
    phoneNumberId: options.phoneNumberId,
    displayName: "Integration Test",
    accessTokenRef: "env:WHATSAPP_ACCESS_TOKEN",
  });

  await db.insert(configVersions).values({
    tenantId: tenant.id,
    version: 1,
    status: "published",
    config: publishedConfigFixture(),
    publishedAt: new Date(),
  });

  const [owner] = await db
    .insert(users)
    .values({
      tenantId: tenant.id,
      email: options.email ?? `owner-${options.slug}@demo.local`,
      passwordHash: options.password ? hashSync(options.password, 10) : "fixture:not-used-for-login",
      fullName: "Fixture Owner",
      role: "owner",
    })
    .returning();
  if (!owner) throw new Error("fixture owner insert failed");

  return { tenantId: tenant.id, phoneNumberId: options.phoneNumberId, ownerUserId: owner.id };
}

export async function createContact(
  db: Db,
  tenantId: string,
  phone: string,
  name?: string,
): Promise<{ id: string; phone: string }> {
  const [contact] = await db
    .insert(contacts)
    .values({ tenantId, phone, name: name ?? null, waId: phone })
    .returning({ id: contacts.id, phone: contacts.phone });
  if (!contact) throw new Error("fixture contact insert failed");
  return contact;
}

export async function createOpenConversation(
  db: Db,
  tenantId: string,
  contactId: string,
): Promise<{ id: string }> {
  const [conversation] = await db
    .insert(conversations)
    .values({ tenantId, contactId, status: "open", owner: "automated" })
    .returning({ id: conversations.id });
  if (!conversation) throw new Error("fixture conversation insert failed");
  return conversation;
}

/** A persisted inbound row, exactly as the ingest step writes it. */
export async function createInboundMessage(
  db: Db,
  input: {
    tenantId: string;
    conversationId: string;
    providerId: string;
    body: string;
    createdAt?: Date;
  },
): Promise<{ id: string }> {
  const id = randomUUID();
  await db.insert(messages).values({
    id,
    tenantId: input.tenantId,
    conversationId: input.conversationId,
    providerId: input.providerId,
    direction: "inbound",
    sender: "customer",
    status: "received",
    body: input.body,
    createdAt: input.createdAt ?? new Date(),
  });
  return { id };
}

export async function countMessages(
  db: Db,
  conversationId: string,
  direction?: "inbound" | "outbound",
): Promise<number> {
  const rows = await db
    .select({ id: messages.id })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        direction ? eq(messages.direction, direction) : undefined,
      ),
    );
  return rows.length;
}

export async function createLead(
  db: Db,
  tenantId: string,
  contactId: string,
): Promise<{ id: string }> {
  const [lead] = await db
    .insert(leads)
    .values({ tenantId, contactId, status: "new", payload: { intent: "faq_question" } })
    .returning({ id: leads.id });
  if (!lead) throw new Error("fixture lead insert failed");
  return lead;
}

export async function createKnowledgeItem(db: Db, tenantId: string): Promise<{ id: string }> {
  const [item] = await db
    .insert(knowledgeItems)
    .values({
      tenantId,
      locale: "es",
      category: "Servicios",
      question: "¿Pregunta de la instancia B?",
      answer: "Respuesta de la instancia B.",
      status: "published",
    })
    .returning({ id: knowledgeItems.id });
  if (!item) throw new Error("fixture knowledge insert failed");
  return item;
}
