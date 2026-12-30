import type { LeadField } from "@ab/core";
import { z } from "zod";
import { hoursConfigSchema, policiesConfigSchema, verticalIdSchema } from "./verticals.ts";

const localeSchema = z.enum(["es", "en"]);

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalTrimmedString = (max: number) =>
  z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());
const optionalCurrency = z.preprocess(
  emptyToUndefined,
  z.string().regex(/^[A-Z]{3}$/).optional(),
);

const leadFieldSchema = z.enum([
  "name",
  "service",
  "date",
  "time",
  "partySize",
] as const satisfies readonly LeadField[]);

export const tenantConfigSchema = z
  .object({
    schemaVersion: z.literal(1),

    /** B8/10.1: how long messages and events are kept, in days. */
    retentionDays: z.number().int().min(7).max(3650).default(90),

    business: z
      .object({
        name: z.string().min(1),
        timezone: z.string().min(1).default("America/Hermosillo"),
        languages: z.array(localeSchema).min(1),
        defaultLanguage: localeSchema,
        verticalId: verticalIdSchema.default("generic"),
        packVersion: z
          .string()
          .regex(/^\d+\.\d+\.\d+$/)
          .default("1.0.0"),
        address: optionalTrimmedString(300),
        mapsUrl: optionalUrl,
        currency: optionalCurrency,
      })
      .passthrough(),

    assistant: z
      .object({
        enabled: z.boolean(),
        tone: z.enum(["friendly", "formal", "concise"]),
        fallback: z.enum(["human_handoff", "polite_decline"]),
        autoReplyEnabled: z.boolean(),
        maxReplyLength: z.number().int().min(100).max(4000).default(900),
      })
      .passthrough(),

    modules: z
      .object({
        faq: z.boolean(),
        leadCapture: z.boolean(),
        humanHandoff: z.boolean(),
        vacationRental: z.boolean(),
        tours: z.boolean(),
        restaurant: z.boolean(),
      })
      .passthrough(),

    lead: z
      .object({
        requiredFields: z.array(leadFieldSchema),
      })
      .passthrough(),

    handoff: z
      .object({
        enabled: z.boolean(),
        notifyWebhookUrl: z.string().url().optional(),
        businessHoursOnly: z.boolean(),
      })
      .passthrough(),

    notifications: z
      .object({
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
          .passthrough()
          .optional(),
      })
      .passthrough(),

    hours: hoursConfigSchema.optional(),
    policies: policiesConfigSchema.optional(),
  })
  .passthrough();

export type TenantConfig = z.infer<typeof tenantConfigSchema>;
