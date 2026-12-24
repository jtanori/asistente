import { Writable } from "node:stream";
import { and, eq, sql } from "drizzle-orm";
import {
  auditLogs,
  createDb,
  events,
  knowledgeItems,
  runMigrations,
  tenants,
} from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.ts";
import { signToken } from "../src/auth.ts";
import { loadEnv } from "../src/env.ts";
import { createTenantFixture } from "./factories.ts";

const SLUG = "itest-knowledge-audit";
const CHANNEL = "KN_AUDIT_PNID";

function sqlLiteral(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

describe.skipIf(!process.env.DATABASE_URL_TEST)(
  "knowledge audit containment policy",
  () => {
    let db: Db;
    let app: Awaited<ReturnType<typeof buildApp>>;
    let token = "";
    let tenantId = "";
    let ownerUserId = "";
    const logChunks: string[] = [];

    async function dropTestTriggers(): Promise<void> {
      await db.execute(sql.raw("DROP TRIGGER IF EXISTS ab_fail_audit_test ON audit_logs"));
      await db.execute(sql.raw("DROP TRIGGER IF EXISTS ab_fail_event_test ON events"));
      await db.execute(sql.raw("DROP FUNCTION IF EXISTS ab_fail_audit_test()"));
      await db.execute(sql.raw("DROP FUNCTION IF EXISTS ab_fail_event_test()"));
    }

    async function installAuditFailureTrigger(filter: {
      action?: string;
      entityId?: string;
    }): Promise<void> {
      const conditions = [`NEW.tenant_id = ${sqlLiteral(tenantId)}`];
      if (filter.action) conditions.push(`NEW.action = ${sqlLiteral(filter.action)}`);
      if (filter.entityId) conditions.push(`NEW.entity_id = ${sqlLiteral(filter.entityId)}`);
      await db.execute(
        sql.raw(`
          CREATE OR REPLACE FUNCTION ab_fail_audit_test()
          RETURNS trigger
          LANGUAGE plpgsql
          AS $$
          BEGIN
            IF ${conditions.join(" AND ")} THEN
              RAISE EXCEPTION 'simulated audit failure';
            END IF;
            RETURN NEW;
          END;
          $$;
        `),
      );
      await db.execute(
        sql.raw(`
          CREATE TRIGGER ab_fail_audit_test
          BEFORE INSERT ON audit_logs
          FOR EACH ROW EXECUTE FUNCTION ab_fail_audit_test();
        `),
      );
    }

    async function installEventFailureTrigger(): Promise<void> {
      await db.execute(
        sql.raw(`
          CREATE OR REPLACE FUNCTION ab_fail_event_test()
          RETURNS trigger
          LANGUAGE plpgsql
          AS $$
          BEGIN
            IF NEW.tenant_id = ${sqlLiteral(tenantId)}
               AND NEW.type = 'audit.write_failed' THEN
              RAISE EXCEPTION 'simulated event failure';
            END IF;
            RETURN NEW;
          END;
          $$;
        `),
      );
      await db.execute(
        sql.raw(`
          CREATE TRIGGER ab_fail_event_test
          BEFORE INSERT ON events
          FOR EACH ROW EXECUTE FUNCTION ab_fail_event_test();
        `),
      );
    }

    beforeAll(async () => {
      const url = process.env.DATABASE_URL_TEST;
      if (!url) throw new Error("DATABASE_URL_TEST is not set");
      db = createDb(url);
      await runMigrations(url);

      const fixture = await createTenantFixture(db, { slug: SLUG, phoneNumberId: CHANNEL });
      tenantId = fixture.tenantId;
      ownerUserId = fixture.ownerUserId;
      const env = loadEnv();
      token = await signToken(
        { sub: ownerUserId, tid: tenantId, role: "owner" },
        env.JWT_SECRET,
      );

      const logStream = new Writable({
        write(chunk, _encoding, callback) {
          logChunks.push(String(chunk));
          callback();
        },
      });
      app = await buildApp({ env, db, logStream });
      await app.ready();
    });

    beforeEach(async () => {
      logChunks.length = 0;
      await dropTestTriggers();
    });

    afterAll(async () => {
      if (db) await dropTestTriggers();
      if (app) await app.close();
      if (db) {
        await db.delete(tenants).where(eq(tenants.slug, SLUG));
        const client = (
          db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
        ).$client;
        await client?.end({ timeout: 5 });
      }
    }, 30_000);

    async function insertKnowledge(
      status: "draft" | "published",
      question = "¿Pregunta de prueba?",
    ) {
      const rows = await db
        .insert(knowledgeItems)
        .values({
          tenantId,
          locale: "es",
          category: "General",
          question,
          answer: "Respuesta de prueba.",
          status,
        })
        .returning({ id: knowledgeItems.id, updatedAt: knowledgeItems.updatedAt });
      const row = rows[0];
      if (!row) throw new Error("knowledge fixture insert failed");
      return row;
    }

    async function currentItem(id: string) {
      const rows = await db
        .select({
          status: knowledgeItems.status,
          question: knowledgeItems.question,
        })
        .from(knowledgeItems)
        .where(and(eq(knowledgeItems.id, id), eq(knowledgeItems.tenantId, tenantId)));
      return rows[0];
    }

    async function auditRowsFor(id: string) {
      return db
        .select({ action: auditLogs.action })
        .from(auditLogs)
        .where(and(eq(auditLogs.tenantId, tenantId), eq(auditLogs.entityId, id)));
    }

    async function auditFailureEvents() {
      const rows = await db
        .select({ payload: events.payload })
        .from(events)
        .where(and(eq(events.tenantId, tenantId), eq(events.type, "audit.write_failed")));
      return rows.map((row) => row.payload as Record<string, unknown>);
    }

    function authHeaders() {
      return { authorization: `Bearer ${token}` };
    }

    it("commits archive and records a sanitized fallback event when audit insert fails", async () => {
      const item = await insertKnowledge("published", "Pregunta secreta de archivo");
      await installAuditFailureTrigger({ action: "knowledge.archived", entityId: item.id });
      try {
        const response = await app.inject({
          method: "DELETE",
          url: `/api/knowledge/${item.id}`,
          headers: authHeaders(),
        });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({ ok: true, status: "archived" });
        expect((await currentItem(item.id))?.status).toBe("archived");
        expect(await auditRowsFor(item.id)).toHaveLength(0);

        const failures = (await auditFailureEvents()).filter(
          (payload) => payload.entityId === item.id,
        );
        expect(failures).toHaveLength(1);
        expect(failures[0]).toMatchObject({
          tenantId,
          actorUserId: ownerUserId,
          action: "knowledge.archived",
          entityType: "knowledge_item",
          entityId: item.id,
          reason: "audit_insert_failed",
          errorName: "PostgresError",
          errorCode: "P0001",
        });
        expect(JSON.stringify(failures[0])).not.toContain("Pregunta secreta de archivo");

        const logs = logChunks.join("");
        expect(logs).toContain("[ALERT] audit.write_failed");
        expect(logs).toContain('"fallbackEventRecorded":true');
        expect(logs).toContain('"fallbackEventInserted":true');
        expect(logs).not.toContain("Pregunta secreta de archivo");
      } finally {
        await dropTestTriggers();
      }
    });

    it("commits unpublishing a published item when audit insert fails", async () => {
      const item = await insertKnowledge("published", "Pregunta publicada secreta");
      await installAuditFailureTrigger({ action: "knowledge.updated", entityId: item.id });
      try {
        const response = await app.inject({
          method: "PATCH",
          url: `/api/knowledge/${item.id}`,
          headers: authHeaders(),
          payload: {
            status: "draft",
            expectedUpdatedAt: item.updatedAt.toISOString(),
          },
        });

        expect(response.statusCode).toBe(200);
        expect((await currentItem(item.id))?.status).toBe("draft");
        expect(await auditRowsFor(item.id)).toHaveLength(0);

        const failures = (await auditFailureEvents()).filter(
          (payload) => payload.entityId === item.id,
        );
        expect(failures).toHaveLength(1);
        expect(failures[0]).toMatchObject({
          action: "knowledge.updated",
          entityId: item.id,
          fields: ["status"],
          reason: "audit_insert_failed",
        });
        expect(JSON.stringify(failures[0])).not.toContain("Pregunta publicada secreta");
      } finally {
        await dropTestTriggers();
      }
    });

    it("keeps mixed content/status patches fail-closed when audit insert fails", async () => {
      const item = await insertKnowledge("published", "Pregunta publicada original");
      await installAuditFailureTrigger({ action: "knowledge.updated", entityId: item.id });
      try {
        const response = await app.inject({
          method: "PATCH",
          url: `/api/knowledge/${item.id}`,
          headers: authHeaders(),
          payload: {
            status: "draft",
            question: "Pregunta mixta no auditada",
            expectedUpdatedAt: item.updatedAt.toISOString(),
          },
        });

        expect(response.statusCode).toBe(500);
        const row = await currentItem(item.id);
        expect(row).toMatchObject({
          status: "published",
          question: "Pregunta publicada original",
        });
        expect(await auditRowsFor(item.id)).toHaveLength(0);
        expect(
          (await auditFailureEvents()).filter((payload) => payload.entityId === item.id),
        ).toHaveLength(0);
        const logs = logChunks.join("");
        expect(logs).toContain("[ALERT] audit.write_failed");
        expect(logs).toContain('"fields":["question","status"]');
        expect(logs).not.toContain("Pregunta mixta no auditada");
      } finally {
        await dropTestTriggers();
      }
    });

    it("keeps content edits fail-closed when audit insert fails", async () => {
      const item = await insertKnowledge("published", "Pregunta original");
      await installAuditFailureTrigger({ action: "knowledge.updated", entityId: item.id });
      try {
        const response = await app.inject({
          method: "PATCH",
          url: `/api/knowledge/${item.id}`,
          headers: authHeaders(),
          payload: {
            question: "Intento no auditado",
            expectedUpdatedAt: item.updatedAt.toISOString(),
          },
        });

        expect(response.statusCode).toBe(500);
        const row = await currentItem(item.id);
        expect(row?.question).toBe("Pregunta original");
        expect(await auditRowsFor(item.id)).toHaveLength(0);
        expect(
          (await auditFailureEvents()).filter((payload) => payload.entityId === item.id),
        ).toHaveLength(0);
        expect(logChunks.join("")).toContain("[ALERT] audit.write_failed");
        expect(logChunks.join("")).not.toContain("Intento no auditado");
      } finally {
        await dropTestTriggers();
      }
    });

    it("keeps publishing fail-closed when audit insert fails", async () => {
      const item = await insertKnowledge("draft", "Pregunta borrador");
      await installAuditFailureTrigger({ action: "knowledge.updated", entityId: item.id });
      try {
        const response = await app.inject({
          method: "PATCH",
          url: `/api/knowledge/${item.id}`,
          headers: authHeaders(),
          payload: {
            status: "published",
            expectedUpdatedAt: item.updatedAt.toISOString(),
          },
        });

        expect(response.statusCode).toBe(500);
        expect((await currentItem(item.id))?.status).toBe("draft");
        expect(await auditRowsFor(item.id)).toHaveLength(0);
      } finally {
        await dropTestTriggers();
      }
    });

    it("keeps knowledge creation fail-closed when audit insert fails", async () => {
      await installAuditFailureTrigger({ action: "knowledge.created" });
      const question = "Pregunta creada sin auditoría";
      try {
        const response = await app.inject({
          method: "POST",
          url: "/api/knowledge",
          headers: authHeaders(),
          payload: {
            locale: "es",
            category: "General",
            question,
            answer: "Respuesta.",
          },
        });

        expect(response.statusCode).toBe(500);
        const rows = await db
          .select({ id: knowledgeItems.id })
          .from(knowledgeItems)
          .where(
            and(eq(knowledgeItems.tenantId, tenantId), eq(knowledgeItems.question, question)),
          );
        expect(rows).toHaveLength(0);
        expect(logChunks.join("")).toContain("[ALERT] audit.write_failed");
      } finally {
        await dropTestTriggers();
      }
    });

    it("keeps containment committed with an alert if the fallback event also fails", async () => {
      const item = await insertKnowledge("published", "Pregunta sin eventos");
      await installAuditFailureTrigger({ action: "knowledge.archived", entityId: item.id });
      await installEventFailureTrigger();
      try {
        const response = await app.inject({
          method: "DELETE",
          url: `/api/knowledge/${item.id}`,
          headers: authHeaders(),
        });

        expect(response.statusCode).toBe(200);
        expect((await currentItem(item.id))?.status).toBe("archived");
        expect(await auditRowsFor(item.id)).toHaveLength(0);
        expect(
          (await auditFailureEvents()).filter((payload) => payload.entityId === item.id),
        ).toHaveLength(0);
        const logs = logChunks.join("");
        expect(logs).toContain("[ALERT] audit.write_failed");
        expect(logs).toContain('"fallbackEventRecorded":false');
        expect(logs).toContain('"fallbackEventInserted":false');
        expect(logs).not.toContain("Pregunta sin eventos");
      } finally {
        await dropTestTriggers();
      }
    });

    it("writes canonical audit rows and no failure event on the happy path", async () => {
      const item = await insertKnowledge("published", "Pregunta normal");
      const response = await app.inject({
        method: "DELETE",
        url: `/api/knowledge/${item.id}`,
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(200);
      expect((await currentItem(item.id))?.status).toBe("archived");
      expect(await auditRowsFor(item.id)).toEqual([{ action: "knowledge.archived" }]);
      expect(
        (await auditFailureEvents()).filter((payload) => payload.entityId === item.id),
      ).toHaveLength(0);
      expect(logChunks.join("")).not.toContain("[ALERT] audit.write_failed");
    });
  },
);
