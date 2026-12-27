import { and, eq } from "drizzle-orm";
import {
  auditLogs,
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
import { createTenantFixture, publishedConfigFixture } from "./factories.ts";

describe.skipIf(!process.env.DATABASE_URL_TEST)("onboarding status/complete gate", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let token = "";
  let tenantId = "";
  const slug = "itest-onboarding-gate";

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");

    db = createDb(url);
    await runMigrations(url);
    const env = loadEnv();

    const fixture = await createTenantFixture(db, {
      slug,
      phoneNumberId: "ONBOARDING_GATE_PNID",
    });
    tenantId = fixture.tenantId;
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

  it("starts locked, refuses completion without a published config, then completes", async () => {
    const status = () =>
      app.inject({
        method: "GET",
        url: "/api/onboarding/status",
        headers: { authorization: `Bearer ${token}` },
      });
    const complete = () =>
      app.inject({
        method: "POST",
        url: "/api/onboarding/complete",
        headers: { authorization: `Bearer ${token}` },
      });

    let response = await status();
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ complete: false });

    await db.delete(configVersions).where(eq(configVersions.tenantId, tenantId));

    response = await complete();
    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ error: "onboarding_incomplete" });

    response = await status();
    expect(response.json()).toEqual({ complete: false });

    await db.insert(configVersions).values({
      tenantId,
      version: 1,
      status: "published",
      config: publishedConfigFixture(),
      publishedAt: new Date(),
    });

    response = await complete();
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true, complete: true });

    response = await status();
    expect(response.json()).toEqual({ complete: true });

    const rows = await db
      .select({ onboardingCompletedAt: tenants.onboardingCompletedAt })
      .from(tenants)
      .where(eq(tenants.id, tenantId));
    expect(rows[0]?.onboardingCompletedAt).toBeInstanceOf(Date);

    const audits = await db
      .select({ action: auditLogs.action, entityId: auditLogs.entityId })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.tenantId, tenantId),
          eq(auditLogs.action, "onboarding.completed"),
        ),
      );
    expect(audits).toHaveLength(1);
    expect(audits[0]?.entityId).toBe(tenantId);

    response = await complete();
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true, complete: true });

    const auditsAfterRepeat = await db
      .select({ id: auditLogs.id })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.tenantId, tenantId),
          eq(auditLogs.action, "onboarding.completed"),
        ),
      );
    expect(auditsAfterRepeat).toHaveLength(1);
  });

  it("rejects unauthenticated status and completion", async () => {
    const status = await app.inject({
      method: "GET",
      url: "/api/onboarding/status",
    });
    expect(status.statusCode).toBe(401);

    const complete = await app.inject({
      method: "POST",
      url: "/api/onboarding/complete",
    });
    expect(complete.statusCode).toBe(401);
  });
});
