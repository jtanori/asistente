import { and, eq, lt, sql } from "drizzle-orm";
import {
  configVersions,
  events,
  knowledgeGapDispositions,
  messages,
  tenants,
} from "@ab/database";
import { createDb } from "@ab/database";
import { validatePublishConfig } from "@ab/config";
import { writeAudit } from "../src/audit.ts";
import { loadScriptEnv } from "./load-env.ts";

loadScriptEnv();

/**
 * Retention (B8 / 10.1): deletes messages, events and knowledge-gap
 * dispositions older than each tenant's `retentionDays` window (default 90,
 * min 7). Never touches leads, config or knowledge. Safe to run concurrently —
 * an advisory lock serialises runs.
 *
 *   pnpm --filter @ab/api exec tsx scripts/retention.ts
 */

const DEFAULT_RETENTION_DAYS = 90;

async function retentionDaysFor(tenantId: string): Promise<number> {
  const rows = await db
    .select({ config: configVersions.config })
    .from(configVersions)
    .where(and(eq(configVersions.tenantId, tenantId), eq(configVersions.status, "published")))
    .limit(1);

  const row = rows[0];
  if (!row) return DEFAULT_RETENTION_DAYS;

  const validated = validatePublishConfig(row.config);
  if (!validated.ok) return DEFAULT_RETENTION_DAYS;

  const days = validated.config.retentionDays;
  return typeof days === "number" && days >= 7 ? days : DEFAULT_RETENTION_DAYS;
}

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const db = createDb(url);

async function main(): Promise<void> {
  const totalDeleted = { messages: 0, events: 0, dispositions: 0 };

  // One run at a time (10.1: concurrent runs must not double-count).
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(8814214)`);

    const tenantRows = await tx.select({ id: tenants.id, name: tenants.name }).from(tenants);

    for (const tenant of tenantRows) {
      const days = await retentionDaysFor(tenant.id);
      const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      const deletedMessages = await tx
        .delete(messages)
        .where(and(eq(messages.tenantId, tenant.id), lt(messages.createdAt, cutoff)))
        .returning({ id: messages.id });

      const deletedEvents = await tx
        .delete(events)
        .where(and(eq(events.tenantId, tenant.id), lt(events.occurredAt, cutoff)))
        .returning({ id: events.id });

      const deletedDispositions = await tx
        .delete(knowledgeGapDispositions)
        .where(
          and(
            eq(knowledgeGapDispositions.tenantId, tenant.id),
            lt(knowledgeGapDispositions.resolvedAt, cutoff),
          ),
        )
        .returning({ id: knowledgeGapDispositions.id });

      totalDeleted.messages += deletedMessages.length;
      totalDeleted.events += deletedEvents.length;
      totalDeleted.dispositions += deletedDispositions.length;

      await writeAudit(tx, {
        tenantId: tenant.id,
        action: "retention.run",
        entityType: "tenant",
        entityId: tenant.id,
        actor: "retention-script",
        details: {
          retentionDays: days,
          cutoff: cutoff.toISOString(),
          messagesDeleted: deletedMessages.length,
          eventsDeleted: deletedEvents.length,
          dispositionsDeleted: deletedDispositions.length,
        },
      });

      console.log(
        `[retention] ${tenant.name}: window=${days}d, messages=${deletedMessages.length}, events=${deletedEvents.length}, dispositions=${deletedDispositions.length}`,
      );
    }
  });

  console.log(
    `[retention] done: ${totalDeleted.messages} messages, ${totalDeleted.events} events, ${totalDeleted.dispositions} dispositions deleted`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("[retention] failed:", error);
    process.exit(1);
  });
