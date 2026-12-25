import { and, eq } from "drizzle-orm";
import {
  configVersions,
  createDb,
  runMigrations,
  tenants,
} from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { signToken } from "../src/auth.ts";
import { createTenantFixture, publishedConfigFixture } from "./factories.ts";

const SLUG = "itest-tenant-timezone";
const CHANNEL = "TZ_PNID";

function configWithTimeZone(timeZone: string) {
  const config = publishedConfigFixture();
  return {
    ...config,
    business: { ...config.business, timezone: timeZone },
  };
}

describe.skipIf(!process.env.DATABASE_URL_TEST)("GET /api/me tenant timezone", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let token = "";
  let tenantId = "";

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");
    db = createDb(url);
    await runMigrations(url);

    const fixture = await createTenantFixture(db, { slug: SLUG, phoneNumberId: CHANNEL });
    tenantId = fixture.tenantId;
    const env = loadEnv();
    token = await signToken(
      { sub: fixture.ownerUserId, tid: tenantId, role: "owner" },
      env.JWT_SECRET,
    );
    app = await buildApp({ env, db });
    await app.ready();
  }, 30_000);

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

  async function setPublishedConfig(config: Record<string, unknown>, version = 1) {
    await db.delete(configVersions).where(eq(configVersions.tenantId, tenantId));
    await db.insert(configVersions).values({
      tenantId,
      version,
      status: "published",
      config,
      publishedAt: new Date(),
    });
  }

  async function getMe() {
    const response = await app.inject({
      method: "GET",
      url: "/api/me",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.statusCode).toBe(200);
    return response.json() as {
      user: { tenantId: string; tenantTimezone?: string } | null;
    };
  }

  it("uses published config timezone and ignores draft config", async () => {
    await setPublishedConfig(configWithTimeZone("America/Mexico_City"));
    await db.insert(configVersions).values({
      tenantId,
      version: 2,
      status: "draft",
      config: configWithTimeZone("Europe/Madrid"),
    });

    const body = await getMe();
    expect(body.user?.tenantTimezone).toBe("America/Mexico_City");
  });

  it("reflects changes to the published config timezone", async () => {
    await db
      .update(configVersions)
      .set({ config: configWithTimeZone("UTC") })
      .where(
        and(
          eq(configVersions.tenantId, tenantId),
          eq(configVersions.status, "published"),
        ),
      );

    const body = await getMe();
    expect(body.user?.tenantTimezone).toBe("UTC");
  });

  it("falls back to tenant default when published config is absent", async () => {
    await db.delete(configVersions).where(eq(configVersions.tenantId, tenantId));
    await db
      .update(tenants)
      .set({ defaultTimezone: "America/Tijuana" })
      .where(eq(tenants.id, tenantId));

    const body = await getMe();
    expect(body.user?.tenantTimezone).toBe("America/Tijuana");
  });

  it("falls back to tenant default when published timezone is invalid", async () => {
    await db
      .update(tenants)
      .set({ defaultTimezone: "America/Tijuana" })
      .where(eq(tenants.id, tenantId));
    await setPublishedConfig(configWithTimeZone("Zona/Invalida"));

    const body = await getMe();
    expect(body.user?.tenantTimezone).toBe("America/Tijuana");
  });

  it("falls back to America/Hermosillo when all stored zones are invalid", async () => {
    await db
      .update(tenants)
      .set({ defaultTimezone: "Tambien/Invalida" })
      .where(eq(tenants.id, tenantId));
    await setPublishedConfig(configWithTimeZone("Zona/Invalida"));

    const body = await getMe();
    expect(body.user?.tenantTimezone).toBe("America/Hermosillo");
  });
});
