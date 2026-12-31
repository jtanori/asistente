import { and, eq } from "drizzle-orm";
import { auditLogs, createDb, marketingInquiries, runMigrations } from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { MARKETING_INQUIRY_API_RATE_LIMIT } from "../src/routes/marketing.ts";

const validPayload = {
  name: "  Ana Pérez  ",
  businessName: "  Estudio Norte  ",
  email: "  ana@estudionorte.mx  ",
  phone: "+52 155 5555 555",
  industry: "services",
  message: "Quiero información sobre la implementación para mi agencia.",
  locale: "es",
  consent: true,
  sourcePath: "/services",
};

describe.skipIf(!process.env.DATABASE_URL_TEST)("public marketing inquiry API", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");
    db = createDb(url);
    await runMigrations(url);
    const env = loadEnv();
    app = await buildApp({ env, db });
    await app.ready();
  }, 30_000);

  beforeEach(async () => {
    await db.delete(marketingInquiries);
    await db.delete(auditLogs).where(eq(auditLogs.entityType, "marketing_inquiry"));
  });

  afterAll(async () => {
    if (app) await app.close();
    if (db) {
      await db.delete(marketingInquiries);
      await db.delete(auditLogs).where(eq(auditLogs.entityType, "marketing_inquiry"));
      const client = (
        db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
      ).$client;
      await client?.end({ timeout: 5 });
    }
  }, 30_000);

  it("stores a validated inquiry, audits without PII, and returns no PII", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/public/inquiry",
      payload: validPayload,
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ ok: true });
    expect(response.body).not.toContain("ana@estudionorte.mx");
    expect(response.body).not.toContain("Ana");

    const rows = await db.select().from(marketingInquiries);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      name: "Ana Pérez",
      businessName: "Estudio Norte",
      email: "ana@estudionorte.mx",
      phone: "+52 155 5555 555",
      industry: "services",
      locale: "es",
      sourcePath: "/services",
      status: "new",
    });

    const audits = await db
      .select({ details: auditLogs.details, action: auditLogs.action })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.entityType, "marketing_inquiry"),
          eq(auditLogs.entityId, rows[0]!.id),
        ),
      );
    expect(audits).toHaveLength(1);
    expect(audits[0]?.action).toBe("marketing.inquiry.received");
    expect(JSON.stringify(audits[0]?.details)).not.toContain("ana@estudionorte.mx");
    expect(JSON.stringify(audits[0]?.details)).not.toContain("Ana Pérez");
  });

  it("rejects invalid submissions with field paths and stores nothing", async () => {
    for (const payload of [
      {},
      { ...validPayload, email: "not-an-email" },
      { ...validPayload, message: "short" },
      { ...validPayload, consent: false },
      { ...validPayload, industry: "unknown" },
      { ...validPayload, sourcePath: "https://evil.example" },
    ]) {
      const response = await app.inject({
        method: "POST",
        url: "/api/public/inquiry",
        payload,
      });
      expect(response.statusCode, JSON.stringify(payload)).toBe(422);
      expect(response.json()).toMatchObject({ error: "validation_failed" });
    }
    expect(await db.select().from(marketingInquiries)).toHaveLength(0);
  });

  it("accepts and drops honeypot spam without storing or exposing success details", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/public/inquiry",
      payload: { ...validPayload, website: "https://spam.example" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true });
    expect(await db.select().from(marketingInquiries)).toHaveLength(0);
  });

  it("applies the coarse API rate limit", async () => {
    const remoteAddress = "198.51.100.20";
    for (let index = 0; index < MARKETING_INQUIRY_API_RATE_LIMIT.max; index += 1) {
      const response = await app.inject({
        method: "POST",
        url: "/api/public/inquiry",
        payload: {},
        remoteAddress,
      });
      expect(response.statusCode).toBe(422);
    }
    const limited = await app.inject({
      method: "POST",
      url: "/api/public/inquiry",
      payload: {},
      remoteAddress,
    });
    expect(limited.statusCode).toBe(429);
  });
});
