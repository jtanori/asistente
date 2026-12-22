import { describe, expect, it, vi } from "vitest";
import type { Db } from "@ab/database";
import type { Logger } from "../src/logger.ts";
import {
  normalizeKnowledgeGapQuestion,
  recordKnowledgeGap,
} from "../src/services/knowledge-gap-service.ts";

function fakeLogger() {
  const info = vi.fn();
  const warn = vi.fn();
  const error = vi.fn();
  const logger: Logger = { info, warn, error };
  return { logger, info, warn, error };
}

function fakeDb(onValues: (values: Record<string, unknown>) => Promise<unknown>): Db {
  const builder = {
    values: (values: Record<string, unknown>) => {
      void onValues(values);
      return builder;
    },
    onConflictDoNothing: () => Promise.resolve(),
  };
  return { insert: () => builder } as unknown as Db;
}

const input = {
  tenantId: "tenant-1",
  conversationId: "conv-1",
  messageId: "msg-1",
  locale: "es" as const,
  question: "¿Cuánto cuesta?",
  reason: "knowledge_gap",
};

describe("normalizeKnowledgeGapQuestion", () => {
  it("groups equivalent questions across case, accents and punctuation", () => {
    expect(normalizeKnowledgeGapQuestion("¿Cuánto cuesta?")).toBe("cuanto cuesta");
    expect(normalizeKnowledgeGapQuestion("  CUANTO   cuesta!!! ")).toBe("cuanto cuesta");
    expect(normalizeKnowledgeGapQuestion("¿A qué hora es el check-in?")).toBe(
      "a que hora es el check in",
    );
  });
});

describe("recordKnowledgeGap", () => {
  it("inserts an idempotent knowledge.gap event with normalized question", async () => {
    const captured: Record<string, unknown>[] = [];
    const { logger } = fakeLogger();
    const db = fakeDb(async (values) => {
      captured.push(values);
    });

    await recordKnowledgeGap({ db, logger }, input);

    expect(captured).toHaveLength(1);
    expect(captured[0]).toEqual({
      tenantId: "tenant-1",
      eventKey: "knowledge.gap:msg-1",
      type: "knowledge.gap",
      payload: {
        conversationId: "conv-1",
        messageId: "msg-1",
        locale: "es",
        question: "¿Cuánto cuesta?",
        normalizedQuestion: "cuanto cuesta",
        reason: "knowledge_gap",
      },
    });
  });

  it("does not throw or log question text when a parameter-bearing insert error occurs", async () => {
    const { logger, warn } = fakeLogger();
    const db = {
      insert: () => ({
        values: () => ({
          onConflictDoNothing: async () => {
            const error = new Error(
              'Failed query: insert into events ... params: ["tenant-1","¿Cuánto cuesta?"]',
            );
            error.name = "DrizzleQueryError";
            throw error;
          },
        }),
      }),
    } as unknown as Db;

    await expect(recordKnowledgeGap({ db, logger }, input)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      {
        tenantId: "tenant-1",
        messageId: "msg-1",
        errorName: "DrizzleQueryError",
      },
      "knowledge_gap.record_failed",
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("Cuánto cuesta");
    expect(JSON.stringify(warn.mock.calls)).not.toContain("Failed query");
  });
});
