export type Owner = "automated" | "handoff_requested" | "human_owned";

export interface MeUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  platformRole: "admin" | "legal" | null;
  tenantId: string;
  tenantName: string;
  tenantTimezone?: string;
}

export interface MeResponse {
  user: MeUser | null;
}

export interface Summary {
  openConversations: number;
  automatedConversations: number;
  activeHandoffs: number;
  newLeads: number;
  failedMessages: number;
  pendingReservations: number;
  knowledgeGaps: number;
  knowledgeDrafts: number;
  lastEventAt: string | null;
}

export type HealthStatus = "operational" | "attention" | "disconnected";
export type ShellHealthStatus = HealthStatus | "unknown";

export type HealthReason =
  | "database_unavailable"
  | "channel_missing"
  | "channel_inactive"
  | "recent_failure"
  | "llm_offline"
  | "pending_handoffs";

export interface HealthAlertSummary {
  reason: string;
  errorCode?: string;
  action?: string;
  occurredAt: string;
}

export interface DashboardHealth {
  checkedAt: string;
  status: HealthStatus;
  reasons: HealthReason[];
  database: { ok: boolean };
  whatsapp: { configured: boolean; active: boolean };
  llm: { mode: "live" | "offline" };
  pending: { handoffs: number; humanOwned: number };
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastAlert: HealthAlertSummary | null;
}

export interface ConversationListItem {
  id: string;
  owner: Owner;
  status: string;
  lastMessageAt: string | null;
  contactName: string | null;
  phone: string;
  lastMessage: { body: string; createdAt: string } | null;
}

export interface MessageItem {
  id: string;
  sender: string;
  direction: string;
  status: string;
  body: string;
  createdAt: string;
}

export interface ConversationDetail {
  conversation: {
    id: string;
    owner: Owner;
    status: string;
    lastMessageAt: string | null;
    createdAt: string;
    contactName: string | null;
    phone: string;
  };
  messages: MessageItem[];
}

export interface LeadReservation {
  name: string | null;
  date: string | null;
  time: string | null;
  partySize: number | null;
  service: string | null;
  area: string | null;
  notes: string | null;
  proposedTime: string | null;
  complete: boolean;
}

export interface Lead {
  id: string;
  status: string;
  payload: Record<string, unknown>;
  reservation?: LeadReservation;
  complete?: boolean;
  statusHistory?: Array<Record<string, unknown>>;
  createdAt: string;
  contactName: string | null;
  phone: string;
}

export interface CatalogItem {
  id: string;
  name: string;
  description: string | null;
  category: string;
  price: number | null;
  currency: string;
  available: boolean;
  servicePeriod: string | null;
  dietaryTags: string[];
  allergens: string[];
  allergensReviewed: boolean;
  seasonalUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeItem {
  id: string;
  pairId?: string;
  locale: string;
  category: string;
  question: string;
  answer: string;
  status: string;
  updatedAt: string;
}

export interface KnowledgeGap {
  normalizedQuestion: string | null;
  sampleQuestion: string | null;
  locale: string | null;
  count: number;
  lastSeen: string | null;
}

export interface SettingsResponse {
  published: Record<string, unknown> | null;
  publishedVersion: number | null;
  draft: Record<string, unknown> | null;
  draftVersion: number | null;
}

export interface ApiIssue {
  path: string;
  message: string;
}

export interface PreviewHistoryTurn {
  role: "user" | "assistant";
  content: string;
}

export type PreviewSkipReason = "assistant_disabled" | "auto_reply_disabled";

export interface PreviewKnowledgeSource {
  id: string;
  question: string;
  locale: string;
  status: "published" | "draft";
}

export interface PreviewContext {
  configSource: "draft" | "published";
  configVersion: number | null;
  knowledgePublished: number;
  knowledgeDraft: number;
}

export interface PreviewLead {
  name: string | null;
  service: string | null;
  date: string | null;
  time: string | null;
  partySize: number | null;
  area: string | null;
  notes: string | null;
}

export type PreviewAnswerType = "chitchat" | "knowledge" | "decline";

export interface PreviewResponse {
  wouldReply: boolean;
  skipReason: PreviewSkipReason | null;
  tier: 0 | 1 | null;
  reply: string | null;
  language: "es" | "en" | null;
  intent: string | null;
  answerType: PreviewAnswerType | null;
  explicitEscalation: boolean;
  isLead: boolean;
  lead: PreviewLead | null;
  missingFields: string[];
  needsHuman: boolean;
  handoffReason: string | null;
  safetyRule: string | null;
  wouldHandoff: boolean;
  usedKnowledgeIds: string[];
  sources: PreviewKnowledgeSource[];
  context: PreviewContext;
}
