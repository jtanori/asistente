import { and, eq } from "drizzle-orm";
import { configVersions, createDb, runMigrations, tenants } from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { validatePublishConfig } from "@ab/config";
import { signToken } from "../src/auth.ts";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { publishedConfigFixture } from "./factories.ts";

/**
 * T-11: exactly one published config per tenant, even when two publishes race.
 * The publish route takes a FOR UPDATE lock on the tenant row, so the second
 * request waits, then replaces the first — last write wins, no 500.
 */
describe.skipIf(!process.env.DATABASE_URL_TEST)("config publish concurrency (T-11)", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let token = "";
  const slug = "itest-publish";

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");

    db = createDb(url);
    await runMigrations(url);
    const env = loadEnv();

    const { createTenantFixture } = await import("./factories.ts");
    const fixture = await createTenantFixture(db, { slug, phoneNumberId: "PUBLISH_PNID" });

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
      await db.delete(tenants).where(eq(tenants.slug, slug));
      const client = (
        db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
      ).$client;
      await client?.end({ timeout: 5 });
    }
  });

  it("keeps exactly one published row when two publishes run in parallel", async () => {
    const base = publishedConfigFixture();
    const configA = { ...base, assistant: { ...base.assistant, maxReplyLength: 700 } };
    const configB = { ...base, retentionDays: 30 };

    const publish = (config: unknown) =>
      app.inject({
        method: "POST",
        url: "/api/settings/publish",
        headers: { authorization: `Bearer ${token}` },
        payload: { config },
      });

    const [first, second] = await Promise.all([publish(configA), publish(configB)]);

    // no 500s: the loser of the race loses cleanly
    expect(first.statusCode, first.body).toBe(200);
    expect(second.statusCode, second.body).toBe(200);

    const fixture = await db
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.slug, slug))
      .limit(1);
    const tenantId = fixture[0]?.id;
    expect(tenantId).toBeDefined();

    const published = await db
      .select({ version: configVersions.version, config: configVersions.config })
      .from(configVersions)
      .where(
        and(eq(configVersions.tenantId, tenantId as string), eq(configVersions.status, "published")),
      );

    expect(published).toHaveLength(1);

    // Last write wins: the surviving row is whichever publish committed second.
    // Compared against the *validated* forms — the API stores what
    // validatePublishConfig returns (defaults applied), not the raw input.
    const storedA = validatePublishConfig(configA);
    const storedB = validatePublishConfig(configB);
    expect(storedA.ok).toBe(true);
    expect(storedB.ok).toBe(true);
    // jsonb does not preserve key order, so compare structurally.
    const expected = [storedA, storedB]
      .filter((result) => result.ok)
      .map((result) => result.config);
    expect(expected).toContainEqual(published[0]?.config);
    expect(published[0]?.version).toBeGreaterThanOrEqual(2);
  });
});
