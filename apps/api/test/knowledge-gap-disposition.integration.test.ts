import { and, eq } from "drizzle-orm";
import {
  auditLogs,
  createDb,
  events,
  knowledgeGapDispositions,
  knowledgeItems,
  runMigrations,
  tenants,
} from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signToken } from "../src/auth.ts";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { knowledgeGapKey } from "../src/services/knowledge-gap-disposition.ts";
import { createTenantFixture } from "./factories.ts";

const SLUG = "itest-gap-disp";
const OTHER_SLUG = "itest-gap-disp-other";

describe.skipIf(!process.env.DATABASE_URL_TEST)("knowledge gap dispositions API", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let token = "";
  let otherToken = "";
  let tenantId = "";
  let otherTenantId = "";
  let ownerUserId = "";

  let publishedEsId = "";
  let publishedEnId = "";
  let draftEsId = "";
  let archivedEsId = "";
  let otherPublishedId = "";

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");

    db = createDb(url);
    await runMigrations(url);
    const env = loadEnv();

    const fixture = await createTenantFixture(db, { slug: SLUG, phoneNumberId: "GAPDISP_PNID" });
    tenantId = fixture.tenantId;
    ownerUserId = fixture.ownerUserId;
    const other = await createTenantFixture(db, {
      slug: OTHER_SLUG,
      phoneNumberId: "GAPDISP_OTHER_PNID",
    });
    otherTenantId = other.tenantId;

    const knowledgeRows = await db
      .insert(knowledgeItems)
      .values([
        {
          tenantId,
          locale: "es",
          category: "Precios",
          question: "¿Cuánto cuesta?",
          answer: "Depende del servicio.",
          status: "published",
        },
        {
          tenantId,
          locale: "en",
          category: "Pricing",
          question: "How much is it?",
          answer: "It depends on the service.",
          status: "published",
        },
        {
          tenantId,
          locale: "es",
          category: "Precios",
          question: "Borrador de precio",
          answer: "Borrador.",
          status: "draft",
        },
        {
          tenantId,
          locale: "es",
          category: "Precios",
          question: "Precio archivado",
          answer: "Archivado.",
          status: "archived",
        },
        {
          tenantId: otherTenantId,
          locale: "es",
          category: "Precios",
          question: "¿Cuánto cuesta?",
          answer: "Otro tenant.",
          status: "published",
        },
      ])
      .returning({ id: knowledgeItems.id, question: knowledgeItems.question });
    publishedEsId = knowledgeRows[0]!.id;
    publishedEnId = knowledgeRows[1]!.id;
    draftEsId = knowledgeRows[2]!.id;
    archivedEsId = knowledgeRows[3]!.id;
    otherPublishedId = knowledgeRows[4]!.id;

    const now = Date.now();
    await db.insert(events).values([
      {
        tenantId,
        eventKey: "knowledge.gap:disp-es-1",
        type: "knowledge.gap",
        payload: {
          question: "¿Cuánto cuesta?",
          normalizedQuestion: "cuanto cuesta",
          locale: "es",
          reason: "knowledge_gap",
        },
        occurredAt: new Date(now - 3 * 60 * 60 * 1000),
      },
      {
        tenantId,
        eventKey: "knowledge.gap:disp-es-2",
        type: "knowledge.gap",
        payload: {
          question: "cuanto cuesta",
          normalizedQuestion: "cuanto cuesta",
          locale: "es",
          reason: "knowledge_gap",
        },
        occurredAt: new Date(now - 2 * 60 * 60 * 1000),
      },
      {
        tenantId,
        eventKey: "knowledge.gap:disp-en",
        type: "knowledge.gap",
        payload: {
          question: "How much is it?",
          normalizedQuestion: "how much is it",
          locale: "en",
          reason: "knowledge_gap",
        },
        occurredAt: new Date(now - 60 * 60 * 1000),
      },
      {
        tenantId,
        eventKey: "knowledge.gap:disp-null",
        type: "knowledge.gap",
        payload: {
          question: "Pregunta sin idioma",
          normalizedQuestion: "pregunta sin idioma",
          reason: "knowledge_gap",
        },
        occurredAt: new Date(now - 30 * 60 * 1000),
      },
      {
        tenantId: otherTenantId,
        eventKey: "knowledge.gap:disp-other",
        type: "knowledge.gap",
        payload: {
          question: "¿Cuánto cuesta?",
          normalizedQuestion: "cuanto cuesta",
          locale: "es",
          reason: "knowledge_gap",
        },
        occurredAt: new Date(now - 30 * 60 * 1000),
      },
    ]);

    token = await signToken(
      { sub: ownerUserId, tid: tenantId, role: "owner" },
      env.JWT_SECRET,
    );
    otherToken = await signToken(
      { sub: other.ownerUserId, tid: otherTenantId, role: "owner" },
      env.JWT_SECRET,
    );

    app = await buildApp({ env, db });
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

  async function patchDisposition(
    body: Record<string, unknown>,
    authToken = token,
  ) {
    return app.inject({
      method: "PATCH",
      url: "/api/knowledge-gaps/disposition",
      headers: { authorization: `Bearer ${authToken}` },
      payload: body,
    });
  }

  async function getGaps(authToken = token, days = 30) {
    const response = await app.inject({
      method: "GET",
      url: `/api/knowledge-gaps?days=${days}`,
      headers: { authorization: `Bearer ${authToken}` },
    });
    expect(response.statusCode).toBe(200);
    return (
      response.json() as {
        gaps: Array<{
          normalizedQuestion: string | null;
          sampleQuestion: string | null;
          locale: string | null;
          count: number;
          lastSeen: string | null;
        }>;
      }
    ).gaps;
  }

  it("returns open gaps for the authenticated tenant only", async () => {
    const gaps = await getGaps();
    expect(gaps).toHaveLength(3);
    expect(gaps.find((gap) => gap.normalizedQuestion === "cuanto cuesta")?.count).toBe(2);
    expect(gaps.some((gap) => gap.locale === "en")).toBe(true);
    expect(gaps.some((gap) => gap.locale === null)).toBe(true);

    const otherGaps = await getGaps(otherToken);
    expect(otherGaps).toHaveLength(1);
    expect(otherGaps[0]?.normalizedQuestion).toBe("cuanto cuesta");
  }, 15_000);

  it("resolves a gap, hides it from open list/summary, audits without PII, reopens on a newer event and updates on dismiss", async () => {
    const response = await patchDisposition({
      normalizedQuestion: "¿Cuánto cuesta?",
      locale: "es",
      disposition: "resolved",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true, disposition: "resolved" });

    const key = knowledgeGapKey("cuanto cuesta", "es");
    const rows = await db
      .select()
      .from(knowledgeGapDispositions)
      .where(
        and(
          eq(knowledgeGapDispositions.tenantId, tenantId),
          eq(knowledgeGapDispositions.gapKey, key),
        ),
      );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      status: "resolved",
      locale: "es",
      knowledgeItemId: null,
      resolvedBy: ownerUserId,
    });
    const firstResolvedAt = rows[0]!.resolvedAt;

    const auditRows = await db
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.tenantId, tenantId),
          eq(auditLogs.action, "knowledge_gap.resolved"),
        ),
      );
    expect(auditRows).toHaveLength(1);
    expect(auditRows[0]).toMatchObject({
      entityType: "knowledge_gap",
      entityId: key,
      actorUserId: ownerUserId,
      details: { disposition: "resolved", locale: "es" },
    });
    expect(JSON.stringify(auditRows[0]?.details)).not.toContain("cuesta");

    let gaps = await getGaps();
    expect(gaps.some((gap) => gap.normalizedQuestion === "cuanto cuesta" && gap.locale === "es")).toBe(
      false,
    );
    expect(gaps).toHaveLength(2);

    const summary = await app.inject({
      method: "GET",
      url: "/api/dashboard/summary",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(summary.statusCode).toBe(200);
    expect((summary.json() as { knowledgeGaps: number }).knowledgeGaps).toBe(2);

    await db.insert(events).values({
      tenantId,
      eventKey: "knowledge.gap:disp-es-3",
      type: "knowledge.gap",
      payload: {
        question: "¿Cuál es el precio?",
        normalizedQuestion: "cuanto cuesta",
        locale: "es",
        reason: "knowledge_gap",
      },
      occurredAt: new Date(firstResolvedAt.getTime() + 50),
    });

    gaps = await getGaps();
    const reopened = gaps.find(
      (gap) => gap.normalizedQuestion === "cuanto cuesta" && gap.locale === "es",
    );
    expect(reopened?.count).toBe(3);

    const summaryAfterReopen = await app.inject({
      method: "GET",
      url: "/api/dashboard/summary",
      headers: { authorization: `Bearer ${token}` },
    });
    expect((summaryAfterReopen.json() as { knowledgeGaps: number }).knowledgeGaps).toBe(3);

    await new Promise((resolve) => setTimeout(resolve, 120));
    const dismissed = await patchDisposition({
      normalizedQuestion: "cuanto cuesta",
      locale: "es",
      disposition: "dismissed",
    });
    expect(dismissed.statusCode).toBe(200);
    expect(dismissed.json()).toEqual({ ok: true, disposition: "dismissed" });

    const updatedRows = await db
      .select()
      .from(knowledgeGapDispositions)
      .where(
        and(
          eq(knowledgeGapDispositions.tenantId, tenantId),
          eq(knowledgeGapDispositions.gapKey, key),
        ),
      );
    expect(updatedRows).toHaveLength(1);
    expect(updatedRows[0]?.status).toBe("dismissed");
    expect(updatedRows[0]!.resolvedAt.getTime()).toBeGreaterThan(
      firstResolvedAt.getTime(),
    );
    gaps = await getGaps();
    expect(gaps.some((gap) => gap.normalizedQuestion === "cuanto cuesta" && gap.locale === "es")).toBe(
      false,
    );
  }, 15_000);

  it("rejects invalid dispositions and link targets without cross-tenant leaks", async () => {
    const invalidBodies: Array<{ body: unknown; expected: number }> = [
      {
        body: {
          normalizedQuestion: "pregunta invalida",
          locale: "es",
          disposition: "linked",
        },
        expected: 422,
      },
      {
        body: {
          normalizedQuestion: "pregunta invalida",
          locale: "es",
          disposition: "resolved",
          knowledgeItemId: publishedEsId,
        },
        expected: 422,
      },
      {
        body: {
          normalizedQuestion: "pregunta invalida",
          locale: "es",
          disposition: "linked",
          knowledgeItemId: draftEsId,
        },
        expected: 422,
      },
      {
        body: {
          normalizedQuestion: "pregunta invalida",
          locale: "es",
          disposition: "linked",
          knowledgeItemId: archivedEsId,
        },
        expected: 422,
      },
      {
        body: {
          normalizedQuestion: "pregunta invalida",
          locale: "es",
          disposition: "linked",
          knowledgeItemId: publishedEnId,
        },
        expected: 422,
      },
      {
        body: {
          normalizedQuestion: "pregunta invalida",
          locale: "es",
          disposition: "linked",
          knowledgeItemId: otherPublishedId,
        },
        expected: 404,
      },
      {
        body: {
          normalizedQuestion: "pregunta invalida",
          locale: "es",
          disposition: "linked",
          knowledgeItemId: "00000000-0000-4000-8000-000000000000",
        },
        expected: 404,
      },
      {
        body: {
          normalizedQuestion: "???",
          locale: "es",
          disposition: "resolved",
        },
        expected: 422,
      },
      {
        body: {
          normalizedQuestion: "pregunta invalida",
          locale: "fr",
          disposition: "resolved",
        },
        expected: 422,
      },
      {
        body: { normalizedQuestion: "pregunta invalida", disposition: "resolved" },
        expected: 422,
      },
    ];

    for (const entry of invalidBodies) {
      const response = await patchDisposition(
        entry.body as Record<string, unknown>,
      );
      expect(response.statusCode).toBe(entry.expected);
    }

    const unauthorized = await app.inject({
      method: "PATCH",
      url: "/api/knowledge-gaps/disposition",
      payload: {
        normalizedQuestion: "cuanto cuesta",
        locale: "es",
        disposition: "resolved",
      },
    });
    expect(unauthorized.statusCode).toBe(401);

    const rows = await db
      .select()
      .from(knowledgeGapDispositions)
      .where(
        and(
          eq(knowledgeGapDispositions.tenantId, tenantId),
          eq(knowledgeGapDispositions.gapKey, knowledgeGapKey("pregunta invalida", "es")),
        ),
      );
    expect(rows).toEqual([]);
  }, 15_000);

  it("links published same-locale FAQs and allows null-locale gaps to any published same-tenant FAQ", async () => {
    const linkedEn = await patchDisposition({
      normalizedQuestion: "How much is it?",
      locale: "en",
      disposition: "linked",
      knowledgeItemId: publishedEnId,
    });
    expect(linkedEn.statusCode).toBe(200);
    expect(linkedEn.json()).toEqual({
      ok: true,
      disposition: "linked",
      linkedKnowledgeItemId: publishedEnId,
    });

    const linkedNull = await patchDisposition({
      normalizedQuestion: "Pregunta sin idioma",
      locale: null,
      disposition: "linked",
      knowledgeItemId: publishedEsId,
    });
    expect(linkedNull.statusCode).toBe(200);
    expect(linkedNull.json()).toEqual({
      ok: true,
      disposition: "linked",
      linkedKnowledgeItemId: publishedEsId,
    });

    const enKey = knowledgeGapKey("how much is it", "en");
    const nullKey = knowledgeGapKey("pregunta sin idioma", null);
    const stored = await db
      .select()
      .from(knowledgeGapDispositions)
      .where(eq(knowledgeGapDispositions.tenantId, tenantId));
    expect(stored.find((row) => row.gapKey === enKey)).toMatchObject({
      status: "linked",
      locale: "en",
      knowledgeItemId: publishedEnId,
    });
    expect(stored.find((row) => row.gapKey === nullKey)).toMatchObject({
      status: "linked",
      locale: null,
      knowledgeItemId: publishedEsId,
    });

    const linkedAudit = await db
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.tenantId, tenantId),
          eq(auditLogs.action, "knowledge_gap.linked"),
        ),
      );
    expect(linkedAudit.length).toBeGreaterThanOrEqual(2);
    for (const row of linkedAudit) {
      expect(row.entityType).toBe("knowledge_gap");
      expect(row.entityId).toMatch(/^[0-9a-f]{64}$/);
      expect(JSON.stringify(row.details)).not.toContain("idioma");
      expect(JSON.stringify(row.details)).not.toContain("how much");
    }

    const gaps = await getGaps();
    expect(gaps).toEqual([]);
  }, 15_000);

  it("accepts stored normalized gap identities longer than 500 characters", async () => {
    const longQuestion = `pregunta muy larga ${"palabra ".repeat(80)}`.trim();
    expect(longQuestion.length).toBeGreaterThan(500);
    await db.insert(events).values({
      tenantId,
      eventKey: "knowledge.gap:disp-long",
      type: "knowledge.gap",
      payload: {
        question: longQuestion,
        normalizedQuestion: longQuestion,
        locale: "es",
        reason: "knowledge_gap",
      },
      occurredAt: new Date(),
    });

    const gaps = await getGaps();
    expect(gaps.some((gap) => gap.normalizedQuestion === longQuestion)).toBe(true);
    const response = await patchDisposition({
      normalizedQuestion: longQuestion,
      locale: "es",
      disposition: "dismissed",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true, disposition: "dismissed" });
    const after = await getGaps();
    expect(after.some((gap) => gap.normalizedQuestion === longQuestion)).toBe(false);
  }, 15_000);

  it("does not move a stored resolved_at cutoff backward", async () => {
    const key = knowledgeGapKey("future guard", "es");
    const future = new Date(Date.now() + 60_000);
    await db.insert(knowledgeGapDispositions).values({
      tenantId,
      gapKey: key,
      locale: "es",
      status: "resolved",
      resolvedBy: ownerUserId,
      resolvedAt: future,
      updatedAt: future,
    });
    const response = await patchDisposition({
      normalizedQuestion: "future guard",
      locale: "es",
      disposition: "dismissed",
    });
    expect(response.statusCode).toBe(200);
    const rows = await db
      .select()
      .from(knowledgeGapDispositions)
      .where(
        and(
          eq(knowledgeGapDispositions.tenantId, tenantId),
          eq(knowledgeGapDispositions.gapKey, key),
        ),
      );
    expect(rows[0]?.status).toBe("resolved");
    expect(rows[0]?.resolvedAt.getTime()).toBe(future.getTime());
  }, 15_000);

  it("keeps another tenant's disposition isolated", async () => {
    const response = await patchDisposition(
      {
        normalizedQuestion: "cuanto cuesta",
        locale: "es",
        disposition: "resolved",
      },
      otherToken,
    );
    expect(response.statusCode).toBe(200);
    expect(await getGaps(otherToken)).toEqual([]);

    const otherRows = await db
      .select()
      .from(knowledgeGapDispositions)
      .where(eq(knowledgeGapDispositions.tenantId, otherTenantId));
    expect(otherRows).toHaveLength(1);
    expect(otherRows[0]?.gapKey).toBe(knowledgeGapKey("cuanto cuesta", "es"));

    const tenantRows = await db
      .select()
      .from(knowledgeGapDispositions)
      .where(eq(knowledgeGapDispositions.tenantId, tenantId));
    expect(tenantRows.some((row) => row.gapKey === knowledgeGapKey("cuanto cuesta", "es"))).toBe(
      true,
    );
  }, 15_000);
});
