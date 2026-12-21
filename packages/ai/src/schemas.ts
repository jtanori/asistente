import { z } from "zod";

export const INTENTS = [
  "faq_question",
  "service_inquiry",
  "booking_request",
  "complaint",
  "greeting",
  "escalation_request",
  "other",
] as const;

export const classificationSchema = z.object({
  language: z.enum(["es", "en"]),
  intent: z.enum(INTENTS),
  isLead: z.boolean(),
  explicitEscalation: z.boolean(),
  confidence: z.number().min(0).max(1),
  lead: z
    .object({
      name: z.string().nullable(),
      service: z.string().nullable(),
      date: z.string().nullable(),
      partySize: z.number().int().nullable(),
    })
    .nullable(),
});

export type ClassificationModelOutput = z.infer<typeof classificationSchema>;

export const replySchema = z.object({
  reply: z.string(),
  grounded: z.boolean(),
  escalate: z.boolean(),
  escalationReason: z.string().nullable(),
  usedKnowledgeIds: z.array(z.string()),
});

export type ReplySchemaOutput = z.infer<typeof replySchema>;
