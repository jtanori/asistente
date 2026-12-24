import { and, eq } from "drizzle-orm";
import { createDb, knowledgeItems, runMigrations, tenants } from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { signToken } from "../src/auth.ts";
import { createTenantFixture } from "./factories.ts";

const SLUG = "itest-knowledge-publish";
const CHANNEL = "KN_PUBLISH_PNID";

describe.skipIf(!process.env.DATABASE_URL_TEST)(
  "PATCH /api/knowledge/:id publish preconditions",
  () => {
    let db: Db;
    let app: Awaited<ReturnType<typeof buildApp>>;
    let token = "";
    let tenantId = "";
    let ownerUserId = "";
    const ids = {
      draft: "",
      archived: "",
      published: "",
    };

    beforeAll(async () => {
      const url = process.env.DATABASE_URL_TEST;
      if (!url) throw new Error("DATABASE_URL_TEST is not set");
      db = createDb(url);
      await runMigrations(url);

      const fixture = await createTenantFixture(db, { slug: SLUG, phoneNumberId: CHANNEL });
      tenantId = fixture.tenantId;
      ownerUserId = fixture.ownerUserId;
      const [draft, archived, published] = await db
        .insert(knowledgeItems)
        .values([
          {
            tenantId,
            locale: "es",
            category: "General",
            question: "¿Pregunta borrador?",
            answer: "Respuesta borrador.",
            status: "draft",
          },
          {
            tenantId,
            locale: "es",
            category: "General",
            question: "¿Pregunta archivada?",
            answer: "Respuesta archivada.",
            status: "archived",
          },
          {
            tenantId,
            locale: "es",
            category: "General",
            question: "¿Pregunta publicada?",
            answer: "Respuesta publicada.",
            status: "published",
          },
        ])
        .returning({ id: knowledgeItems.id, status: knowledgeItems.status });
      if (!draft || !archived || !published) throw new Error("knowledge fixture insert failed");
      ids.draft = draft.id;
      ids.archived = archived.id;
      ids.published = published.id;

      const env = loadEnv();
      token = await signToken(
        { sub: fixture.ownerUserId, tid: fixture.tenantId, role: "owner" },
        env.JWT_SECRET,
      );
      app = await buildApp({ env, db });
      await app.ready();
    });

    afterAll(async () => {
      if (app) await app.close();
      if (db) {
        await db.delete(tenants).where(eq(tenants.slug, SLUG));
        const client = (
          db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
        ).$client;
        await client?.end({ timeout: 5 });
      }
    });

    async function patchKnowledge(body: Record<string, unknown>) {
      return app.inject({
        method: "PATCH",
        url: `/api/knowledge/${ids.draft}`,
        headers: { authorization: `Bearer ${token}` },
        payload: body,
      });
    }

    async function currentRow(id: string) {
      const rows = await db
        .select({ status: knowledgeItems.status, updatedAt: knowledgeItems.updatedAt })
        .from(knowledgeItems)
        .where(and(eq(knowledgeItems.id, id), eq(knowledgeItems.tenantId, tenantId)));
      return rows[0];
    }

    it("requires expectedUpdatedAt when publishing a draft", async () => {
      const response = await patchKnowledge({ status: "published" });
      expect(response.statusCode).toBe(422);
      const body = response.json() as { issues?: Array<{ path: string }> };
      expect(body.issues?.some((issue) => issue.path === "expectedUpdatedAt")).toBe(true);
    });

    it("rejects publishing an archived item instead of reviving it", async () => {
      const archived = await currentRow(ids.archived);
      if (!archived) throw new Error("archived fixture missing");
      const response = await app.inject({
        method: "PATCH",
        url: `/api/knowledge/${ids.archived}`,
        headers: { authorization: `Bearer ${token}` },
        payload: {
          status: "published",
          expectedUpdatedAt: archived.updatedAt.toISOString(),
        },
      });
      expect(response.statusCode).toBe(409);
      expect((await currentRow(ids.archived))?.status).toBe("archived");
    });

    it("rejects a stale draft revision and keeps it unpublished", async () => {
      const draft = await currentRow(ids.draft);
      if (!draft) throw new Error("draft fixture missing");
      const stale = new Date(draft.updatedAt.getTime() - 60_000).toISOString();
      const response = await patchKnowledge({
        status: "published",
        expectedUpdatedAt: stale,
      });
      expect(response.statusCode).toBe(409);
      expect((await currentRow(ids.draft))?.status).toBe("draft");
    });

    it("allows an explicit published-status edit on an already published item", async () => {
      const already = await currentRow(ids.published);
      if (!already) throw new Error("published fixture missing");
      const response = await app.inject({
        method: "PATCH",
        url: `/api/knowledge/${ids.published}`,
        headers: { authorization: `Bearer ${token}` },
        payload: {
          status: "published",
          expectedUpdatedAt: already.updatedAt.toISOString(),
        },
      });
      expect(response.statusCode).toBe(200);
      expect((await currentRow(ids.published))?.status).toBe("published");
    });

    it("rejects a stale content edit on a published item", async () => {
      const already = await currentRow(ids.published);
      if (!already) throw new Error("published fixture missing");
      const stale = new Date(already.updatedAt.getTime() - 60_000).toISOString();
      const response = await app.inject({
        method: "PATCH",
        url: `/api/knowledge/${ids.published}`,
        headers: { authorization: `Bearer ${token}` },
        payload: { question: "Intento obsoleto", expectedUpdatedAt: stale },
      });
      expect(response.statusCode).toBe(409);
      const rows = await db
        .select({ question: knowledgeItems.question })
        .from(knowledgeItems)
        .where(eq(knowledgeItems.id, ids.published));
      expect(rows[0]?.question).toBe("¿Pregunta publicada?");
    });

    it("rejects stale dashboard session headers without writing", async () => {
      const draft = await currentRow(ids.draft);
      if (!draft) throw new Error("draft fixture missing");
      const response = await app.inject({
        method: "PATCH",
        url: `/api/knowledge/${ids.draft}`,
        headers: {
          authorization: `Bearer ${token}`,
          "x-ab-expected-tenant": "another-tenant",
          "x-ab-expected-user": ownerUserId,
        },
        payload: {
          question: "No debe guardarse bajo otro tenant",
          expectedUpdatedAt: draft.updatedAt.toISOString(),
        },
      });
      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ error: "session_changed" });
      const rows = await db
        .select({ question: knowledgeItems.question })
        .from(knowledgeItems)
        .where(eq(knowledgeItems.id, ids.draft));
      expect(rows[0]?.question).toBe("¿Pregunta borrador?");
    });

    it("allows writes when dashboard session headers match", async () => {
      const already = await currentRow(ids.published);
      if (!already) throw new Error("published fixture missing");
      const response = await app.inject({
        method: "PATCH",
        url: `/api/knowledge/${ids.published}`,
        headers: {
          authorization: `Bearer ${token}`,
          "x-ab-expected-tenant": tenantId,
          "x-ab-expected-user": ownerUserId,
        },
        payload: {
          status: "published",
          expectedUpdatedAt: already.updatedAt.toISOString(),
        },
      });
      expect(response.statusCode).toBe(200);
      expect((await currentRow(ids.published))?.status).toBe("published");
    });

    it("publishes a draft when the current revision matches", async () => {
      const draft = await currentRow(ids.draft);
      if (!draft) throw new Error("draft fixture missing");
      const response = await patchKnowledge({
        status: "published",
        expectedUpdatedAt: draft.updatedAt.toISOString(),
      });
      expect(response.statusCode).toBe(200);
      expect((await currentRow(ids.draft))?.status).toBe("published");
    });
  },
);
