export type SupportedLocale = "es" | "en";

export type Intent =
  | "faq_question"
  | "service_inquiry"
  | "booking_request"
  | "complaint"
  | "greeting"
  | "escalation_request"
  | "other";

export type LeadField = "name" | "service" | "date" | "time" | "partySize";

export interface LeadDraft {
  name?: string;
  service?: string;
  date?: string;
  time?: string;
  partySize?: number;
  area?: string;
  notes?: string;
}

export interface Classification {
  language: SupportedLocale;
  intent: Intent;
  isLead: boolean;
  explicitEscalation: boolean;
  confidence: number;
  lead?: LeadDraft;
}

export type ConversationOwner = "automated" | "handoff_requested" | "human_owned";

export type ConversationAction = "request_handoff" | "acknowledge" | "release" | "resolve";
