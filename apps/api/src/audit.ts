import { auditLogs } from "@ab/database";
import type { Db } from "@ab/database";

export interface AuditEntry {
  /** Null only for events that happen before a tenant is known (failed login). */
  tenantId: string | null;
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  actor?: string;
  details?: Record<string, unknown>;
}

export async function writeAudit(db: Db, entry: AuditEntry): Promise<void> {
  await db.insert(auditLogs).values({
    tenantId: entry.tenantId,
    actorUserId: entry.actorUserId ?? null,
    actor: entry.actorUserId ? entry.actor ?? "user" : entry.actor ?? "system",
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    details: entry.details ?? {},
  });
}
