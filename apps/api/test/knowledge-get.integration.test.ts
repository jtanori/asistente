import { and, eq } from "drizzle-orm";
import { createDb, knowledgeItems, runMigrations, tenants } from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { signToken } from "../src/auth.ts";
import { createTenantFixture } from "./factories.ts";

const SLUG_A = "itest-knowledge-get-a";
const SLUG_B = "itest-knowledge-get-b";
const CHANNEL_A = "KG_GET_A_PNID";
const CHANNEL_B = "KG_GET_B_PNID";
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

describe.skipIf(!process.env.DATABASE_URL_TEST)("GET /api/knowledge/:id", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let tenantAId = "";
  let tokenA = "";
  let tokenB = "";
  let publishedA: { id: string; pairId: string; updatedAt: Date } | undefined;
  let archivedA: { id: string; updatedAt: Date } | undefined;
  let itemBId = "";

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");
    db = createDb(url);
    await runMigrations(url);

    const fixtureA = await createTenantFixture(db, {
      slug: SLUG_A,
      phoneNumberId: CHANNEL_A,
    });
    const fixtureB = await createTenantFixture(db, {
      slug: SLUG_B,
      phoneNumberId: CHANNEL_B,
    });
    tenantAId = fixtureA.tenantId;

    const inserted = await db
      .insert(knowledgeItems)
      .values([
        {
          tenantId: tenantAId,
          locale: "es",
          category: "A-General",
          question: "¿Pregunta publicada?",
          answer: "Respuesta publicada.",
          status: "published",
        },
        {
          tenantId: tenantAId,
          locale: "en",
          category: "A-General",
          question: "Archived question?",
          answer: "Archived answer.",
          status: "archived",
        },
        {
          tenantId: fixtureB.tenantId,
          locale: "es",
          category: "B-Secret",
          question: "Pregunta de otro tenant",
          answer: "Respuesta de otro tenant",
          status: "published",
        },
      ])
      .returning({
        id: knowledgeItems.id,
        pairId: knowledgeItems.pairId,
        status: knowledgeItems.status,
        tenantId: knowledgeItems.tenantId,
        updatedAt: knowledgeItems.updatedAt,
      });
    publishedA = inserted.find(
      (row) => row.tenantId === tenantAId && row.status === "published",
    );
    archivedA = inserted.find(
      (row) => row.tenantId === tenantAId && row.status === "archived",
    );
    const other = inserted.find((row) => row.tenantId === fixtureB.tenantId);
    if (!publishedA || !archivedA || !other) throw new Error("knowledge fixture insert failed");
    itemBId = other.id;

    const env = loadEnv();
    tokenA = await signToken(
      { sub: fixtureA.ownerUserId, tid: fixtureA.tenantId, role: "owner" },
      env.JWT_SECRET,
    );
    tokenB = await signToken(
      { sub: fixtureB.ownerUserId, tid: fixtureB.tenantId, role: "owner" },
      env.JWT_SECRET,
    );
    app = await buildApp({ env, db });
    await app.ready();
  }, 30_000);

  afterAll(async () => {
    if (app) await app.close();
    if (db) {
      await db.delete(tenants).where(eq(tenants.slug, SLUG_A));
      await db.delete(tenants).where(eq(tenants.slug, SLUG_B));
      const client = (
        db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
      ).$client;
      await client?.end({ timeout: 5 });
    }
  }, 30_000);

  async function getById(id: string, token = tokenA) {
    return app.inject({
      method: "GET",
      url: `/api/knowledge/${id}`,
      headers: { authorization: `Bearer ${token}` },
    });
  }

  it("returns a tenant-owned item with the list serialization", async () => {
    if (!publishedA) throw new Error("missing published fixture");
    const response = await getById(publishedA.id);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      item: {
        id: publishedA.id,
        pairId: publishedA.pairId,
        locale: "es",
        category: "A-General",
        question: "¿Pregunta publicada?",
        answer: "Respuesta publicada.",
        status: "published",
        updatedAt: publishedA.updatedAt.toISOString(),
      },
    });

    if (!archivedA) throw new Error("missing archived fixture");
    const archivedResponse = await getById(archivedA.id);
    expect(archivedResponse.statusCode).toBe(200);
    expect(archivedResponse.json().item).toMatchObject({
      id: archivedA.id,
      status: "archived",
    });
  });

  it("returns 404 for invalid, unknown and other-tenant ids", async () => {
    const invalid = await getById("not-a-uuid");
    expect(invalid.statusCode).toBe(404);
    expect(invalid.json()).toEqual({ error: "not_found" });

    const unknown = await getById(UNKNOWN_ID);
    expect(unknown.statusCode).toBe(404);

    const otherTenant = await getById(itemBId, tokenA);
    expect(otherTenant.statusCode).toBe(404);
    expect(otherTenant.body).not.toContain("otro tenant");

    const own = await getById(itemBId, tokenB);
    expect(own.statusCode).toBe(200);
    expect(own.json().item.id).toBe(itemBId);
  });

  it("creates and links a tenant-scoped ES/EN pair and rejects cross-tenant pair ids", async () => {
    const es = await app.inject({
      method: "POST",
      url: "/api/knowledge",
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        locale: "es",
        category: "Pareja",
        question: "¿Pregunta en español?",
        answer: "Respuesta en español.",
        status: "draft",
      },
    });
    expect(es.statusCode).toBe(201);
    const created = es.json() as { id: string; pairId: string };
    expect(created.pairId).toBeTruthy();

    const en = await app.inject({
      method: "POST",
      url: "/api/knowledge",
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        locale: "en",
        pairId: created.pairId,
        category: "Pareja",
        question: "English question?",
        answer: "English answer.",
        status: "draft",
      },
    });
    expect(en.statusCode).toBe(201);
    expect(en.json().pairId).toBe(created.pairId);

    const duplicate = await app.inject({
      method: "POST",
      url: "/api/knowledge",
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        locale: "es",
        pairId: created.pairId,
        category: "Pareja",
        question: "Duplicada",
        answer: "Duplicada",
      },
    });
    expect(duplicate.statusCode).toBe(409);

    const foreign = await app.inject({
      method: "POST",
      url: "/api/knowledge",
      headers: { authorization: `Bearer ${tokenB}` },
      payload: {
        locale: "en",
        pairId: created.pairId,
        category: "Pareja",
        question: "No permitida",
        answer: "No permitida",
      },
    });
    expect(foreign.statusCode).toBe(422);

    const list = await app.inject({
      method: "GET",
      url: "/api/knowledge",
      headers: { authorization: `Bearer ${tokenA}` },
    });
    const items = list.json().items as Array<{ pairId: string; locale: string }>;
    expect(items.filter((item) => item.pairId === created.pairId)).toHaveLength(2);
  });

  it("resolves an active item that falls outside the 500-row list limit", async () => {
    const bulk = Array.from({ length: 501 }, (_, index) => ({
      tenantId: tenantAId,
      locale: "es",
      category: "Z-Bulk",
      question: `Z-${String(index + 1).padStart(4, "0")}`,
      answer: "Respuesta masiva.",
      status: "published" as const,
    }));
    const rows = await db.insert(knowledgeItems).values(bulk).returning({
      id: knowledgeItems.id,
      question: knowledgeItems.question,
    });
    const target = rows.find((row) => row.question === "Z-0501");
    if (!target) throw new Error("bulk fixture insert failed");

    const listResponse = await app.inject({
      method: "GET",
      url: "/api/knowledge",
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(listResponse.statusCode).toBe(200);
    const listed = listResponse.json().items as Array<{ id: string }>;
    expect(listed).toHaveLength(500);
    expect(listed.some((item) => item.id === target.id)).toBe(false);

    const detailResponse = await getById(target.id);
    expect(detailResponse.statusCode).toBe(200);
    expect(detailResponse.json().item).toMatchObject({
      id: target.id,
      question: "Z-0501",
    });

    await db.delete(knowledgeItems).where(eq(knowledgeItems.id, target.id));
    expect(
      (
        await db
          .select({ id: knowledgeItems.id })
          .from(knowledgeItems)
          .where(and(eq(knowledgeItems.tenantId, tenantAId), eq(knowledgeItems.id, target.id)))
      ).length,
    ).toBe(0);
  }, 30_000);
});
