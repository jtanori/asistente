import { sql } from "drizzle-orm";
import type { Db } from "@ab/database";
import type { Env } from "../env.ts";
import { resolveLlmMode } from "./ai-service.ts";

export const HEALTH_RECENT_FAILURE_HOURS = 24;
export const HEALTH_ALERT_TEXT_MAX = 120;

export type HealthStatus = "operational" | "attention" | "disconnected";
export type EffectiveLlmMode = "live" | "offline";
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
  llm: { mode: EffectiveLlmMode };
  pending: { handoffs: number; humanOwned: number };
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastAlert: HealthAlertSummary | null;
}

export interface HealthStatusInput {
  database: { ok: boolean };
  whatsapp: { configured: boolean; active: boolean };
  llm: { mode: EffectiveLlmMode };
  pending: { handoffs: number; humanOwned: number };
  recentFailure: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toIso(value: unknown): string | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (typeof value === "string") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  return null;
}

function cleanText(value: unknown, maxLength = HEALTH_ALERT_TEXT_MAX): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLength);
}

/**
 * Whitelist only the safe alert fields. Customer names, phones, conversation
 * ids and arbitrary payload keys must never leave the API.
 */
export function sanitizeAlert(
  payload: unknown,
  occurredAt: unknown,
): HealthAlertSummary | null {
  const occurredAtIso = toIso(occurredAt);
  if (!occurredAtIso) return null;

  const record = isRecord(payload) ? payload : {};
  const alert: HealthAlertSummary = {
    reason: cleanText(record.reason) ?? "unknown",
    occurredAt: occurredAtIso,
  };
  const errorCode = cleanText(record.errorCode);
  if (errorCode) alert.errorCode = errorCode;
  const action = cleanText(record.action);
  if (action) alert.action = action;
  return alert;
}

/**
 * Pure state matrix: disconnected > attention > operational.
 * `humanOwned` is informative only; it never marks the assistant as needing
 * attention because a person is already handling the conversation.
 */
export function computeHealthStatus(input: HealthStatusInput): {
  status: HealthStatus;
  reasons: HealthReason[];
} {
  const reasons: HealthReason[] = [];

  if (!input.database.ok) reasons.push("database_unavailable");
  if (!input.whatsapp.active) {
    reasons.push(input.whatsapp.configured ? "channel_inactive" : "channel_missing");
  }
  if (reasons.length > 0) return { status: "disconnected", reasons };

  if (input.recentFailure) reasons.push("recent_failure");
  if (input.llm.mode === "offline") reasons.push("llm_offline");
  if (input.pending.handoffs > 0) reasons.push("pending_handoffs");
  if (reasons.length > 0) return { status: "attention", reasons };

  return { status: "operational", reasons: [] };
}

function effectiveLlmMode(env: Pick<Env, "LLM_MODE" | "LLM_API_KEY">): EffectiveLlmMode {
  try {
    return resolveLlmMode(env.LLM_MODE, env.LLM_API_KEY);
  } catch {
    return "offline";
  }
}

export interface DashboardHealthDeps {
  db: Db;
  env: Pick<Env, "LLM_MODE" | "LLM_API_KEY">;
}

export async function getDashboardHealth(
  deps: DashboardHealthDeps,
  tenantId: string,
  now = new Date(),
): Promise<DashboardHealth> {
  const rows = await deps.db.execute(sql`
    select
      exists(
        select 1 from tenant_channels
        where tenant_id = ${tenantId}
      ) as channel_configured,
      exists(
        select 1 from tenant_channels
        where tenant_id = ${tenantId} and is_active = true
      ) as channel_active,
      (
        select count(*)::int from conversations
        where tenant_id = ${tenantId}
          and status = 'open'
          and owner = 'handoff_requested'
      ) as pending_handoffs,
      (
        select count(*)::int from conversations
        where tenant_id = ${tenantId}
          and status = 'open'
          and owner = 'human_owned'
      ) as pending_human_owned,
      (
        select max(created_at) from messages
        where tenant_id = ${tenantId}
          and direction = 'outbound'
          and status in ('sent', 'delivered', 'read')
      ) as last_success_at,
      (
        select max(created_at) from messages
        where tenant_id = ${tenantId}
          and direction = 'outbound'
          and status = 'failed'
      ) as last_failure_at,
      exists(
        select 1 from messages
        where tenant_id = ${tenantId}
          and direction = 'outbound'
          and status = 'failed'
          and created_at >= now() - make_interval(hours => ${HEALTH_RECENT_FAILURE_HOURS}::int)
      ) as recent_message_failure,
      exists(
        select 1 from events
        where tenant_id = ${tenantId}
          and type = 'alert.raised'
          and occurred_at >= now() - make_interval(hours => ${HEALTH_RECENT_FAILURE_HOURS}::int)
      ) as recent_alert,
      (
        select payload from events
        where tenant_id = ${tenantId}
          and type = 'alert.raised'
        order by occurred_at desc, created_at desc
        limit 1
      ) as last_alert_payload,
      (
        select occurred_at from events
        where tenant_id = ${tenantId}
          and type = 'alert.raised'
        order by occurred_at desc, created_at desc
        limit 1
      ) as last_alert_at
  `);

  const row = (rows[0] ?? {}) as Record<string, unknown>;
  const database = { ok: true };
  const whatsapp = {
    configured: Boolean(row.channel_configured),
    active: Boolean(row.channel_active),
  };
  const llm = { mode: effectiveLlmMode(deps.env) };
  const pending = {
    handoffs: Number(row.pending_handoffs ?? 0),
    humanOwned: Number(row.pending_human_owned ?? 0),
  };
  const recentFailure =
    Boolean(row.recent_message_failure) || Boolean(row.recent_alert);
  const { status, reasons } = computeHealthStatus({
    database,
    whatsapp,
    llm,
    pending,
    recentFailure,
  });
  const lastAlert =
    row.last_alert_payload === null || row.last_alert_payload === undefined
      ? null
      : sanitizeAlert(row.last_alert_payload, row.last_alert_at);

  return {
    checkedAt: now.toISOString(),
    status,
    reasons,
    database,
    whatsapp,
    llm,
    pending,
    lastSuccessAt: toIso(row.last_success_at),
    lastFailureAt: toIso(row.last_failure_at),
    lastAlert,
  };
}
