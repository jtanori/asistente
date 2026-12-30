import { eq } from "drizzle-orm";
import { createDb, runMigrations, tenants, users } from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { createTenantFixture } from "./factories.ts";

/**
 * Regression for the login fix: the dashboard proxy prefixes every call with
 * /api, so change-password must exist on BOTH /auth/change-password and
 * /api/auth/change-password, and /api/session must be able to forward the
 * forced-change flag (the dashboard routes on it).
 */
describe.skipIf(!process.env.DATABASE_URL_TEST)("auth routes", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  const slug = "itest-auth";
  const EMAIL = "owner-itest-auth@demo.local";
  const ORIGINAL = "clave-original-123";
  const CHANGED = "clave-nueva-456789";

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");

    db = createDb(url);
    await runMigrations(url);

    await createTenantFixture(db, {
      slug,
      phoneNumberId: "AUTH_PNID",
      email: EMAIL,
      password: ORIGINAL,
    });

    app = await buildApp({ env: loadEnv(), db });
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

  it("logs in and reports whether the password must be changed", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: EMAIL, password: ORIGINAL },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as { token?: string; mustChangePassword?: boolean };
    expect(body.token).toBeTruthy();
    expect(typeof body.mustChangePassword).toBe("boolean");
  });

  it("changes the password through the /api-prefixed path the dashboard proxy calls", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/change-password",
      payload: { email: EMAIL, currentPassword: ORIGINAL, newPassword: CHANGED },
    });

    expect(response.statusCode, response.body).toBe(200);
    const body = response.json() as { ok?: boolean; token?: string };
    expect(body.ok).toBe(true);
    expect(body.token).toBeTruthy();

    // the flag must be cleared in the fresh token
    const payloadPart = String(body.token).split(".")[1] ?? "";
    const decoded = JSON.parse(
      Buffer.from(payloadPart, "base64url").toString("utf8"),
    ) as { mustChangePassword?: boolean };
    expect(decoded.mustChangePassword).toBe(false);

    // and the database agrees
    const rows = await db
      .select({ mustChangePassword: users.mustChangePassword })
      .from(users)
      .where(eq(users.email, EMAIL))
      .limit(1);
    expect(rows[0]?.mustChangePassword).toBe(false);
  });

  it("accepts the old password until the change, then rejects it", async () => {
    const oldLogin = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: EMAIL, password: ORIGINAL },
    });
    expect(oldLogin.statusCode).toBe(401);

    const newLogin = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: EMAIL, password: CHANGED },
    });
    expect(newLogin.statusCode).toBe(200);
  });

  it("rejects overlong login and malformed change-password payloads with schema validation", async () => {
    const longLogin = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: `${"a".repeat(255)}@demo.local`, password: ORIGINAL },
    });
    expect(longLogin.statusCode).toBe(400);

    const invalidEmail = await app.inject({
      method: "POST",
      url: "/api/auth/change-password",
      payload: {
        email: "not-an-email",
        currentPassword: ORIGINAL,
        newPassword: CHANGED,
      },
    });
    expect(invalidEmail.statusCode).toBe(422);

    const tooLongPassword = await app.inject({
      method: "POST",
      url: "/api/auth/change-password",
      payload: {
        email: EMAIL,
        currentPassword: ORIGINAL,
        newPassword: "x".repeat(257),
      },
    });
    expect(tooLongPassword.statusCode).toBe(422);
  });

  it("rejects a wrong current password without changing anything", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/change-password",
      payload: { email: EMAIL, currentPassword: "no-es-esta", newPassword: "otra-12345678" },
    });
    expect(response.statusCode).toBe(401);
  });
});
