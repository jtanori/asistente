import { eq } from "drizzle-orm";
import { createDb, runMigrations, tenants } from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { signToken } from "../src/auth.ts";
import {
  createContact,
  createLead,
  createKnowledgeItem,
  createOpenConversation,
  createTenantFixture,
} from "./factories.ts";

/**
 * H7 (generalises T-10): tenant A's token must never read or mutate tenant B's
 * resources — every id-scoped authenticated route returns 404, never 200.
 */
describe.skipIf(!process.env.DATABASE_URL_TEST)("tenant isolation", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let tokenA = "";
  let tokenB = "";
  const slugA = "itest-iso-a";
  const slugB = "itest-iso-b";
  const b = {
    conversationId: "",
    leadId: "",
    knowledgeId: "",
  };

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");

    db = createDb(url);
    await runMigrations(url);

    const fixtureA = await createTenantFixture(db, { slug: slugA, phoneNumberId: "ISO_PNID_A" });
    const fixtureB = await createTenantFixture(db, { slug: slugB, phoneNumberId: "ISO_PNID_B" });

    const contactB = await createContact(db, fixtureB.tenantId, "+521000000002", "B Contact");
    const conversationB = await createOpenConversation(db, fixtureB.tenantId, contactB.id);
    b.conversationId = conversationB.id;

    const leadB = await createLead(db, fixtureB.tenantId, contactB.id);
    b.leadId = leadB.id;

    const knowledgeB = await createKnowledgeItem(db, fixtureB.tenantId);
    b.knowledgeId = knowledgeB.id;

    const env = loadEnv();
    tokenA = await signToken(
      { sub: fixtureA.ownerUserId, tid: fixtureA.tenantId, role: "owner" },
      env.JWT_SECRET,
    );
    tokenB = await signToken(
      { sub: fixtureB.ownerUserId, tid: fixtureB.tenantId, role: "owner" },
      env.JWT_SECRET,
    );

    app = await buildApp({ env, db });
    await app.ready();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (db) {
      await db.delete(tenants).where(eq(tenants.slug, slugA));
      await db.delete(tenants).where(eq(tenants.slug, slugB));
      const client = (
        db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
      ).$client;
      await client?.end({ timeout: 5 });
    }
  });

  // Built at call time: the fixtures only exist after beforeAll.
  function idRoutes(): Array<{
    method: "GET" | "POST" | "PATCH" | "DELETE";
    url: string;
    body?: object;
  }> {
    return [
      { method: "GET", url: `/api/conversations/${b.conversationId}` },
      { method: "POST", url: `/api/conversations/${b.conversationId}/takeover` },
      { method: "POST", url: `/api/conversations/${b.conversationId}/release` },
      {
        method: "POST",
        url: `/api/conversations/${b.conversationId}/messages`,
        body: { text: "hola" },
      },
      { method: "PATCH", url: `/api/leads/${b.leadId}`, body: { status: "contacted" } },
      { method: "PATCH", url: `/api/knowledge/${b.knowledgeId}`, body: { question: "robada" } },
      { method: "DELETE", url: `/api/knowledge/${b.knowledgeId}` },
    ];
  }

  it("tenant B's resources exist (so a 404 means scoping, not absence)", async () => {
    expect(b.conversationId).not.toBe("");
    expect(b.leadId).not.toBe("");
    expect(b.knowledgeId).not.toBe("");

    const control = await app.inject({
      method: "GET",
      url: `/api/conversations/${b.conversationId}`,
      headers: { authorization: `Bearer ${tokenB}` },
    });
    expect(control.statusCode).toBe(200);
  });

  it("never returns 200 for tenant A hitting tenant B ids", async () => {
    for (const route of idRoutes()) {
      const response = await app.inject({
        method: route.method,
        url: route.url,
        headers: { authorization: `Bearer ${tokenA}` },
        ...(route.body ? { payload: route.body } : {}),
      });

      expect(
        [404, 409, 403],
        `${route.method} ${route.url} returned ${response.statusCode}: ${response.body}`,
      ).toContain(response.statusCode);
      expect(response.statusCode, `${route.method} ${route.url} must not be 200`).not.toBe(200);
    }
  });

  it("lists stay inside the caller's tenant", async () => {
    const conversations = await app.inject({
      method: "GET",
      url: "/api/conversations",
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(conversations.statusCode).toBe(200);
    const parsed = conversations.json() as { conversations: Array<{ id: string }> };
    expect(parsed.conversations.some((item) => item.id === b.conversationId)).toBe(false);

    const leads = await app.inject({
      method: "GET",
      url: "/api/leads",
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(leads.statusCode).toBe(200);
    const leadList = leads.json() as { leads: Array<{ id: string }> };
    expect(leadList.leads.some((item) => item.id === b.leadId)).toBe(false);

    const knowledge = await app.inject({
      method: "GET",
      url: "/api/knowledge",
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(knowledge.statusCode).toBe(200);
    const knowledgeList = knowledge.json() as { items: Array<{ id: string }> };
    expect(knowledgeList.items.some((item) => item.id === b.knowledgeId)).toBe(false);
  });

  it("rejects a missing or forged token", async () => {
    const noToken = await app.inject({ method: "GET", url: "/api/dashboard/summary" });
    expect(noToken.statusCode).toBe(401);

    const forged = await app.inject({
      method: "GET",
      url: "/api/dashboard/summary",
      headers: { authorization: "Bearer not.a.jwt" },
    });
    expect(forged.statusCode).toBe(401);
  });
});
