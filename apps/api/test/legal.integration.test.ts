import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { createDb, legalContent, runMigrations, tenants, users } from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signToken } from "../src/auth.ts";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { createTenantFixture } from "./factories.ts";

const SLUG = "itest-legal";
const ROW_ID = "default";

const validContent = {
  settings: {
    entityName: "Wasistant, S.A. de C.V.",
    address: "Calle 1, Hermosillo, Sonora, 83000",
    websiteUrl: "https://wasistant.com",
    arcoEmail: "privacidad@wasistant.com",
    arcoFormUrl: "https://wasistant.com/arco",
    arcoAddress: "Calle 1, Hermosillo, Sonora, 83000",
    privacyPhone: "+521555000000",
    dpoName: "Unidad de Privacidad",
    dpoEmail: "dpo@wasistant.com",
    dpoPhone: "+521555000000",
    noticeUrl: "https://app.wasistant.com/privacy-policy",
    lastUpdated: "2026-12-22",
    internationalTransferDetails: "Estados Unidos, con cláusulas contractuales.",
  },
  documents: {
    "privacy-policy": {
      es: "Aviso de {{legal.entityName}} en {{legal.noticeUrl}}.",
      en: "Notice of {{legal.entityName}} at {{legal.noticeUrl}}.",
    },
    terms: { es: "Términos de {{legal.entityName}}.", en: null },
    "data-rights": {
      es: "Derechos ARCO de {{legal.entityName}}; contacto {{legal.dpoName}}.",
      en: null,
    },
  },
};

describe.skipIf(!process.env.DATABASE_URL_TEST)("legal content API", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let tenantId = "";
  let adminToken = "";
  let legalToken = "";
  let ownerToken = "";

  const fakeWa = {
    async sendText() {
      return { providerMessageId: "wamid.LEGAL.OUT" };
    },
    async markAsRead() {},
  };

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");

    db = createDb(url);
    await runMigrations(url);
    const env = loadEnv();

    await db.delete(legalContent).where(eq(legalContent.id, ROW_ID));
    const fixture = await createTenantFixture(db, { slug: SLUG, phoneNumberId: "LEGAL_PNID" });
    tenantId = fixture.tenantId;

    const [admin] = await db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(eq(users.id, fixture.ownerUserId));
    if (!admin) throw new Error("missing fixture owner");
    await db.update(users).set({ platformRole: "admin" }).where(eq(users.id, admin.id));

    const legalId = randomUUID();
    const staffId = randomUUID();
    await db.insert(users).values([
      {
        id: legalId,
        tenantId,
        email: `legal-${SLUG}@demo.local`,
        passwordHash: "fixture:not-used-for-login",
        fullName: "Legal Reviewer",
        role: "staff",
        platformRole: "legal",
      },
      {
        id: staffId,
        tenantId,
        email: `staff-${SLUG}@demo.local`,
        passwordHash: "fixture:not-used-for-login",
        fullName: "Tenant Staff",
        role: "staff",
        platformRole: null,
      },
    ]);

    adminToken = await signToken(
      { sub: admin.id, tid: tenantId, role: "owner" },
      env.JWT_SECRET,
    );
    legalToken = await signToken(
      { sub: legalId, tid: tenantId, role: "staff" },
      env.JWT_SECRET,
    );
    ownerToken = await signToken(
      { sub: staffId, tid: tenantId, role: "staff" },
      env.JWT_SECRET,
    );

    app = await buildApp({ env, db, wa: fakeWa });
    await app.ready();
  }, 30_000);

  afterAll(async () => {
    if (app) await app.close();
    if (db) {
      await db.delete(legalContent).where(eq(legalContent.id, ROW_ID));
      await db.delete(tenants).where(eq(tenants.slug, SLUG));
      const client = (
        db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
      ).$client;
      await client?.end({ timeout: 5 });
    }
  }, 30_000);

  it("returns 404 publicly until content exists and forbids tenant users", async () => {
    const empty = await app.inject({ method: "GET", url: "/api/public/legal" });
    expect(empty.statusCode).toBe(404);

    const forbiddenGet = await app.inject({
      method: "GET",
      url: "/api/platform/legal",
      headers: { authorization: `Bearer ${ownerToken}` },
    });
    expect(forbiddenGet.statusCode).toBe(403);

    const forbiddenPut = await app.inject({
      method: "PUT",
      url: "/api/platform/legal",
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: validContent,
    });
    expect(forbiddenPut.statusCode).toBe(403);

    const unauth = await app.inject({ method: "GET", url: "/api/platform/legal" });
    expect(unauth.statusCode).toBe(401);
  });

  it("admin saves a draft, unknown placeholders are rejected, and editing stays draft", async () => {
    const save = await app.inject({
      method: "PUT",
      url: "/api/platform/legal",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: validContent,
    });
    expect(save.statusCode).toBe(200);
    const body = save.json() as { status: string; content: unknown };
    expect(body.status).toBe("draft");
    expect(body.content).toEqual(validContent);

    const publicDraft = await app.inject({ method: "GET", url: "/api/public/legal" });
    expect(publicDraft.statusCode).toBe(200);
    expect((publicDraft.json() as { status: string }).status).toBe("draft");

    const bad = await app.inject({
      method: "PUT",
      url: "/api/platform/legal",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        documents: {
          "privacy-policy": { es: "Token desconocido {{legal.nope}}" },
        },
      },
    });
    expect(bad.statusCode).toBe(422);

    const afterBad = await app.inject({
      method: "GET",
      url: "/api/platform/legal",
      headers: { authorization: `Bearer ${adminToken}` },
    });
    const afterBody = afterBad.json() as { content: typeof validContent; status: string };
    expect(afterBody.status).toBe("draft");
    expect(afterBody.content).toEqual(validContent);
  });

  it("legal approves only when placeholders/docs are complete; admin can self-approve", async () => {
    const unresolvedSave = await app.inject({
      method: "PUT",
      url: "/api/platform/legal",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        settings: { ...validContent.settings, dpoName: "" },
      },
    });
    expect(unresolvedSave.statusCode).toBe(200);

    const blocked = await app.inject({
      method: "POST",
      url: "/api/platform/legal/approve",
      headers: { authorization: `Bearer ${legalToken}` },
      payload: {},
    });
    expect(blocked.statusCode).toBe(422);
    const blockedBody = blocked.json() as { issues: Array<{ path: string; message: string }> };
    expect(blockedBody.issues.some((issue) => issue.message.includes("dpoName"))).toBe(true);

    await app.inject({
      method: "PUT",
      url: "/api/platform/legal",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: validContent,
    });

    const approved = await app.inject({
      method: "POST",
      url: "/api/platform/legal/approve",
      headers: { authorization: `Bearer ${legalToken}` },
      payload: {},
    });
    expect(approved.statusCode).toBe(200);
    expect(approved.json()).toMatchObject({ status: "approved", approvalMode: "legal_reviewer" });

    const publicApproved = await app.inject({ method: "GET", url: "/api/public/legal" });
    expect(publicApproved.statusCode).toBe(200);
    expect(publicApproved.json()).toMatchObject({ status: "approved" });

    const editAfterApproval = await app.inject({
      method: "PUT",
      url: "/api/platform/legal",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { documents: { "privacy-policy": { es: "Cambio {{legal.entityName}}." } } },
    });
    expect(editAfterApproval.statusCode).toBe(200);
    expect(editAfterApproval.json()).toMatchObject({ status: "draft" });

    const selfApproved = await app.inject({
      method: "POST",
      url: "/api/platform/legal/approve",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {},
    });
    expect(selfApproved.statusCode).toBe(200);
    expect(selfApproved.json()).toMatchObject({ status: "approved", approvalMode: "self_approved" });
  });
});
