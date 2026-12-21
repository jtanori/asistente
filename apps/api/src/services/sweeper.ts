import { and, eq, lt, sql } from "drizzle-orm";
import { messages } from "@ab/database";
import type { PipelineDeps } from "./pipeline-deps.ts";
import { processInboundMessage } from "./message-processor.ts";

/** Rows that never started processing are retried after this long. */
const NEVER_STARTED_AGE_MS = 60 * 1000;
/** Rows claimed by a run that died are retried after this long. */
const STUCK_CLAIM_AGE_MS = 5 * 60 * 1000;

/**
 * Crash recovery (B6): re-enters the processor for inbound rows that were
 * persisted but never finished. Idempotent — the processor's claim protocol
 * refuses rows that are already stamped or currently running.
 *
 * Runs on boot and every 60s from index.ts (single-instance assumption).
 */
export async function sweepStuckMessages(deps: PipelineDeps): Promise<number> {
  const { db, logger } = deps;

  const neverStarted = await db
    .select({ id: messages.id })
    .from(messages)
    .where(
      and(
        eq(messages.direction, "inbound"),
        eq(messages.status, "received"),
        sql`${messages.processedAt} is null`,
        lt(messages.createdAt, new Date(Date.now() - NEVER_STARTED_AGE_MS)),
      ),
    )
    .limit(50);

  const stuckClaims = await db
    .select({ id: messages.id })
    .from(messages)
    .where(
      and(
        eq(messages.direction, "inbound"),
        eq(messages.status, "processing"),
        sql`${messages.processedAt} is null`,
        lt(messages.createdAt, new Date(Date.now() - STUCK_CLAIM_AGE_MS)),
      ),
    )
    .limit(50);

  const candidates = [...neverStarted, ...stuckClaims];
  if (candidates.length === 0) return 0;

  let reprocessed = 0;
  for (const candidate of candidates) {
    const result = await processInboundMessage(deps, candidate.id);
    if (result.status === "processed") reprocessed += 1;
  }

  if (reprocessed > 0) {
    logger.info({ reprocessed, candidates: candidates.length }, "sweeper.reprocessed");
  }
  return reprocessed;
}
