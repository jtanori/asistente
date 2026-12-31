import { and, eq, inArray } from "drizzle-orm";
import {
  auditLogs,
  catalogItems,
  createDb,
  runMigrations,
  tenants,
} from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signToken } from "../src/auth.ts";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { createTenantFixture } from "./factories.ts";

const SLUG_A = "itest-catalog-bulk-a";
const SLUG_B = "itest-catalog-bulk-b";

describe.skipIf(!process.env.DATABASE_URL_TEST)("catalog bulk availability API", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let tokenA = "";
  let tokenB = "";
  let tenantA = "";
  let tenantB = "";
  let itemA1 = "";
  let itemA2 = "";
  let itemB1 = "";

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");
    db = createDb(url);
    await runMigrations(url);
    const env = loadEnv();
    const fixtureA = await createTenantFixture(db, {
      slug: SLUG_A,
      phoneNumberId: "CATBULK_PNID_A",
    });
    const fixtureB = await createTenantFixture(db, {
      slug: SLUG_B,
      phoneNumberId: "CATBULK_PNID_B",
    });
    tenantA = fixtureA.tenantId;
    tenantB = fixtureB.tenantId;

    const rows = await db
      .insert(catalogItems)
      .values([
        {
          tenantId: tenantA,
          name: "Tacos",
          category: "mains",
          priceCents: 12500,
          currency: "MXN",
          available: true,
        },
        {
          tenantId: tenantA,
          name: "Agua",
          category: "drinks",
          priceCents: 4500,
          currency: "MXN",
          available: true,
        },
        {
          tenantId: tenantB,
          name: "Other tenant dish",
          category: "mains",
          priceCents: 9900,
          currency: "MXN",
          available: true,
        },
      ])
      .returning({ id: catalogItems.id, name: catalogItems.name });
    itemA1 = rows[0]!.id;
    itemA2 = rows[1]!.id;
    itemB1 = rows[2]!.id;

    tokenA = await signToken(
      { sub: fixtureA.ownerUserId, tid: tenantA, role: "owner" },
      env.JWT_SECRET,
    );
    tokenB = await signToken(
      { sub: fixtureB.ownerUserId, tid: tenantB, role: "owner" },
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

  async function patchBulk(body: unknown, token = tokenA) {
    return app.inject({
      method: "PATCH",
      url: "/api/catalog/bulk-availability",
      headers: { authorization: `Bearer ${token}` },
      payload: body as Record<string, unknown>,
    });
  }

  async function setOwnedAvailability(available: boolean) {
    await db
      .update(catalogItems)
      .set({ available })
      .where(inArray(catalogItems.id, [itemA1, itemA2, itemB1]));
  }

  it("updates owned items and writes per-item audit entries", async () => {
    await setOwnedAvailability(true);
    const response = await patchBulk({
      ids: [itemA1, itemA2],
      available: false,
    });
    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      ok: boolean;
      updatedIds: string[];
      items: Array<{ id: string; available: boolean }>;
    };
    expect(body.ok).toBe(true);
    expect(body.updatedIds.sort()).toEqual([itemA1, itemA2].sort());
    expect(body.items.every((item) => !item.available)).toBe(true);

    const listA = await app.inject({
      method: "GET",
      url: "/api/catalog",
      headers: { authorization: `Bearer ${tokenA}` },
    });
    const itemsA = (listA.json() as { items: Array<{ id: string; available: boolean }> }).items;
    expect(itemsA).toHaveLength(2);
    expect(itemsA.every((item) => !item.available)).toBe(true);

    const listB = await app.inject({
      method: "GET",
      url: "/api/catalog",
      headers: { authorization: `Bearer ${tokenB}` },
    });
    const itemsB = (listB.json() as { items: Array<{ id: string; available: boolean }> }).items;
    expect(itemsB).toHaveLength(1);
    expect(itemsB[0]?.available).toBe(true);

    const audits = await db
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.tenantId, tenantA),
          eq(auditLogs.action, "catalog.item_availability_updated"),
        ),
      );
    expect(audits).toHaveLength(2);
    expect(audits.map((row) => row.entityId).sort()).toEqual([itemA1, itemA2].sort());
    for (const row of audits) {
      expect(row.entityType).toBe("catalog_item");
      expect(row.details).toEqual({ available: false, source: "bulk" });
    }
  });

  it("rolls back atomically when any id belongs to another tenant without leaking it", async () => {
    await setOwnedAvailability(true);
    const before = await db
      .select({ count: auditLogs.id })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.tenantId, tenantA),
          eq(auditLogs.action, "catalog.item_availability_updated"),
        ),
      );
    const response = await patchBulk({
      ids: [itemA1, itemB1],
      available: false,
    });
    expect(response.statusCode).toBe(404);
    expect(JSON.stringify(response.json())).not.toContain(itemB1);

    const rows = await db
      .select({ id: catalogItems.id, available: catalogItems.available })
      .from(catalogItems)
      .where(inArray(catalogItems.id, [itemA1, itemA2, itemB1]));
    expect(rows.every((row) => row.available)).toBe(true);

    const after = await db
      .select({ count: auditLogs.id })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.tenantId, tenantA),
          eq(auditLogs.action, "catalog.item_availability_updated"),
        ),
      );
    expect(after.length).toBe(before.length);
  });

  it("validates limits/uuid uniqueness and requires authentication", async () => {
    const invalidBodies: unknown[] = [
      { ids: [], available: true },
      { ids: [itemA1, itemA1], available: true },
      { ids: ["not-a-uuid"], available: true },
      { ids: [itemA1] },
      { ids: [itemA1], available: "yes" },
      {
        ids: Array.from(
          { length: 101 },
          (_, index) => `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
        ),
        available: true,
      },
    ];
    for (const body of invalidBodies) {
      const response = await patchBulk(body);
      expect(response.statusCode).toBe(422);
    }
    const unauthenticated = await app.inject({
      method: "PATCH",
      url: "/api/catalog/bulk-availability",
      payload: { ids: [itemA1], available: false },
    });
    expect(unauthenticated.statusCode).toBe(401);
  });
});
