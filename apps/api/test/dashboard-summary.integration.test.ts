import { eq } from "drizzle-orm";
import {
  createDb,
  events,
  knowledgeItems,
  leads,
  runMigrations,
  tenants,
} from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signToken } from "../src/auth.ts";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { createContact, createTenantFixture } from "./factories.ts";

const SLUG_A = "itest-summary-a";
const SLUG_B = "itest-summary-b";

interface SummaryBody {
  openConversations: number;
  automatedConversations: number;
  activeHandoffs: number;
  newLeads: number;
  failedMessages: number;
  pendingReservations: number;
  knowledgeGaps: number;
  knowledgeDrafts: number;
  lastEventAt: string | null;
}

describe.skipIf(!process.env.DATABASE_URL_TEST)("dashboard summary metrics API", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let tokenA = "";
  let tokenB = "";

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");

    db = createDb(url);
    await runMigrations(url);
    const env = loadEnv();

    const fixtureA = await createTenantFixture(db, { slug: SLUG_A, phoneNumberId: "SUMMARY_PNID_A" });
    const fixtureB = await createTenantFixture(db, { slug: SLUG_B, phoneNumberId: "SUMMARY_PNID_B" });
    const tenantA = fixtureA.tenantId;
    const tenantB = fixtureB.tenantId;

    const noNameA = await createContact(db, tenantA, "+5215550000101");
    const legacyA = await createContact(db, tenantA, "+5215550000102", "Luis Legacy");
    const plainA = await createContact(db, tenantA, "+5215550000103", "Plain Contact");
    const otherB = await createContact(db, tenantB, "+5215550000201", "Other Tenant");

    await db.insert(leads).values([
      {
        tenantId: tenantA,
        contactId: noNameA.id,
        status: "new",
        payload: {},
        reservation: {
          name: "Ana",
          date: "2026-12-30",
          time: "19:00",
          partySize: 4,
        },
      },
      {
        tenantId: tenantA,
        contactId: legacyA.id,
        status: "contacted",
        payload: {
          intent: "booking_request",
          date: "2026-12-31",
          time: "20:00",
          partySize: 2,
        },
        reservation: {},
      },
      {
        tenantId: tenantA,
        contactId: plainA.id,
        status: "new",
        payload: { date: "2026-12-31" },
        reservation: {},
      },
      {
        tenantId: tenantA,
        contactId: plainA.id,
        status: "converted",
        payload: {},
        reservation: {
          name: "Converted",
          date: "2026-12-30",
          time: "18:00",
          partySize: 4,
        },
      },
      {
        tenantId: tenantA,
        contactId: plainA.id,
        status: "lost",
        payload: {},
        reservation: {
          name: "Lost",
          date: "2026-12-30",
          time: "18:00",
          partySize: 4,
        },
      },
      {
        tenantId: tenantA,
        contactId: plainA.id,
        status: "new",
        payload: {},
        reservation: {
          name: "Bad Size",
          date: "2026-12-30",
          time: "18:00",
          partySize: "abc",
        },
      },
      {
        tenantId: tenantB,
        contactId: otherB.id,
        status: "new",
        payload: {},
        reservation: {
          name: "Other",
          date: "2026-12-30",
          time: "18:00",
          partySize: 3,
        },
      },
    ]);

    await db.insert(knowledgeItems).values([
      {
        tenantId: tenantA,
        locale: "es",
        category: "General",
        question: "Borrador A1",
        answer: "Respuesta",
        status: "draft",
      },
      {
        tenantId: tenantA,
        locale: "en",
        category: "General",
        question: "Draft A2",
        answer: "Answer",
        status: "draft",
      },
      {
        tenantId: tenantA,
        locale: "es",
        category: "General",
        question: "Publicada",
        answer: "Respuesta",
        status: "published",
      },
      {
        tenantId: tenantA,
        locale: "es",
        category: "General",
        question: "Archivada",
        answer: "Respuesta",
        status: "archived",
      },
      {
        tenantId: tenantB,
        locale: "es",
        category: "General",
        question: "Borrador B",
        answer: "Respuesta",
        status: "draft",
      },
    ]);

    const now = Date.now();
    const recent = new Date(now - 60 * 60 * 1000);
    await db.insert(events).values([
      {
        tenantId: tenantA,
        eventKey: "summary:gap-a1",
        type: "knowledge.gap",
        payload: { normalizedQuestion: "cuanto cuesta", locale: "es" },
        occurredAt: recent,
      },
      {
        tenantId: tenantA,
        eventKey: "summary:gap-a2",
        type: "knowledge.gap",
        payload: { normalizedQuestion: "cuanto cuesta", locale: "es" },
        occurredAt: recent,
      },
      {
        tenantId: tenantA,
        eventKey: "summary:gap-a3",
        type: "knowledge.gap",
        payload: { normalizedQuestion: "horario", locale: "en" },
        occurredAt: recent,
      },
      {
        tenantId: tenantA,
        eventKey: "summary:gap-old",
        type: "knowledge.gap",
        payload: { normalizedQuestion: "vieja", locale: "es" },
        occurredAt: new Date(now - 40 * 24 * 60 * 60 * 1000),
      },
      {
        tenantId: tenantA,
        eventKey: "summary:unrelated",
        type: "handoff.requested",
        payload: { reason: "ignored" },
        occurredAt: recent,
      },
      {
        tenantId: tenantB,
        eventKey: "summary:gap-b1",
        type: "knowledge.gap",
        payload: { normalizedQuestion: "otro", locale: "es" },
        occurredAt: recent,
      },
    ]);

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
      await db.delete(tenants).where(eq(tenants.slug, SLUG_A));
      await db.delete(tenants).where(eq(tenants.slug, SLUG_B));
      const client = (
        db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
      ).$client;
      await client?.end({ timeout: 5 });
    }
  }, 30_000);

  it("returns real pending reservation and knowledge improvement counts per tenant", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/dashboard/summary",
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json() as SummaryBody;
    expect(body.pendingReservations).toBe(2);
    expect(body.knowledgeGaps).toBe(2);
    expect(body.knowledgeDrafts).toBe(2);
    expect(typeof body.openConversations).toBe("number");
    expect(typeof body.newLeads).toBe("number");
    expect("lastEventAt" in body).toBe(true);
  });

  it("scopes new summary metrics to the authenticated tenant", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/dashboard/summary",
      headers: { authorization: `Bearer ${tokenB}` },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json() as SummaryBody;
    expect(body.pendingReservations).toBe(1);
    expect(body.knowledgeGaps).toBe(1);
    expect(body.knowledgeDrafts).toBe(1);

    const unauthenticated = await app.inject({
      method: "GET",
      url: "/api/dashboard/summary",
    });
    expect(unauthenticated.statusCode).toBe(401);
  });
});
