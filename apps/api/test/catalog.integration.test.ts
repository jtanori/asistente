import { and, eq, inArray } from "drizzle-orm";
import { auditLogs, createDb, runMigrations, tenants } from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signToken } from "../src/auth.ts";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { createTenantFixture } from "./factories.ts";

const SLUG_A = "itest-catalog-a";
const SLUG_B = "itest-catalog-b";

describe.skipIf(!process.env.DATABASE_URL_TEST)("catalog API", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let tokenA = "";
  let tokenB = "";
  let tenantA = "";
  let itemId = "";

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");
    db = createDb(url);
    await runMigrations(url);
    const env = loadEnv();
    const fixtureA = await createTenantFixture(db, { slug: SLUG_A, phoneNumberId: "CATALOG_PNID_A" });
    const fixtureB = await createTenantFixture(db, { slug: SLUG_B, phoneNumberId: "CATALOG_PNID_B" });
    tenantA = fixtureA.tenantId;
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
      await db.delete(tenants).where(inArray(tenants.slug, [SLUG_A, SLUG_B]));
      const client = (
        db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
      ).$client;
      await client?.end({ timeout: 5 });
    }
  }, 30_000);

  async function request(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    url: string,
    token: string,
    payload?: object,
  ) {
    return app.inject({
      method,
      url,
      headers: { authorization: `Bearer ${token}` },
      ...(payload ? { payload } : {}),
    });
  }

  it("creates, lists, updates and deletes catalog items with audit trail", async () => {
    const created = await request("POST", "/api/catalog", tokenA, {
      name: "Tacos al pastor",
      description: "Con piña",
      category: "mains",
      price: 125.5,
      currency: "USD",
      available: true,
      servicePeriod: "dinner",
      dietaryTags: ["vegetarian", "vegetarian", "vegan"],
      allergens: [],
      allergensReviewed: true,
      seasonalUntil: "2026-12-31",
    });
    expect(created.statusCode).toBe(201);
    const createdBody = created.json() as { item: Record<string, unknown> };
    itemId = String(createdBody.item.id);
    expect(createdBody.item).toMatchObject({
      name: "Tacos al pastor",
      description: "Con piña",
      category: "mains",
      price: 125.5,
      currency: "USD",
      available: true,
      servicePeriod: "dinner",
      dietaryTags: ["vegetarian", "vegan"],
      allergens: [],
      allergensReviewed: true,
      seasonalUntil: "2026-12-31",
    });

    const list = await request("GET", "/api/catalog", tokenA);
    expect(list.statusCode).toBe(200);
    expect((list.json() as { items: Array<{ id: string }> }).items.map((item) => item.id)).toEqual([
      itemId,
    ]);

    const fetched = await request("GET", `/api/catalog/${itemId}`, tokenA);
    expect(fetched.statusCode).toBe(200);

    const patched = await request("PATCH", `/api/catalog/${itemId}`, tokenA, {
      price: null,
      available: false,
      allergens: ["peanuts"],
      seasonalUntil: null,
    });
    expect(patched.statusCode).toBe(200);
    expect((patched.json() as { item: Record<string, unknown> }).item).toMatchObject({
      price: null,
      available: false,
      allergens: ["peanuts"],
      seasonalUntil: null,
    });

    const deleted = await request("DELETE", `/api/catalog/${itemId}`, tokenA);
    expect(deleted.statusCode).toBe(200);
    expect((await request("GET", `/api/catalog/${itemId}`, tokenA)).statusCode).toBe(404);

    const auditRows = await db
      .select({ action: auditLogs.action, entityId: auditLogs.entityId })
      .from(auditLogs)
      .where(and(eq(auditLogs.tenantId, tenantA), eq(auditLogs.entityType, "catalog_item")));
    expect(auditRows.map((row) => row.action)).toEqual(
      expect.arrayContaining([
        "catalog.item_created",
        "catalog.item_updated",
        "catalog.item_deleted",
      ]),
    );
    expect(auditRows.every((row) => row.entityId === itemId)).toBe(true);
  });

  it("rejects invalid catalog payloads and empty patches", async () => {
    const bad = await request("POST", "/api/catalog", tokenA, {
      name: "",
      category: "",
      price: -1,
      currency: "usd",
      seasonalUntil: "2026-02-31",
    });
    expect(bad.statusCode).toBe(422);
    expect((bad.json() as { error: string }).error).toBe("validation_failed");

    const emptyPatch = await request("PATCH", `/api/catalog/${itemId}`, tokenA, {});
    expect(emptyPatch.statusCode).toBe(422);

    const notFound = await request("GET", "/api/catalog/not-a-uuid", tokenA);
    expect(notFound.statusCode).toBe(404);
  });

  it("isolates catalog items per tenant", async () => {
    const created = await request("POST", "/api/catalog", tokenA, {
      name: "Private dish",
      category: "general",
    });
    const id = (created.json() as { item: { id: string } }).item.id;

    const listB = await request("GET", "/api/catalog", tokenB);
    expect(listB.statusCode).toBe(200);
    expect((listB.json() as { items: unknown[] }).items).toHaveLength(0);

    expect((await request("GET", `/api/catalog/${id}`, tokenB)).statusCode).toBe(404);
    expect(
      (await request("PATCH", `/api/catalog/${id}`, tokenB, { name: "stolen" })).statusCode,
    ).toBe(404);
    expect((await request("DELETE", `/api/catalog/${id}`, tokenB)).statusCode).toBe(404);

    // Let the earlier test's delete + this test leave no cross-tenant side effects.
    await request("DELETE", `/api/catalog/${id}`, tokenA);

    const unauthenticated = await app.inject({ method: "GET", url: "/api/catalog" });
    expect(unauthenticated.statusCode).toBe(401);
  });
});
