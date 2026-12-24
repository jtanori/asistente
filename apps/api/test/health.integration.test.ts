import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import {
  conversations,
  createDb,
  events,
  messages,
  runMigrations,
  tenantChannels,
  tenants,
} from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signToken } from "../src/auth.ts";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import {
  createContact,
  createOpenConversation,
  createTenantFixture,
} from "./factories.ts";

const SLUG_A = "itest-health-a";
const SLUG_B = "itest-health-b";

const fakeWa = {
  async sendText() {
    return { providerMessageId: "wamid.HEALTH.OUT" };
  },
  async markAsRead() {},
};

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

describe.skipIf(!process.env.DATABASE_URL_TEST)("dashboard health API", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let tenantA = "";
  let tenantB = "";
  let contactA = "";
  let contactB = "";
  let tokenA = "";
  let tokenB = "";
  let env: ReturnType<typeof loadEnv>;

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");

    db = createDb(url);
    await runMigrations(url);

    const fixtureA = await createTenantFixture(db, { slug: SLUG_A, phoneNumberId: "HEALTH_PNID_A" });
    const fixtureB = await createTenantFixture(db, { slug: SLUG_B, phoneNumberId: "HEALTH_PNID_B" });
    tenantA = fixtureA.tenantId;
    tenantB = fixtureB.tenantId;

    const contactRowsA = await createContact(db, tenantA, "+5215550000101", "Contact A");
    const contactRowsB = await createContact(db, tenantB, "+5215550000102", "Contact B");
    contactA = contactRowsA.id;
    contactB = contactRowsB.id;

    env = {
      ...loadEnv(),
      LLM_MODE: "live",
      LLM_API_KEY: "sk-test-live-key-0123456789",
    };
    tokenA = await signToken(
      { sub: fixtureA.ownerUserId, tid: tenantA, role: "owner" },
      env.JWT_SECRET,
    );
    tokenB = await signToken(
      { sub: fixtureB.ownerUserId, tid: tenantB, role: "owner" },
      env.JWT_SECRET,
    );

    app = await buildApp({ env, db, wa: fakeWa });
    await app.ready();
  }, 30_000);

  beforeEach(async () => {
    const tenantIds = [tenantA, tenantB];
    await db.delete(events).where(inArray(events.tenantId, tenantIds));
    await db.delete(messages).where(inArray(messages.tenantId, tenantIds));
    await db.delete(conversations).where(inArray(conversations.tenantId, tenantIds));
    await db
      .update(tenantChannels)
      .set({ isActive: true })
      .where(inArray(tenantChannels.tenantId, tenantIds));
  });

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

  async function health(token: string) {
    const response = await app.inject({
      method: "GET",
      url: "/api/dashboard/health",
      headers: { authorization: `Bearer ${token}` },
    });
    return response;
  }

  async function createOwnerConversation(
    tenantId: string,
    contactId: string,
    owner: "automated" | "handoff_requested" | "human_owned",
  ): Promise<string> {
    const conversation = await createOpenConversation(db, tenantId, contactId);
    if (owner !== "automated") {
      await db
        .update(conversations)
        .set({ owner })
        .where(eq(conversations.id, conversation.id));
    }
    return conversation.id;
  }

  async function insertOutbound(
    tenantId: string,
    conversationId: string,
    status: "sent" | "failed",
    createdAt: Date,
  ): Promise<void> {
    await db.insert(messages).values({
      tenantId,
      conversationId,
      direction: "outbound",
      sender: "assistant",
      status,
      body: "health fixture",
      createdAt,
    });
  }

  it("returns operational health for tenant A and isolates tenant B activity", async () => {
    const conversationB = await createOwnerConversation(tenantB, contactB, "handoff_requested");
    await insertOutbound(tenantB, conversationB, "failed", hoursAgo(1));
    await db.insert(events).values({
      tenantId: tenantB,
      eventKey: randomUUID(),
      type: "alert.raised",
      payload: {
        reason: "send_failed",
        errorCode: "400:131030",
        action: "Revisa la lista de destinatarios permitidos en Meta.",
        customerName: "Cliente Secreto",
        phone: "+5219999999999",
        conversationId: conversationB,
      },
      occurredAt: hoursAgo(1),
    });

    const responseA = await health(tokenA);
    expect(responseA.statusCode).toBe(200);
    const bodyA = responseA.json() as Record<string, unknown>;
    expect(bodyA).toMatchObject({
      status: "operational",
      reasons: [],
      database: { ok: true },
      whatsapp: { configured: true, active: true },
      llm: { mode: "live" },
      pending: { handoffs: 0, humanOwned: 0 },
      lastSuccessAt: null,
      lastFailureAt: null,
      lastAlert: null,
    });
    expect(Number.isNaN(Date.parse(String(bodyA.checkedAt)))).toBe(false);
    expect(JSON.stringify(bodyA)).not.toContain("Cliente Secreto");
    expect(JSON.stringify(bodyA)).not.toContain("+5219999999999");
    expect(JSON.stringify(bodyA)).not.toContain(conversationB);

    const responseB = await health(tokenB);
    expect(responseB.statusCode).toBe(200);
    const bodyB = responseB.json() as {
      status: string;
      reasons: string[];
      pending: { handoffs: number; humanOwned: number };
      lastAlert: { reason: string; errorCode?: string; action?: string; occurredAt: string } | null;
    };
    expect(bodyB.status).toBe("attention");
    expect(bodyB.reasons).toEqual(["recent_failure", "pending_handoffs"]);
    expect(bodyB.pending).toEqual({ handoffs: 1, humanOwned: 0 });
    expect(bodyB.lastAlert).toMatchObject({
      reason: "send_failed",
      errorCode: "400:131030",
      action: "Revisa la lista de destinatarios permitidos en Meta.",
    });
    const serializedB = JSON.stringify(bodyB);
    expect(serializedB).not.toContain("Cliente Secreto");
    expect(serializedB).not.toContain("+5219999999999");
    expect(serializedB).not.toContain(conversationB);
    expect(serializedB).not.toContain("conversationId");
    expect(serializedB).not.toContain("customerName");
  });

  it("ignores historical failures and human-owned conversations for attention", async () => {
    const conversationA = await createOwnerConversation(tenantA, contactA, "human_owned");
    await insertOutbound(tenantA, conversationA, "sent", hoursAgo(2));
    await insertOutbound(tenantA, conversationA, "failed", hoursAgo(48));
    await db.insert(events).values({
      tenantId: tenantA,
      eventKey: randomUUID(),
      type: "alert.raised",
      payload: { reason: "reply_failed" },
      occurredAt: hoursAgo(48),
    });

    const response = await health(tokenA);
    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      status: string;
      reasons: string[];
      pending: { handoffs: number; humanOwned: number };
      lastSuccessAt: string | null;
      lastFailureAt: string | null;
      lastAlert: { reason: string } | null;
    };
    expect(body.status).toBe("operational");
    expect(body.reasons).toEqual([]);
    expect(body.pending).toEqual({ handoffs: 0, humanOwned: 1 });
    expect(body.lastSuccessAt).not.toBeNull();
    expect(body.lastFailureAt).not.toBeNull();
    expect(body.lastAlert).toMatchObject({ reason: "reply_failed" });
  });

  it("marks a recent failed outbound message as attention", async () => {
    const conversationA = await createOwnerConversation(tenantA, contactA, "automated");
    await insertOutbound(tenantA, conversationA, "failed", hoursAgo(1));

    const response = await health(tokenA);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      status: "attention",
      reasons: ["recent_failure"],
    });
  });

  it("marks a recent alert event as attention", async () => {
    await db.insert(events).values({
      tenantId: tenantA,
      eventKey: randomUUID(),
      type: "alert.raised",
      payload: { reason: "send_failed", errorCode: "400:131030" },
      occurredAt: hoursAgo(1),
    });

    const response = await health(tokenA);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      status: "attention",
      reasons: ["recent_failure"],
    });
  });

  it("reports an inactive channel as disconnected even with pending handoffs", async () => {
    await db
      .update(tenantChannels)
      .set({ isActive: false })
      .where(eq(tenantChannels.tenantId, tenantA));
    await createOwnerConversation(tenantA, contactA, "handoff_requested");

    const response = await health(tokenA);
    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      status: string;
      reasons: string[];
      whatsapp: { configured: boolean; active: boolean };
      pending: { handoffs: number; humanOwned: number };
    };
    expect(body.status).toBe("disconnected");
    expect(body.reasons).toEqual(["channel_inactive"]);
    expect(body.whatsapp).toEqual({ configured: true, active: false });
    expect(body.pending.handoffs).toBe(1);
  });

  it("rejects unauthenticated requests", async () => {
    const response = await app.inject({ method: "GET", url: "/api/dashboard/health" });
    expect(response.statusCode).toBe(401);
  });

  it("returns a controlled 503 when the database fails", async () => {
    const brokenDb = {
      execute: async () => {
        throw new Error("database unavailable: secret detail");
      },
    } as unknown as Db;
    const brokenApp = await buildApp({ env, db: brokenDb, wa: fakeWa });
    try {
      const response = await brokenApp.inject({
        method: "GET",
        url: "/api/dashboard/health",
        headers: { authorization: `Bearer ${tokenA}` },
      });
      expect(response.statusCode).toBe(503);
      const body = response.json() as { error: string; checkedAt: string };
      expect(body.error).toBe("health_unavailable");
      expect(Number.isNaN(Date.parse(body.checkedAt))).toBe(false);
      expect(response.body).not.toContain("secret detail");
    } finally {
      await brokenApp.close();
    }
  });
});
