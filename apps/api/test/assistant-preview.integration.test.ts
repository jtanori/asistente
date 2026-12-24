import { Writable } from "node:stream";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { GenerateTurnInput, TurnResult } from "@ab/ai";
import {
  configVersions,
  createDb,
  knowledgeItems,
  runMigrations,
  tenants,
  users,
} from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signToken } from "../src/auth.ts";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import type { AiGateway } from "../src/services/ai-gateway.ts";
import { createTenantFixture, publishedConfigFixture } from "./factories.ts";

const SLUG_A = "itest-preview-a";
const SLUG_B = "itest-preview-b";
const SLUG_C = "itest-preview-c";
const SLUG_D = "itest-preview-d";

const fakeWa = {
  async sendText(): Promise<{ providerMessageId: string }> {
    throw new Error("WhatsApp must not be called by preview");
  },
  async markAsRead(): Promise<void> {
    throw new Error("WhatsApp must not be called by preview");
  },
};

function turn(overrides: Partial<TurnResult> = {}): TurnResult {
  return {
    language: "es",
    intent: "faq_question",
    explicitEscalation: false,
    isLead: false,
    lead: null,
    answerType: "knowledge",
    needsHuman: false,
    handoffReason: null,
    usedKnowledgeIds: [],
    reply: "Respuesta",
    ...overrides,
  };
}

describe.skipIf(!process.env.DATABASE_URL_TEST)("assistant preview API", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let env: ReturnType<typeof loadEnv>;
  let tenantA = "";
  let tenantB = "";
  let tenantC = "";
  let tenantD = "";
  let tokenA = "";
  let tokenB = "";
  let tokenC = "";
  let tokenD1 = "";
  let tokenD2 = "";
  let kPubA = "";
  let kDraftA = "";
  let kArchA = "";
  let kPubB = "";
  let nextTurn: TurnResult | Error = turn();
  const aiCalls: GenerateTurnInput[] = [];
  const logChunks: string[] = [];

  const fakeAi: AiGateway = {
    async generateTurn(input) {
      aiCalls.push(input);
      if (nextTurn instanceof Error) throw nextTurn;
      return nextTurn;
    },
  };

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");

    db = createDb(url);
    await runMigrations(url);
    env = loadEnv();

    const fixtureA = await createTenantFixture(db, { slug: SLUG_A, phoneNumberId: "PREVIEW_PNID_A" });
    const fixtureB = await createTenantFixture(db, { slug: SLUG_B, phoneNumberId: "PREVIEW_PNID_B" });
    const fixtureC = await createTenantFixture(db, { slug: SLUG_C, phoneNumberId: "PREVIEW_PNID_C" });
    const fixtureD = await createTenantFixture(db, { slug: SLUG_D, phoneNumberId: "PREVIEW_PNID_D" });
    tenantA = fixtureA.tenantId;
    tenantB = fixtureB.tenantId;
    tenantC = fixtureC.tenantId;
    tenantD = fixtureD.tenantId;

    await db.delete(configVersions).where(eq(configVersions.tenantId, tenantC));

    const [secondD] = await db
      .insert(users)
      .values({
        tenantId: tenantD,
        email: `staff-${SLUG_D}@demo.local`,
        passwordHash: "fixture:not-used-for-login",
        fullName: "Rate Limit Second User",
        role: "staff",
      })
      .returning({ id: users.id });
    if (!secondD) throw new Error("second user insert failed");

    const knowledgeA = await db
      .insert(knowledgeItems)
      .values([
        {
          tenantId: tenantA,
          locale: "es",
          category: "Check-in",
          question: "¿A qué hora es el check-in?",
          answer: "A las 15:00",
          status: "published",
        },
        {
          tenantId: tenantA,
          locale: "es",
          category: "Desayuno",
          question: "¿Incluye desayuno?",
          answer: "Sí, incluido",
          status: "draft",
        },
        {
          tenantId: tenantA,
          locale: "es",
          category: "Archivada",
          question: "Pregunta archivada secreta",
          answer: "No debe usarse",
          status: "archived",
        },
      ])
      .returning({ id: knowledgeItems.id });
    const [pubA, draftA, archA] = knowledgeA;
    if (!pubA || !draftA || !archA) throw new Error("knowledge A insert failed");
    kPubA = pubA.id;
    kDraftA = draftA.id;
    kArchA = archA.id;

    const [pubB] = await db
      .insert(knowledgeItems)
      .values({
        tenantId: tenantB,
        locale: "es",
        category: "Privado",
        question: "Pregunta secreta tenant B",
        answer: "Respuesta B",
        status: "published",
      })
      .returning({ id: knowledgeItems.id });
    if (!pubB) throw new Error("knowledge B insert failed");
    kPubB = pubB.id;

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
    tokenD1 = await signToken(
      { sub: fixtureD.ownerUserId, tid: tenantD, role: "owner" },
      env.JWT_SECRET,
    );
    tokenD2 = await signToken(
      { sub: secondD.id, tid: tenantD, role: "staff" },
      env.JWT_SECRET,
    );

    const logStream = new Writable({
      write(chunk, _encoding, callback) {
        logChunks.push(String(chunk));
        callback();
      },
    });
    app = await buildApp({ env, db, ai: fakeAi, wa: fakeWa, logStream });
    await app.ready();
  }, 30_000);

  beforeEach(async () => {
    aiCalls.length = 0;
    nextTurn = turn();
    await db
      .delete(configVersions)
      .where(
        and(
          eq(configVersions.tenantId, tenantA),
          eq(configVersions.status, "draft"),
        ),
      );
    const base = publishedConfigFixture();
    const draftConfig = {
      ...base,
      business: { ...base.business, name: "Casa Draft A" },
    };
    await db.insert(configVersions).values({
      tenantId: tenantA,
      version: 2,
      status: "draft",
      config: draftConfig,
    });
  });

  afterAll(async () => {
    if (app) await app.close();
    if (db) {
      await db
        .delete(tenants)
        .where(inArray(tenants.slug, [SLUG_A, SLUG_B, SLUG_C, SLUG_D]));
      const client = (
        db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
      ).$client;
      await client?.end({ timeout: 5 });
    }
  }, 30_000);

  async function preview(token: string, payload: Record<string, unknown>) {
    const response = await app.inject({
      method: "POST",
      url: "/api/assistant/preview",
      headers: { authorization: `Bearer ${token}` },
      payload,
    });
    return response;
  }

  async function tableSnapshot(tenantId: string): Promise<string> {
    const rows = await db.execute(sql`
      select jsonb_build_object(
        'conversations', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from conversations t where t.tenant_id = ${tenantId}),
        'messages', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from messages t where t.tenant_id = ${tenantId}),
        'leads', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from leads t where t.tenant_id = ${tenantId}),
        'handoffs', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from handoffs t where t.tenant_id = ${tenantId}),
        'events', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from events t where t.tenant_id = ${tenantId}),
        'audit_logs', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from audit_logs t where t.tenant_id = ${tenantId}),
        'config_versions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from config_versions t where t.tenant_id = ${tenantId}),
        'knowledge_items', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from knowledge_items t where t.tenant_id = ${tenantId}),
        'tenant_channels', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from tenant_channels t where t.tenant_id = ${tenantId}),
        'users', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from users t where t.tenant_id = ${tenantId}),
        'contacts', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from contacts t where t.tenant_id = ${tenantId}),
        'tenants', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from tenants t where t.id = ${tenantId}),
        'legal_content', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from legal_content t)
      )::text as snapshot
    `);
    return String((rows[0] as { snapshot?: unknown } | undefined)?.snapshot ?? "");
  }

  it("uses the draft config and tenant knowledge without side effects or PII in logs", async () => {
    const before = await tableSnapshot(tenantA);
    nextTurn = turn({
      answerType: "knowledge",
      usedKnowledgeIds: [kPubA, kDraftA, kPubB, kArchA],
      reply: "Respuesta secreta 15:00",
    });

    const response = await preview(tokenA, {
      text: "Pregunta secreta check-in",
      history: [
        { role: "user", content: "Hola" },
        { role: "assistant", content: "¡Hola!" },
      ],
    });
    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      wouldReply: boolean;
      tier: number;
      reply: string;
      answerType: string;
      language: string;
      usedKnowledgeIds: string[];
      sources: Array<{ id: string; status: string }>;
      context: Record<string, unknown>;
    };
    expect(body).toMatchObject({
      wouldReply: true,
      tier: 1,
      reply: "Respuesta secreta 15:00",
      answerType: "knowledge",
      language: "es",
      usedKnowledgeIds: [kPubA, kDraftA, kPubB, kArchA],
      context: {
        configSource: "draft",
        configVersion: 2,
        knowledgePublished: 1,
        knowledgeDraft: 1,
      },
    });
    expect(body.sources).toEqual([
      expect.objectContaining({ id: kPubA, status: "published" }),
      expect.objectContaining({ id: kDraftA, status: "draft" }),
    ]);
    expect(JSON.stringify(body)).not.toContain("Pregunta secreta tenant B");
    expect(JSON.stringify(body)).not.toContain("Pregunta archivada secreta");

    expect(aiCalls).toHaveLength(1);
    const input = aiCalls[0];
    expect(input?.text).toBe("Pregunta secreta check-in");
    expect(input?.history).toEqual([
      { role: "user", content: "Hola" },
      { role: "assistant", content: "¡Hola!" },
    ]);
    expect(input?.businessName).toBe("Casa Draft A");
    expect(input?.knowledge.map((item) => item.id)).toEqual([kPubA, kDraftA]);

    expect(await tableSnapshot(tenantA)).toBe(before);
    const logs = logChunks.join("");
    expect(logs).not.toContain("Pregunta secreta check-in");
    expect(logs).not.toContain("Respuesta secreta 15:00");
  });

  it("returns wouldReply=false without calling AI when the assistant is disabled", async () => {
    const base = publishedConfigFixture();
    await db
      .update(configVersions)
      .set({
        config: {
          ...base,
          assistant: { ...base.assistant, enabled: false },
        },
      })
      .where(
        and(
          eq(configVersions.tenantId, tenantA),
          eq(configVersions.status, "draft"),
        ),
      );

    const response = await preview(tokenA, { text: "Hola" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      wouldReply: false,
      skipReason: "assistant_disabled",
      tier: null,
      reply: null,
      answerType: null,
      context: { configSource: "draft", configVersion: 2 },
    });
    expect(aiCalls).toHaveLength(0);
  });

  it("rejects an invalid draft instead of falling back to published", async () => {
    await db
      .update(configVersions)
      .set({ config: { schemaVersion: 1, business: { name: "" } } })
      .where(
        and(
          eq(configVersions.tenantId, tenantA),
          eq(configVersions.status, "draft"),
        ),
      );

    const response = await preview(tokenA, { text: "Hola" });
    expect(response.statusCode).toBe(422);
    const body = response.json() as {
      error: string;
      issues: Array<{ path: string }>;
    };
    expect(body.error).toBe("validation_failed");
    expect(body.issues.some((issue) => issue.path === "business.name")).toBe(true);
    expect(aiCalls).toHaveLength(0);
  });

  it("returns 409 when the tenant has no configuration", async () => {
    const response = await preview(tokenC, { text: "Hola" });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ error: "config_unavailable" });
  });

  it("validates text/history limits and requires auth", async () => {
    const unauth = await app.inject({
      method: "POST",
      url: "/api/assistant/preview",
      payload: { text: "Hola" },
    });
    expect(unauth.statusCode).toBe(401);

    const empty = await preview(tokenB, { text: "   " });
    expect(empty.statusCode).toBe(422);

    const tooLong = await preview(tokenB, { text: "x".repeat(2001) });
    expect(tooLong.statusCode).toBe(422);

    const tooMuchHistory = await preview(tokenB, {
      text: "Hola",
      history: Array.from({ length: 11 }, (_, index) => ({
        role: "user",
        content: `turno ${index}`,
      })),
    });
    expect(tooMuchHistory.statusCode).toBe(422);

    const tooManyHistoryChars = await preview(tokenB, {
      text: "Hola",
      history: [
        { role: "user", content: "x".repeat(2000) },
        { role: "assistant", content: "y".repeat(2000) },
        { role: "user", content: "z".repeat(10) },
      ],
    });
    expect(tooManyHistoryChars.statusCode).toBe(422);
    expect(aiCalls).toHaveLength(0);
  });

  it("maps AI failures to a controlled 502 without leaking internal detail", async () => {
    nextTurn = new Error("provider down: internal secret");
    const response = await preview(tokenB, { text: "¿A qué hora es el check-in?" });
    expect(response.statusCode).toBe(502);
    expect(response.json()).toEqual({ error: "preview_failed" });
    expect(response.body).not.toContain("internal secret");
  });

  it("rate limits per authenticated user in the same tenant and allows another user", async () => {
    const payload = { text: "Hola" };
    for (let index = 0; index < 20; index += 1) {
      const response = await preview(tokenD1, payload);
      expect(response.statusCode).toBe(200);
    }
    const limited = await preview(tokenD1, payload);
    expect(limited.statusCode).toBe(429);
    expect(limited.headers["retry-after"]).toBeDefined();
    expect(limited.json()).toMatchObject({ error: "too_many_requests" });

    const otherUser = await preview(tokenD2, payload);
    expect(otherUser.statusCode).toBe(200);
  });

  it("rejects preview with 429 when preview LLM capacity is exhausted", async () => {
    const limitedLogs: string[] = [];
    const limitedLogStream = new Writable({
      write(chunk, _encoding, callback) {
        limitedLogs.push(String(chunk));
        callback();
      },
    });
    const limitedApp = await buildApp({
      env: {
        ...env,
        LLM_CAPACITY_MAX_CONCURRENT: 2,
        LLM_CAPACITY_RESERVED_LIVE_SLOTS: 1,
        PREVIEW_LLM_MAX_CONCURRENT: 1,
        PREVIEW_LLM_MAX_PER_MINUTE: 1,
      },
      db,
      ai: fakeAi,
      wa: fakeWa,
      logStream: limitedLogStream,
    });
    await limitedApp.ready();
    try {
      const invoke = () =>
        limitedApp.inject({
          method: "POST",
          url: "/api/assistant/preview",
          headers: { authorization: `Bearer ${tokenA}` },
          payload: { text: "¿A qué hora es el check-in?" },
        });

      const first = await invoke();
      expect(first.statusCode).toBe(200);
      expect(aiCalls).toHaveLength(1);

      const second = await invoke();
      expect(second.statusCode).toBe(429);
      expect(second.headers["retry-after"]).toBeDefined();
      expect(second.json()).toMatchObject({ error: "preview_capacity_exceeded" });
      expect(aiCalls).toHaveLength(1);

      const logs = limitedLogs.join("");
      expect(logs).toContain("assistant.preview_capacity_rejected");
      expect(logs).not.toContain("¿A qué hora es el check-in?");
    } finally {
      await limitedApp.close();
    }
  });

  it("keeps preview free of writes for other tenants too", async () => {
    const before = await tableSnapshot(tenantB);
    const response = await preview(tokenB, { text: "Hola" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ tier: 0, wouldReply: true });
    expect(await tableSnapshot(tenantB)).toBe(before);
    expect(aiCalls).toHaveLength(0);
  });
});
