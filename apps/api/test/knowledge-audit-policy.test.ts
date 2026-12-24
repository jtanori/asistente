import { describe, expect, it } from "vitest";
import {
  auditFailureEventKey,
  auditFailureEventPayload,
  isContainmentKnowledgeChange,
  logAuditFailure,
  makeAuditFailureRecord,
} from "../src/services/knowledge-audit.ts";
import type { Logger } from "../src/logger.ts";

describe("isContainmentKnowledgeChange", () => {
  it("classifies visibility-reducing and archive-admin transitions as containment", () => {
    expect(isContainmentKnowledgeChange("published", { status: "draft" })).toBe(true);
    expect(isContainmentKnowledgeChange("published", { status: "archived" })).toBe(true);
    expect(isContainmentKnowledgeChange("draft", { status: "archived" })).toBe(true);
    expect(isContainmentKnowledgeChange("archived", { status: "draft" })).toBe(true);
  });

  it("keeps publishing, content edits and mixed content/status patches fail-closed", () => {
    expect(isContainmentKnowledgeChange("draft", { status: "published" })).toBe(false);
    expect(isContainmentKnowledgeChange("published", { status: "published" })).toBe(false);
    expect(isContainmentKnowledgeChange("published", {})).toBe(false);
    expect(isContainmentKnowledgeChange("draft", {})).toBe(false);
    expect(isContainmentKnowledgeChange("archived", { status: "published" })).toBe(false);
    expect(isContainmentKnowledgeChange("published", { question: "changed" })).toBe(false);
    expect(
      isContainmentKnowledgeChange("published", { status: "draft", question: "changed" }),
    ).toBe(false);
    expect(
      isContainmentKnowledgeChange("published", { status: "draft", answer: "changed" }),
    ).toBe(false);
  });
});

describe("audit failure metadata", () => {
  const entry = {
    tenantId: "tenant-1",
    actorUserId: "user-1",
    action: "knowledge.updated",
    entityType: "knowledge_item",
    entityId: "kn-1",
    details: {
      fields: ["status"],
      question: "Pregunta secreta",
      answer: "Respuesta secreta",
    },
  };

  it("only carries allow-listed metadata and field names, never FAQ content", () => {
    const record = makeAuditFailureRecord({
      tenantId: "tenant-1",
      actorUserId: "user-1",
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      entry,
      attempt: { errorName: "DatabaseError", errorCode: "P0001" },
      requestId: "req-1",
      occurredAt: "2026-12-24T12:00:00.000Z",
    });
    const payload = auditFailureEventPayload(record);
    const serialized = JSON.stringify(payload);

    expect(payload).toMatchObject({
      tenantId: "tenant-1",
      actorUserId: "user-1",
      action: "knowledge.updated",
      entityType: "knowledge_item",
      entityId: "kn-1",
      fields: ["status"],
      reason: "audit_insert_failed",
      errorName: "DatabaseError",
      errorCode: "P0001",
      requestId: "req-1",
    });
    expect(serialized).not.toContain("Pregunta secreta");
    expect(serialized).not.toContain("Respuesta secreta");
    const firstKey = auditFailureEventKey(record);
    expect(firstKey).toMatch(/^audit\.write_failed:knowledge\.updated:kn-1:[0-9a-f-]{36}$/);
    expect(auditFailureEventKey(record)).not.toBe(firstKey);
  });

  it("logs only safe operational metadata", () => {
    const calls: Array<{ meta: Record<string, unknown>; message: string }> = [];
    const logger: Logger = {
      info: () => {},
      warn: () => {},
      error: (meta, message) => {
        calls.push({ meta: meta as Record<string, unknown>, message: String(message) });
      },
    };
    const record = makeAuditFailureRecord({
      tenantId: "tenant-1",
      actorUserId: "user-1",
      action: "knowledge.archived",
      entityType: "knowledge_item",
      entityId: "kn-1",
      entry: {
        tenantId: "tenant-1",
        actorUserId: "user-1",
        action: "knowledge.archived",
        entityType: "knowledge_item",
        entityId: "kn-1",
        details: { fields: ["status"] },
      },
      attempt: { errorName: "DatabaseError" },
      requestId: "req-1",
      occurredAt: "2026-12-24T12:00:00.000Z",
    });

    logAuditFailure(logger, record, { eventRecorded: false, eventInserted: false });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.message).toBe("[ALERT] audit.write_failed");
    expect(calls[0]?.meta).toMatchObject({
      tenantId: "tenant-1",
      action: "knowledge.archived",
      entityId: "kn-1",
      fields: ["status"],
      fallbackEventRecorded: false,
      fallbackEventInserted: false,
    });
    expect(JSON.stringify(calls[0]?.meta)).not.toContain("Pregunta secreta");
  });
});
