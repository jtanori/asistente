import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ enums */

export const configStatusEnum = pgEnum("config_status", ["draft", "published"]);
export const knowledgeStatusEnum = pgEnum("knowledge_status", ["draft", "published", "archived"]);
export const conversationStatusEnum = pgEnum("conversation_status", ["open", "closed"]);
export const conversationOwnerEnum = pgEnum("conversation_owner", [
  "automated",
  "handoff_requested",
  "human_owned",
]);
export const messageDirectionEnum = pgEnum("message_direction", ["inbound", "outbound"]);
export const messageSenderEnum = pgEnum("message_sender", ["customer", "assistant", "staff"]);
export const messageStatusEnum = pgEnum("message_status", [
  "received",
  "processing",
  "sent",
  "delivered",
  "read",
  "failed",
]);
export const leadStatusEnum = pgEnum("lead_status", ["new", "contacted", "converted", "lost"]);
export const handoffStatusEnum = pgEnum("handoff_status", [
  "requested",
  "acknowledged",
  "resolved",
  "released",
]);
export const userRoleEnum = pgEnum("user_role", ["owner", "staff"]);
export const platformRoleEnum = pgEnum("platform_role", ["admin", "legal"]);
export const legalStatusEnum = pgEnum("legal_status", ["draft", "approved"]);

/* ------------------------------------------------------------- helpers */

function createdAt() {
  return timestamp("created_at", { mode: "date" }).notNull().defaultNow();
}

function updatedAt() {
  return timestamp("updated_at", { mode: "date" }).notNull().defaultNow();
}

/* --------------------------------------------------------------- tables */

export const tenants = pgTable("tenants", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  defaultTimezone: text("default_timezone").notNull().default("America/Hermosillo"),
  // Null until the owner finishes the onboarding gate; while null the
  // dashboard serves onboarding at / and redirects other auth pages to /.
  onboardingCompletedAt: timestamp("onboarding_completed_at", { mode: "date" }),
  createdAt: createdAt(),
});

export const tenantChannels = pgTable(
  "tenant_channels",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    provider: text("provider").notNull().default("whatsapp"),
    phoneNumberId: text("phone_number_id").notNull().unique(),
    displayName: text("display_name"),
    // Reference to an env var or secret manager entry — never a token itself.
    accessTokenRef: text("access_token_ref").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
  },
  (table) => [index("tenant_channels_tenant_idx").on(table.tenantId)],
);

export const configVersions = pgTable(
  "config_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    status: configStatusEnum("status").notNull().default("draft"),
    config: jsonb("config").notNull(),
    publishedAt: timestamp("published_at", { mode: "date" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("config_versions_tenant_version_unique").on(table.tenantId, table.version),
    uniqueIndex("config_versions_one_published_per_tenant")
      .on(table.tenantId)
      .where(sql`status = 'published'`),
  ],
);

export const modules = pgTable("modules", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  createdAt: createdAt(),
});

export const tenantModules = pgTable(
  "tenant_modules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    moduleId: uuid("module_id")
      .notNull()
      .references(() => modules.id, { onDelete: "cascade" }),
    enabled: boolean("enabled").notNull().default(true),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("tenant_modules_tenant_module_unique").on(table.tenantId, table.moduleId),
  ],
);

export const knowledgeItems = pgTable(
  "knowledge_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    locale: varchar("locale", { length: 2 }).notNull(),
    pairId: uuid("pair_id").notNull().defaultRandom(),
    category: text("category").notNull().default("general"),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    status: knowledgeStatusEnum("status").notNull().default("draft"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("knowledge_items_tenant_locale_status_idx").on(
      table.tenantId,
      table.locale,
      table.status,
    ),
    uniqueIndex("knowledge_items_tenant_pair_locale_unique").on(
      table.tenantId,
      table.pairId,
      table.locale,
    ),
  ],
);

export const catalogItems = pgTable(
  "catalog_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    category: text("category").notNull().default("general"),
    priceCents: integer("price_cents"),
    currency: varchar("currency", { length: 3 }).notNull().default("MXN"),
    available: boolean("available").notNull().default(true),
    servicePeriod: text("service_period"),
    dietaryTags: jsonb("dietary_tags").$type<string[]>().notNull().default([]),
    allergens: jsonb("allergens").$type<string[]>().notNull().default([]),
    allergensReviewed: boolean("allergens_reviewed").notNull().default(false),
    seasonalUntil: text("seasonal_until"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("catalog_items_tenant_category_idx").on(
      table.tenantId,
      table.category,
    ),
  ],
);

export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    phone: text("phone").notNull(),
    name: text("name"),
    waId: text("wa_id"),
    locale: varchar("locale", { length: 2 }).notNull().default("es"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [uniqueIndex("contacts_tenant_phone_unique").on(table.tenantId, table.phone)],
);

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    status: conversationStatusEnum("status").notNull().default("open"),
    owner: conversationOwnerEnum("owner").notNull().default("automated"),
    lastMessageAt: timestamp("last_message_at", { mode: "date" }),
    closedAt: timestamp("closed_at", { mode: "date" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("conversations_tenant_status_idx").on(table.tenantId, table.status),
    uniqueIndex("conversations_one_open_per_contact")
      .on(table.contactId)
      .where(sql`status = 'open'`),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    // Dedup anchor: the id Meta gives us for the message.
    providerId: text("provider_id"),
    direction: messageDirectionEnum("direction").notNull(),
    sender: messageSenderEnum("sender").notNull(),
    status: messageStatusEnum("status").notNull().default("received"),
    body: text("body").notNull(),
    externalCreatedAt: timestamp("external_created_at", { mode: "date" }),
    // B6 inbox marker: set when the processor finishes with an inbound row.
    // NULL + older than the sweep window = "crashed before finishing".
    processedAt: timestamp("processed_at", { mode: "date" }),
    createdAt: createdAt(),
  },
  (table) => [
    index("messages_conversation_created_idx").on(table.conversationId, table.createdAt),
    uniqueIndex("messages_provider_id_unique")
      .on(table.providerId)
      .where(sql`provider_id is not null`),
  ],
);

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }),
    status: leadStatusEnum("status").notNull().default("new"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    reservation: jsonb("reservation").$type<Record<string, unknown>>().notNull().default({}),
    statusHistory: jsonb("status_history")
      .$type<Array<Record<string, unknown>>>()
      .notNull()
      .default([]),
    sourceMessageId: uuid("source_message_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("leads_tenant_status_idx").on(table.tenantId, table.status)],
);

export const handoffs = pgTable(
  "handoffs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    status: handoffStatusEnum("status").notNull().default("requested"),
    reason: text("reason"),
    // Staff member who acknowledged the handoff (set on takeover).
    assignedTo: uuid("assigned_to"),
    requestedAt: timestamp("requested_at", { mode: "date" }).notNull().defaultNow(),
    acknowledgedAt: timestamp("acknowledged_at", { mode: "date" }),
    resolvedAt: timestamp("resolved_at", { mode: "date" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("handoffs_tenant_status_idx").on(table.tenantId, table.status)],
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    // Idempotency anchor: processing the same event twice is a no-op.
    eventKey: text("event_key").notNull().unique(),
    type: text("type").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    occurredAt: timestamp("occurred_at", { mode: "date" }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (table) => [index("events_tenant_type_idx").on(table.tenantId, table.type)],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    fullName: text("full_name").notNull(),
    role: userRoleEnum("role").notNull().default("staff"),
    // Platform-wide legal/CMS role; NULL for normal tenant users.
    platformRole: platformRoleEnum("platform_role"),
    isActive: boolean("is_active").notNull().default(true),
    // B5: forced password change on first login (cleared by change-password).
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("users_tenant_idx").on(table.tenantId)],
);

export const legalContent = pgTable("legal_content", {
  // Singleton row: application code always uses id = 'default'.
  id: text("id").primaryKey().default("default"),
  content: jsonb("content").$type<Record<string, unknown>>().notNull().default({}),
  status: legalStatusEnum("status").notNull().default("draft"),
  approvalMode: text("approval_mode"),
  approvedAt: timestamp("approved_at", { mode: "date" }),
  approvedBy: uuid("approved_by"),
  updatedAt: updatedAt(),
  updatedBy: uuid("updated_by"),
});

export const marketingInquiryStatusEnum = pgEnum("marketing_inquiry_status", [
  "new",
  "contacted",
  "closed",
]);

export const knowledgeGapDispositionStatusEnum = pgEnum(
  "knowledge_gap_disposition_status",
  ["resolved", "dismissed", "linked"],
);

export const knowledgeGapDispositions = pgTable(
  "knowledge_gap_dispositions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    gapKey: text("gap_key").notNull(),
    locale: varchar("locale", { length: 2 }),
    status: knowledgeGapDispositionStatusEnum("status").notNull(),
    knowledgeItemId: uuid("knowledge_item_id").references(() => knowledgeItems.id, {
      onDelete: "set null",
    }),
    resolvedBy: uuid("resolved_by"),
    resolvedAt: timestamp("resolved_at", { mode: "date" }).notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("knowledge_gap_dispositions_tenant_gap_unique").on(
      table.tenantId,
      table.gapKey,
    ),
    index("knowledge_gap_dispositions_tenant_status_resolved_idx").on(
      table.tenantId,
      table.status,
      table.resolvedAt,
    ),
  ],
);

export const marketingInquiries = pgTable(
  "marketing_inquiries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    locale: varchar("locale", { length: 2 }).notNull().default("es"),
    name: text("name").notNull(),
    businessName: text("business_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    industry: text("industry").notNull(),
    message: text("message").notNull(),
    sourcePath: text("source_path"),
    status: marketingInquiryStatusEnum("status").notNull().default("new"),
    consentAt: timestamp("consent_at", { mode: "date" }).notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("marketing_inquiries_status_created_idx").on(table.status, table.createdAt),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Nullable: a failed login for an unknown email has no tenant to attribute to.
    tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "cascade" }),
    // Kept as a plain uuid so audit history survives user deletion.
    actorUserId: uuid("actor_user_id"),
    actor: text("actor").notNull().default("system"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (table) => [index("audit_logs_tenant_entity_idx").on(table.tenantId, table.entityType)],
);
