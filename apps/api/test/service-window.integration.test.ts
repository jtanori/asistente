import { eq } from "drizzle-orm";
import { conversations, createDb, runMigrations, tenants } from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signToken } from "../src/auth.ts";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import {
  countMessages,
  createContact,
  createInboundMessage,
  createOpenConversation,
  createTenantFixture,
} from "./factories.ts";

const HOUR_MS = 60 * 60 * 1000;

/** C2: staff sends outside WhatsApp's 24h window must be refused up front. */
describe.skipIf(!process.env.DATABASE_URL_TEST)("24-hour service window", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let token = "";
  const slug = "itest-window";
  let outsideConversation = "";
  let freshConversation = "";
  const sent: string[] = [];

  const fakeWa = {
    async sendText({ body }: { to: string; body: string }) {
      sent.push(body);
      return { providerMessageId: `wamid.OUT.${sent.length}` };
    },
    async markAsRead() {},
  };

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");

    db = createDb(url);
    await runMigrations(url);
    const env = loadEnv();

    const fixture = await createTenantFixture(db, { slug, phoneNumberId: "WINDOW_PNID" });

    // Conversation A: last inbound 25 hours ago → outside the window.
    const contactA = await createContact(db, fixture.tenantId, "+521555000901");
    const conversationA = await createOpenConversation(db, fixture.tenantId, contactA.id);
    outsideConversation = conversationA.id;
    await db
      .update(conversations)
      .set({ owner: "human_owned" })
      .where(eq(conversations.id, conversationA.id));
    await createInboundMessage(db, {
      tenantId: fixture.tenantId,
      conversationId: conversationA.id,
      providerId: "wamid.WINDOW.OUTSIDE",
      body: "Hola, quería preguntar por la casa.",
      createdAt: new Date(Date.now() - 25 * HOUR_MS),
    });

    // Conversation B: fresh inbound → inside the window.
    const contactB = await createContact(db, fixture.tenantId, "+521555000902");
    const conversationB = await createOpenConversation(db, fixture.tenantId, contactB.id);
    freshConversation = conversationB.id;
    await db
      .update(conversations)
      .set({ owner: "human_owned" })
      .where(eq(conversations.id, conversationB.id));
    await createInboundMessage(db, {
      tenantId: fixture.tenantId,
      conversationId: conversationB.id,
      providerId: "wamid.WINDOW.FRESH",
      body: "¿Sigue disponible la casa?",
      createdAt: new Date(Date.now() - 2 * HOUR_MS),
    });

    token = await signToken(
      { sub: fixture.ownerUserId, tid: fixture.tenantId, role: "owner" },
      env.JWT_SECRET,
    );

    app = await buildApp({ env, db, wa: fakeWa });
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

  it("refuses a staff send 25h after the last inbound, with no outbound row", async () => {
    sent.length = 0;

    const response = await app.inject({
      method: "POST",
      url: `/api/conversations/${outsideConversation}/messages`,
      headers: { authorization: `Bearer ${token}` },
      payload: { text: "Le escribo sobre su reserva" },
    });

    expect(response.statusCode).toBe(409);
    const body = response.json() as { error?: string; message?: string; messageEn?: string };
    expect(body.error).toBe("outside_service_window");
    expect(body.message).toContain("24 horas");
    expect(body.messageEn).toContain("24 hours");

    expect(await countMessages(db, outsideConversation, "outbound")).toBe(0);
    expect(sent).toHaveLength(0);
  });

  it("allows a staff send while the window is open", async () => {
    sent.length = 0;

    const response = await app.inject({
      method: "POST",
      url: `/api/conversations/${freshConversation}/messages`,
      headers: { authorization: `Bearer ${token}` },
      payload: { text: "Sí, sigue disponible" },
    });

    expect(response.statusCode).toBe(200);
    expect(await countMessages(db, freshConversation, "outbound")).toBe(1);
    expect(sent).toHaveLength(1);
  });
});
