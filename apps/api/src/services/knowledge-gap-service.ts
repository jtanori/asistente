import type { SupportedLocale } from "@ab/core";
import { events } from "@ab/database";
import type { Db } from "@ab/database";
import type { Logger } from "../logger.ts";

export interface KnowledgeGapInput {
  tenantId: string;
  conversationId: string;
  messageId: string;
  locale: SupportedLocale;
  question: string;
  reason: string;
}

export interface KnowledgeGapDeps {
  db: Db;
  logger: Logger;
}

/**
 * Normalizes a question so equivalent wording groups together:
 * lowercases, strips diacritics and punctuation, and collapses whitespace.
 */
export function normalizeKnowledgeGapQuestion(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Records one knowledge gap event per inbound message (idempotent via eventKey).
 * Best effort: never throws into the message pipeline and never logs the question text.
 */
export async function recordKnowledgeGap(
  deps: KnowledgeGapDeps,
  input: KnowledgeGapInput,
): Promise<void> {
  const normalizedQuestion = normalizeKnowledgeGapQuestion(input.question);
  try {
    await deps.db
      .insert(events)
      .values({
        tenantId: input.tenantId,
        eventKey: `knowledge.gap:${input.messageId}`,
        type: "knowledge.gap",
        payload: {
          conversationId: input.conversationId,
          messageId: input.messageId,
          locale: input.locale,
          question: input.question,
          normalizedQuestion,
          reason: input.reason,
        },
      })
      .onConflictDoNothing({ target: events.eventKey });
  } catch (error) {
    // Never log the original error: Drizzle query errors can embed bound
    // parameters (including the customer question). Log allowlisted fields only.
    deps.logger.warn(
      {
        tenantId: input.tenantId,
        messageId: input.messageId,
        errorName: error instanceof Error ? error.name : "unknown_error",
      },
      "knowledge_gap.record_failed",
    );
  }
}
