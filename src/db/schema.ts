import { boolean, jsonb, pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";

export type ConversationStatus = "asistente" | "espera" | "persona";
export type MessageSender = "cliente" | "asistente" | "personal";
export type MessageStatus = "enviado" | "fallido";
export type LeadStatus = "nuevo" | "contactado" | "calificado" | "convertido" | "perdido";

export type SettingsPayload = {
  horario?: string;
  idioma?: string;
  servicios?: string[];
  saludo?: string;
};

export type SettingsChecklist = {
  responder?: boolean;
  fechas?: boolean;
  contacto?: boolean;
  cliente?: boolean;
  transferir?: boolean;
  confirmacion?: boolean;
};

export const tenants = pgTable("tenants", {
  id: varchar("id", { length: 36 }).primaryKey(),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  whatsapp: varchar("whatsapp", { length: 32 }).notNull(),
  language: varchar("language", { length: 8 }).notNull().default("es"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const users = pgTable("users", {
  id: varchar("id", { length: 36 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 36 })
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  username: varchar("username", { length: 64 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: varchar("full_name", { length: 120 }).notNull(),
  role: varchar("role", { length: 16 }).notNull().default("staff"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  token: varchar("token", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 36 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const conversations = pgTable("conversations", {
  id: varchar("id", { length: 36 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 36 })
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  customerName: varchar("customer_name", { length: 120 }).notNull(),
  phone: varchar("phone", { length: 32 }).notNull(),
  status: varchar("status", { length: 16 }).notNull().default("asistente"),
  lastMessageAt: timestamp("last_message_at", { mode: "date" }).notNull().defaultNow(),
  lastMessagePreview: text("last_message_preview").notNull().default(""),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: varchar("id", { length: 36 }).primaryKey(),
  conversationId: varchar("conversation_id", { length: 36 })
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),
  sender: varchar("sender", { length: 16 }).notNull(),
  body: text("body").notNull(),
  status: varchar("status", { length: 16 }).notNull().default("enviado"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const leads = pgTable("leads", {
  id: varchar("id", { length: 36 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 36 })
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 120 }).notNull(),
  phone: varchar("phone", { length: 32 }).notNull(),
  payload: jsonb("payload").$type<Record<string, string>>().notNull(),
  status: varchar("status", { length: 16 }).notNull().default("nuevo"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const knowledge = pgTable("knowledge", {
  id: varchar("id", { length: 36 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 36 })
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  category: varchar("category", { length: 48 }).notNull(),
  language: varchar("language", { length: 8 }).notNull().default("es"),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  archived: boolean("archived").notNull().default(false),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  id: varchar("id", { length: 36 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 36 })
    .notNull()
    .unique()
    .references(() => tenants.id, { onDelete: "cascade" }),
  draft: jsonb("draft").$type<Record<string, unknown>>().notNull(),
  published: jsonb("published").$type<Record<string, unknown>>().notNull(),
  draftSavedAt: timestamp("draft_saved_at", { mode: "date" }),
  publishedAt: timestamp("published_at", { mode: "date" }),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
});
