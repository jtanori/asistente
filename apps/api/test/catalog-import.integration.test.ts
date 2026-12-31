import { and, eq, inArray } from "drizzle-orm";
import {
  auditLogs,
  catalogItems,
  configVersions,
  createDb,
  runMigrations,
  tenants,
} from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signToken } from "../src/auth.ts";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { CATALOG_CSV_HEADERS } from "../src/services/catalog-csv.ts";
import { createTenantFixture } from "./factories.ts";

const SLUG_A = "itest-cat-import-a";
const SLUG_B = "itest-cat-import-b";
const SLUG_C = "itest-cat-import-c";

const HEADER = CATALOG_CSV_HEADERS.join(",");

function simpleRow(overrides: Record<number, string> = {}): string {
  return Array.from({ length: 11 }, (_, index) => overrides[index] ?? "").join(",");
}

function csv(...rows: string[]): string {
  return [HEADER, ...rows].join("\n");
}

describe.skipIf(!process.env.DATABASE_URL_TEST)("catalog CSV import API", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let tokenA = "";
  let tokenB = "";
  let tokenC = "";
  let tenantA = "";
  let tenantB = "";
  let tenantC = "";
  let tacosId = "";
  let otherTenantItemId = "";

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");
    db = createDb(url);
    await runMigrations(url);
    const env = loadEnv();

    const fixtureA = await createTenantFixture(db, {
      slug: SLUG_A,
      phoneNumberId: "CATIMP_PNID_A",
    });
    const fixtureB = await createTenantFixture(db, {
      slug: SLUG_B,
      phoneNumberId: "CATIMP_PNID_B",
    });
    const fixtureC = await createTenantFixture(db, {
      slug: SLUG_C,
      phoneNumberId: "CATIMP_PNID_C",
    });
    tenantA = fixtureA.tenantId;
    tenantB = fixtureB.tenantId;
    tenantC = fixtureC.tenantId;

    const inserted = await db
      .insert(catalogItems)
      .values([
        {
          tenantId: tenantA,
          name: "Tacos",
          category: "mains",
          description: "Original",
          priceCents: 12000,
          currency: "MXN",
          available: true,
        },
        {
          tenantId: tenantB,
          name: "Secreto",
          category: "mains",
          description: "Solo tenant B",
          priceCents: 9900,
          currency: "MXN",
          available: true,
        },
      ])
      .returning({ id: catalogItems.id, name: catalogItems.name });
    tacosId = inserted[0]!.id;
    otherTenantItemId = inserted[1]!.id;

    tokenA = await signToken(
      { sub: fixtureA.ownerUserId, tid: tenantA, role: "owner" },
      env.JWT_SECRET,
    );
    tokenB = await signToken(
      { sub: fixtureB.ownerUserId, tid: tenantB, role: "owner" },
      env.JWT_SECRET,
    );
    tokenC = await signToken(
      { sub: fixtureC.ownerUserId, tid: tenantC, role: "owner" },
      env.JWT_SECRET,
    );
    app = await buildApp({ env, db });
    await app.ready();
  }, 30_000);

  afterAll(async () => {
    if (app) await app.close();
    if (db) {
      await db.delete(tenants).where(inArray(tenants.slug, [SLUG_A, SLUG_B, SLUG_C]));
      const client = (
        db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
      ).$client;
      await client?.end({ timeout: 5 });
    }
  }, 30_000);

  async function post(
    path: string,
    token: string,
    body: Record<string, unknown>,
  ) {
    return app.inject({
      method: "POST",
      url: path,
      headers: { authorization: `Bearer ${token}` },
      payload: body,
    });
  }

  it("previews rows, duplicates and issues without writing", async () => {
    const response = await post("/api/catalog/import/preview", tokenA, {
      csv: csv(
        simpleRow({ 0: "Tacos", 1: "MAINS", 4: "MXN" }),
        simpleRow({ 0: "Nuevo", 1: "mains", 3: "-5", 4: "MXN" }),
      ),
    });
    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      ok: boolean;
      defaultCurrency: string;
      summary: { total: number; valid: number; invalid: number; duplicates: number };
      rows: Array<{
        line: number;
        issues: unknown[];
        duplicate?: { kind: string; itemId?: string };
      }>;
    };
    expect(body.defaultCurrency).toBe("MXN");
    expect(body.ok).toBe(false);
    expect(body.summary).toEqual({
      total: 2,
      valid: 1,
      invalid: 1,
      duplicates: 1,
    });
    expect(body.rows[0]?.duplicate).toEqual({
      kind: "existing",
      itemId: tacosId,
    });
    expect(body.rows[1]?.issues.length).toBeGreaterThan(0);

    const list = await app.inject({
      method: "GET",
      url: "/api/catalog",
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect((list.json() as { items: unknown[] }).items).toHaveLength(1);
    const auditRows = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.tenantId, tenantA));
    expect(auditRows).toHaveLength(0);
  });

  it("blocks invalid rows and malformed/size/policy/unauth input without writes", async () => {
    const invalidCommit = await post("/api/catalog/import/commit", tokenA, {
      csv: csv(
        simpleRow({ 0: "Valido", 1: "mains", 4: "MXN" }),
        simpleRow({ 0: "Invalido", 1: "mains", 3: "abc", 4: "MXN" }),
      ),
      duplicatePolicy: "skip",
      defaultCurrency: "MXN",
    });
    expect(invalidCommit.statusCode).toBe(422);
    expect((invalidCommit.json() as { error: string }).error).toBe("import_invalid");

    const malformed = await post("/api/catalog/import/preview", tokenA, {
      csv: `${HEADER}\n"Unclosed,mains`,
    });
    expect(malformed.statusCode).toBe(422);
    expect((malformed.json() as { error: string }).error).toBe("import_invalid");

    const tooLarge = await post("/api/catalog/import/preview", tokenA, {
      csv: `${HEADER}\n${"x".repeat(200_001)}`,
    });
    expect(tooLarge.statusCode).toBe(413);
    expect((tooLarge.json() as { error: string }).error).toBe("import_too_large");

    const badPolicy = await post("/api/catalog/import/commit", tokenA, {
      csv: csv(simpleRow({ 0: "Valido", 1: "mains", 4: "MXN" })),
      duplicatePolicy: "replace",
      defaultCurrency: "MXN",
    });
    expect(badPolicy.statusCode).toBe(422);

    const unauthenticated = await app.inject({
      method: "POST",
      url: "/api/catalog/import/preview",
      payload: { csv: csv(simpleRow({ 0: "X", 1: "mains", 4: "MXN" })) },
    });
    expect(unauthenticated.statusCode).toBe(401);

    const list = await app.inject({
      method: "GET",
      url: "/api/catalog",
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect((list.json() as { items: unknown[] }).items).toHaveLength(1);
  });

  it("commits skip, append and merge policies with per-item and summary audit", async () => {
    const csvRows = csv(
      simpleRow({
        0: "Tacos",
        1: "mains",
        2: "Actualizado",
        3: "200",
        4: "MXN",
        5: "true",
      }),
      simpleRow({
        0: "Nueva",
        1: "mains",
        2: "Nueva descripción",
        3: "50",
        4: "MXN",
        5: "true",
        7: "vegetariano",
        8: "lácteos",
        9: "false",
      }),
    );

    const skip = await post("/api/catalog/import/commit", tokenA, {
      csv: csvRows,
      duplicatePolicy: "skip",
      defaultCurrency: "MXN",
    });
    expect(skip.statusCode).toBe(200);
    expect((skip.json() as { summary: unknown }).summary).toEqual({
      created: 1,
      updated: 0,
      skipped: 1,
    });
    const tacosAfterSkip = await db
      .select()
      .from(catalogItems)
      .where(eq(catalogItems.id, tacosId));
    expect(tacosAfterSkip[0]?.description).toBe("Original");
    expect(tacosAfterSkip[0]?.priceCents).toBe(12000);

    const merge = await post("/api/catalog/import/commit", tokenA, {
      csv: csv(
        simpleRow({
          0: "Tacos",
          1: "MAINS",
          2: "Actualizado",
          3: "200",
          4: "MXN",
          5: "true",
        }),
        simpleRow({ 0: "Mismo archivo", 1: "mains", 4: "MXN" }),
        simpleRow({ 0: "mismo archivo ", 1: " MAINS ", 4: "MXN" }),
      ),
      duplicatePolicy: "merge",
      defaultCurrency: "MXN",
    });
    expect(merge.statusCode).toBe(200);
    expect((merge.json() as { summary: unknown }).summary).toEqual({
      created: 1,
      updated: 1,
      skipped: 1,
    });
    const tacosAfterMerge = await db
      .select()
      .from(catalogItems)
      .where(eq(catalogItems.id, tacosId));
    expect(tacosAfterMerge[0]).toMatchObject({
      description: "Actualizado",
      priceCents: 20000,
    });

    const append = await post("/api/catalog/import/commit", tokenA, {
      csv: csv(simpleRow({ 0: "Tacos", 1: "mains", 4: "MXN" })),
      duplicatePolicy: "append",
      defaultCurrency: "MXN",
    });
    expect(append.statusCode).toBe(200);
    expect((append.json() as { summary: unknown }).summary).toEqual({
      created: 1,
      updated: 0,
      skipped: 0,
    });

    const auditRows = await db
      .select({ action: auditLogs.action, details: auditLogs.details })
      .from(auditLogs)
      .where(eq(auditLogs.tenantId, tenantA));
    expect(
      auditRows.filter((row) => row.action === "catalog.import_committed"),
    ).toHaveLength(3);
    expect(
      auditRows.filter(
        (row) =>
          row.action === "catalog.item_created" &&
          (row.details as { source?: string }).source === "csv_import",
      ).length,
    ).toBeGreaterThanOrEqual(3);
    expect(
      auditRows.some(
        (row) =>
          row.action === "catalog.item_updated" &&
          (row.details as { source?: string }).source === "csv_import",
      ),
    ).toBe(true);
  });

  it("isolates import matching and writes across tenants", async () => {
    const preview = await post("/api/catalog/import/preview", tokenA, {
      csv: csv(simpleRow({ 0: "Secreto", 1: "mains", 3: "10", 4: "MXN" })),
    });
    expect(preview.statusCode).toBe(200);
    const previewBody = preview.json() as {
      rows: Array<{ duplicate?: unknown }>;
    };
    expect(previewBody.rows[0]?.duplicate).toBeUndefined();

    const commit = await post("/api/catalog/import/commit", tokenA, {
      csv: csv(simpleRow({ 0: "Secreto", 1: "mains", 3: "10", 4: "MXN" })),
      duplicatePolicy: "merge",
      defaultCurrency: "MXN",
    });
    expect(commit.statusCode).toBe(200);
    expect((commit.json() as { summary: unknown }).summary).toEqual({
      created: 1,
      updated: 0,
      skipped: 0,
    });

    const otherItem = await db
      .select()
      .from(catalogItems)
      .where(eq(catalogItems.id, otherTenantItemId));
    expect(otherItem[0]).toMatchObject({
      name: "Secreto",
      description: "Solo tenant B",
      priceCents: 9900,
    });
    const tenantBItems = await db
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(and(eq(catalogItems.tenantId, tenantB), eq(catalogItems.name, "Secreto")));
    expect(tenantBItems).toHaveLength(1);
  });

  it("rejects a commit when the reviewed default currency changed", async () => {
    const csvText = csv(
      simpleRow({ 0: "Moneda", 1: "mains", 3: "100" }),
    );
    const preview = await post("/api/catalog/import/preview", tokenB, {
      csv: csvText,
    });
    expect(preview.statusCode).toBe(200);
    expect((preview.json() as { defaultCurrency: string }).defaultCurrency).toBe(
      "MXN",
    );

    const configRows = await db
      .select({ id: configVersions.id, config: configVersions.config })
      .from(configVersions)
      .where(
        and(
          eq(configVersions.tenantId, tenantB),
          eq(configVersions.status, "published"),
        ),
      );
    const current = configRows[0]!;
    const currentConfig = current.config as {
      business?: Record<string, unknown>;
    };
    await db
      .update(configVersions)
      .set({
        config: {
          ...currentConfig,
          business: { ...(currentConfig.business ?? {}), currency: "USD" },
        },
      })
      .where(eq(configVersions.id, current.id));

    const stale = await post("/api/catalog/import/commit", tokenB, {
      csv: csvText,
      duplicatePolicy: "skip",
      defaultCurrency: "MXN",
    });
    expect(stale.statusCode).toBe(409);
    expect((stale.json() as { error: string }).error).toBe(
      "import_preview_stale",
    );
    const afterStale = await db
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(and(eq(catalogItems.tenantId, tenantB), eq(catalogItems.name, "Moneda")));
    expect(afterStale).toEqual([]);

    const freshPreview = await post("/api/catalog/import/preview", tokenB, {
      csv: csvText,
    });
    expect((freshPreview.json() as { defaultCurrency: string }).defaultCurrency).toBe(
      "USD",
    );
    const committed = await post("/api/catalog/import/commit", tokenB, {
      csv: csvText,
      duplicatePolicy: "skip",
      defaultCurrency: "USD",
    });
    expect(committed.statusCode).toBe(200);
    const rows = await db
      .select({ currency: catalogItems.currency })
      .from(catalogItems)
      .where(and(eq(catalogItems.tenantId, tenantB), eq(catalogItems.name, "Moneda")));
    expect(rows).toEqual([{ currency: "USD" }]);
  });

  it("serializes concurrent commits per tenant to avoid duplicate creates", async () => {
    const body = {
      csv: csv(simpleRow({ 0: "Concurrente", 1: "mains", 4: "MXN" })),
      duplicatePolicy: "skip",
      defaultCurrency: "MXN",
    };
    const [first, second] = await Promise.all([
      post("/api/catalog/import/commit", tokenA, body),
      post("/api/catalog/import/commit", tokenA, body),
    ]);
    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);
    const summaries = [
      (first.json() as { summary: { created: number; skipped: number } }).summary,
      (second.json() as { summary: { created: number; skipped: number } }).summary,
    ].sort((left, right) => right.created - left.created);
    expect(summaries[0]).toMatchObject({ created: 1, skipped: 0 });
    expect(summaries[1]).toMatchObject({ created: 0, skipped: 1 });

    const rows = await db
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(
        and(
          eq(catalogItems.tenantId, tenantA),
          eq(catalogItems.name, "Concurrente"),
        ),
      );
    expect(rows).toHaveLength(1);
  });

  it("rate limits preview/commit per tenant user", async () => {
    const row = simpleRow({ 0: "Rate limit", 1: "mains", 4: "MXN" });
    const body = { csv: csv(row) };
    for (let index = 0; index < 20; index += 1) {
      const response = await post("/api/catalog/import/preview", tokenC, body);
      expect(response.statusCode).toBe(200);
    }
    const limited = await post("/api/catalog/import/preview", tokenC, body);
    expect(limited.statusCode).toBe(429);
    expect(limited.headers["retry-after"]).toBeDefined();
    expect((limited.json() as { error: string }).error).toBe("too_many_requests");
    // Other tenant tokens still have budget.
    const other = await post("/api/catalog/import/preview", tokenB, body);
    expect(other.statusCode).toBe(200);
  });

  it("returns zero-write 422 when CSV has no data rows", async () => {
    const response = await post("/api/catalog/import/commit", tokenA, {
      csv: HEADER,
      duplicatePolicy: "skip",
      defaultCurrency: "MXN",
    });
    expect(response.statusCode).toBe(422);
  });
});
