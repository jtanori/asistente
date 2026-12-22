import { eq } from "drizzle-orm";
import { createDb, events, runMigrations, tenants } from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signToken } from "../src/auth.ts";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { createTenantFixture } from "./factories.ts";

const SLUG = "itest-gaps";
const OTHER_SLUG = "itest-gaps-other";

describe.skipIf(!process.env.DATABASE_URL_TEST)("knowledge gaps API", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let token = "";
  let tenantId = "";
  let otherTenantId = "";

  const fakeWa = {
    async sendText() {
      return { providerMessageId: "wamid.GAPS.OUT" };
    },
    async markAsRead() {},
  };

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");

    db = createDb(url);
    await runMigrations(url);
    const env = loadEnv();

    const fixture = await createTenantFixture(db, { slug: SLUG, phoneNumberId: "GAPS_PNID" });
    tenantId = fixture.tenantId;
    const other = await createTenantFixture(db, {
      slug: OTHER_SLUG,
      phoneNumberId: "GAPS_OTHER_PNID",
    });
    otherTenantId = other.tenantId;

    const now = Date.now();
    await db.insert(events).values([
      {
        tenantId,
        eventKey: "knowledge.gap:gap-old",
        type: "knowledge.gap",
        payload: {
          question: "¿Pregunta vieja?",
          normalizedQuestion: "pregunta vieja",
          locale: "es",
          reason: "knowledge_gap",
        },
        occurredAt: new Date(now - 40 * 24 * 60 * 60 * 1000),
      },
      {
        tenantId,
        eventKey: "knowledge.gap:gap-1",
        type: "knowledge.gap",
        payload: {
          question: "¿Cuánto cuesta?",
          normalizedQuestion: "cuanto cuesta",
          locale: "es",
          reason: "knowledge_gap",
        },
        occurredAt: new Date(now - 2 * 60 * 60 * 1000),
      },
      {
        tenantId,
        eventKey: "knowledge.gap:gap-2",
        type: "knowledge.gap",
        payload: {
          question: "cuanto cuesta",
          normalizedQuestion: "cuanto cuesta",
          locale: "es",
          reason: "knowledge_gap",
        },
        occurredAt: new Date(now - 60 * 60 * 1000),
      },
      {
        tenantId,
        eventKey: "knowledge.gap:gap-en",
        type: "knowledge.gap",
        payload: {
          question: "How much is it?",
          normalizedQuestion: "how much is it",
          locale: "en",
          reason: "knowledge_gap",
        },
        occurredAt: new Date(now - 60 * 1000),
      },
      {
        tenantId,
        eventKey: "knowledge.gap:unrelated-event",
        type: "handoff.requested",
        payload: { reason: "ignored" },
        occurredAt: new Date(now - 60 * 1000),
      },
      {
        tenantId: otherTenantId,
        eventKey: "knowledge.gap:other-tenant",
        type: "knowledge.gap",
        payload: {
          question: "¿Cuánto cuesta?",
          normalizedQuestion: "cuanto cuesta",
          locale: "es",
          reason: "knowledge_gap",
        },
        occurredAt: new Date(now - 60 * 1000),
      },
    ]);

    token = await signToken(
      { sub: fixture.ownerUserId, tid: tenantId, role: "owner" },
      env.JWT_SECRET,
    );

    app = await buildApp({ env, db, wa: fakeWa });
    await app.ready();
  }, 30_000);

  afterAll(async () => {
    if (app) await app.close();
    if (db) {
      await db.delete(tenants).where(eq(tenants.slug, SLUG));
      await db.delete(tenants).where(eq(tenants.slug, OTHER_SLUG));
      const client = (
        db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
      ).$client;
      await client?.end({ timeout: 5 });
    }
  }, 30_000);

  it("aggregates gaps by normalized question for the authenticated tenant only", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/knowledge-gaps?days=30",
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      gaps: Array<{
        normalizedQuestion: string;
        sampleQuestion: string;
        locale: string;
        count: number;
        lastSeen: string;
      }>;
    };

    expect(body.gaps).toHaveLength(2);
    const es = body.gaps.find((gap) => gap.normalizedQuestion === "cuanto cuesta");
    expect(es?.count).toBe(2);
    expect(es?.sampleQuestion).toBe("cuanto cuesta");
    expect(es?.locale).toBe("es");
    expect(Number.isNaN(Date.parse(es?.lastSeen ?? ""))).toBe(false);
    expect(body.gaps.some((gap) => gap.normalizedQuestion === "pregunta vieja")).toBe(false);
    expect(body.gaps.find((gap) => gap.normalizedQuestion === "how much is it")?.count).toBe(1);
  });

  it("honors the days window and rejects invalid ranges", async () => {
    const wider = await app.inject({
      method: "GET",
      url: "/api/knowledge-gaps?days=60",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(wider.statusCode).toBe(200);
    expect((wider.json() as { gaps: unknown[] }).gaps).toHaveLength(3);

    const invalid = await app.inject({
      method: "GET",
      url: "/api/knowledge-gaps?days=0",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(invalid.statusCode).toBe(422);

    const unauthenticated = await app.inject({
      method: "GET",
      url: "/api/knowledge-gaps",
    });
    expect(unauthenticated.statusCode).toBe(401);
  });
});
