import { randomUUID } from "node:crypto";
import { events } from "@ab/database";
import type { Db } from "@ab/database";
import { writeAudit } from "../audit.ts";
import type { AuditEntry } from "../audit.ts";
import type { Logger } from "../logger.ts";

export type KnowledgeStatus = "draft" | "published" | "archived";

/**
 * Containment/admin transitions stay fail-open (mutation commits) so a live
 * FAQ can always be archived or unpublished even if audit persistence is down.
 * Creating, editing content and publishing remain fail-closed.
 */
export function isContainmentKnowledgeChange<T extends object>(
  currentStatus: KnowledgeStatus,
  patch: T,
): boolean {
  const record = patch as Record<string, unknown>;
  const keys = Object.keys(record).filter((key) => record[key] !== undefined);
  // Only a status-only patch may fail open. Mixed content/status patches still
  // edit FAQ content and must remain fail-closed to preserve audit coverage.
  if (keys.length === 0 || keys.some((key) => key !== "status")) return false;
  const next = (patch as { status?: KnowledgeStatus }).status;
  if (!next || next === currentStatus) return false;
  if (next === "archived") return true;
  if (currentStatus === "published" && next === "draft") return true;
  if (currentStatus === "archived" && next === "draft") return true;
  return false;
}

export interface AuditAttemptFailure {
  errorName: string;
  errorCode?: string;
}

export type AuditAttemptResult =
  | { ok: true }
  | ({ ok: false } & AuditAttemptFailure);

export interface AuditFailureRecord {
  tenantId: string;
  actorUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  fields?: string[];
  errorName: string;
  errorCode?: string;
  requestId?: string;
  occurredAt: string;
}

export interface AuditFailureEventResult {
  ok: boolean;
  inserted: boolean;
  errorName?: string;
  errorCode?: string;
}

function safeErrorMeta(error: unknown): AuditAttemptFailure {
  let current: unknown = error;
  for (let depth = 0; depth < 3; depth += 1) {
    if (!current || typeof current !== "object") break;
    const record = current as { name?: unknown; code?: unknown; cause?: unknown };
    const code =
      typeof record.code === "string" && /^[0-9A-Z]{5}$/.test(record.code)
        ? record.code
        : undefined;
    const name =
      typeof record.name === "string" && record.name.length > 0
        ? record.name
        : current instanceof Error && current.name
          ? current.name
          : "unknown";
    if (code || !("cause" in record) || !record.cause) {
      return { errorName: name, ...(code ? { errorCode: code } : {}) };
    }
    current = record.cause;
  }
  return { errorName: error instanceof Error && error.name ? error.name : "unknown" };
}

function fieldsFromEntry(entry: AuditEntry): string[] | undefined {
  const raw = entry.details?.fields;
  if (!Array.isArray(raw)) return undefined;
  const fields = raw.filter((item): item is string => typeof item === "string");
  return fields.length > 0 ? fields : undefined;
}

export class AuditWriteError extends Error {
  readonly failure: AuditFailureRecord;

  constructor(failure: AuditFailureRecord) {
    super("audit persistence failed");
    this.name = "AuditWriteError";
    this.failure = failure;
  }
}

export function makeAuditFailureRecord(input: {
  tenantId: string;
  actorUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  entry: AuditEntry;
  attempt: AuditAttemptFailure;
  requestId?: string;
  occurredAt?: string;
}): AuditFailureRecord {
  const fields = fieldsFromEntry(input.entry);
  return {
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    ...(fields ? { fields } : {}),
    errorName: input.attempt.errorName,
    ...(input.attempt.errorCode ? { errorCode: input.attempt.errorCode } : {}),
    ...(input.requestId ? { requestId: input.requestId } : {}),
    occurredAt: input.occurredAt ?? new Date().toISOString(),
  };
}

export function auditFailureEventPayload(record: AuditFailureRecord): Record<string, unknown> {
  return {
    tenantId: record.tenantId,
    actorUserId: record.actorUserId,
    action: record.action,
    entityType: record.entityType,
    entityId: record.entityId,
    ...(record.fields ? { fields: record.fields } : {}),
    reason: "audit_insert_failed",
    errorName: record.errorName,
    ...(record.errorCode ? { errorCode: record.errorCode } : {}),
    ...(record.requestId ? { requestId: record.requestId } : {}),
    occurredAt: record.occurredAt,
  };
}

export function auditFailureEventKey(record: AuditFailureRecord): string {
  // x-request-id is caller-controlled, so it cannot be the idempotency anchor
  // for a committed mutation. Use a per-attempt nonce; requestId stays in the
  // payload for correlation.
  return `audit.write_failed:${record.action}:${record.entityId}:${randomUUID()}`;
}

/**
 * Serializes the audit insert in a savepoint so a failure does not abort the
 * outer transaction when the caller needs to preserve a containment mutation.
 */
export async function writeAuditInSavepoint(
  tx: Db,
  entry: AuditEntry,
): Promise<AuditAttemptResult> {
  try {
    // Drizzle/postgres-js nested transactions use savepoints and isolate the
    // inner failure from the outer transaction.
    await tx.transaction(async (savepointTx) => {
      await writeAudit(savepointTx, entry);
    });
    return { ok: true };
  } catch (cause) {
    return { ok: false, ...safeErrorMeta(cause) };
  }
}

/**
 * Durable operational fallback for a confirmed containment mutation. Never
 * throws: if events is also unavailable the caller still commits containment
 * and records the [ALERT] log after the transaction.
 */
export async function recordAuditFailureEventInSavepoint(
  tx: Db,
  record: AuditFailureRecord,
): Promise<AuditFailureEventResult> {
  try {
    const inserted = await tx.transaction(async (savepointTx) => {
      const rows = await savepointTx
        .insert(events)
        .values({
          tenantId: record.tenantId,
          eventKey: auditFailureEventKey(record),
          type: "audit.write_failed",
          payload: auditFailureEventPayload(record),
        })
        .onConflictDoNothing({ target: events.eventKey })
        .returning({ id: events.id });
      return rows.length > 0;
    });
    return { ok: true, inserted };
  } catch (cause) {
    return { ok: false, inserted: false, ...safeErrorMeta(cause) };
  }
}

export function logAuditFailure(
  logger: Logger,
  record: AuditFailureRecord,
  options?: {
    eventRecorded?: boolean;
    eventInserted?: boolean;
    fallbackErrorName?: string;
    fallbackErrorCode?: string;
  },
): void {
  logger.error(
    {
      tenantId: record.tenantId,
      actorUserId: record.actorUserId,
      action: record.action,
      entityType: record.entityType,
      entityId: record.entityId,
      ...(record.fields ? { fields: record.fields } : {}),
      errorName: record.errorName,
      ...(record.errorCode ? { errorCode: record.errorCode } : {}),
      ...(record.requestId ? { requestId: record.requestId } : {}),
      ...(options?.eventRecorded !== undefined
        ? { fallbackEventRecorded: options.eventRecorded }
        : {}),
      ...(options?.eventInserted !== undefined
        ? { fallbackEventInserted: options.eventInserted }
        : {}),
      ...(options?.fallbackErrorName ? { fallbackErrorName: options.fallbackErrorName } : {}),
      ...(options?.fallbackErrorCode ? { fallbackErrorCode: options.fallbackErrorCode } : {}),
      occurredAt: record.occurredAt,
    },
    "[ALERT] audit.write_failed",
  );
}
