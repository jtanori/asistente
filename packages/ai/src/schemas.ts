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

export const leadFieldsSchema = z.object({
  name: z.string().nullable(),
  service: z.string().nullable(),
  date: z.string().nullable(),
  time: z.string().nullable().optional(),
  partySize: z.number().int().nullable(),
  area: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export const turnSchema = z.object({
  language: z.enum(["es", "en"]),
  intent: z.enum(INTENTS),
  explicitEscalation: z.boolean(),
  isLead: z.boolean(),
  lead: leadFieldsSchema.nullable(),
  answerType: z.enum(["chitchat", "knowledge", "decline"]),
  needsHuman: z.boolean(),
  handoffReason: z.string().nullable(),
  usedKnowledgeIds: z.array(z.string()),
  reply: z.string().min(1),
});

export type TurnModelOutput = z.infer<typeof turnSchema>;
