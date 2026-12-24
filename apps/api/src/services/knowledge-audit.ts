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
export function isContainmentKnowledgeChange(
  currentStatus: KnowledgeStatus,
  patch: { status?: KnowledgeStatus },
): boolean {
  const next = patch.status;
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
  return `audit.write_failed:${record.action}:${record.entityId}:${
    record.requestId ?? randomUUID()
  }`;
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
    await tx.transaction(async (savepointTx) => {
      await savepointTx
        .insert(events)
        .values({
          tenantId: record.tenantId,
          eventKey: auditFailureEventKey(record),
          type: "audit.write_failed",
          payload: auditFailureEventPayload(record),
        })
        .onConflictDoNothing({ target: events.eventKey });
    });
    return { ok: true };
  } catch (cause) {
    return { ok: false, ...safeErrorMeta(cause) };
  }
}

export function logAuditFailure(
  logger: Logger,
  record: AuditFailureRecord,
  options?: { eventRecorded?: boolean; fallbackErrorName?: string; fallbackErrorCode?: string },
): void {
  logger.error(
    {
      tenantId: record.tenantId,
      actorUserId: record.actorUserId,
      action: record.action,
      entityType: record.entityType,
      entityId: record.entityId,
      errorName: record.errorName,
      ...(record.errorCode ? { errorCode: record.errorCode } : {}),
      ...(record.requestId ? { requestId: record.requestId } : {}),
      ...(options?.eventRecorded !== undefined
        ? { fallbackEventRecorded: options.eventRecorded }
        : {}),
      ...(options?.fallbackErrorName ? { fallbackErrorName: options.fallbackErrorName } : {}),
      ...(options?.fallbackErrorCode ? { fallbackErrorCode: options.fallbackErrorCode } : {}),
      occurredAt: record.occurredAt,
    },
    "[ALERT] audit.write_failed",
  );
}
