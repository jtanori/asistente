import type { LeadField } from "@ab/core";
import { z } from "zod";

const localeSchema = z.enum(["es", "en"]);

const leadFieldSchema = z.enum([
  "name",
  "service",
  "date",
  "partySize",
] as const satisfies readonly LeadField[]);

export const tenantConfigSchema = z.object({
  schemaVersion: z.literal(1),

  /** B8/10.1: how long messages and events are kept, in days. */
  retentionDays: z.number().int().min(7).max(3650).default(90),

  business: z.object({
    name: z.string().min(1),
    timezone: z.string().min(1).default("America/Hermosillo"),
    languages: z.array(localeSchema).min(1),
    defaultLanguage: localeSchema,
  }),

  assistant: z.object({
    enabled: z.boolean(),
    tone: z.enum(["friendly", "formal", "concise"]),
    fallback: z.enum(["human_handoff", "polite_decline"]),
    autoReplyEnabled: z.boolean(),
    maxReplyLength: z.number().int().min(100).max(4000).default(900),
  }),

  modules: z.object({
    faq: z.boolean(),
    leadCapture: z.boolean(),
    humanHandoff: z.boolean(),
    vacationRental: z.boolean(),
    tours: z.boolean(),
    restaurant: z.boolean(),
  }),

  lead: z.object({
    requiredFields: z.array(leadFieldSchema),
  }),

  handoff: z.object({
    enabled: z.boolean(),
    notifyWebhookUrl: z.string().url().optional(),
    businessHoursOnly: z.boolean(),
  }),

  notifications: z.object({
    leadWebhookUrl: z.string().url().optional(),
    alertWebhookUrl: z.string().url().optional(),
    ownerAlerts: z
      .object({
        enabled: z.boolean().default(false),
        phone: z
          .string()
          .regex(/^\+[1-9]\d{7,14}$/, "must be an E.164 phone number (for example +521555000000)")
          .optional(),
        templateName: z.string().min(1).max(64).optional(),
        templateLanguage: z
          .string()
          .regex(/^(?:es|en)(?:_[A-Z]{2})?$/, "must be an es/en Meta template language code")
          .optional(),
      })
      .optional(),
  }),
});

export type TenantConfig = z.infer<typeof tenantConfigSchema>;
