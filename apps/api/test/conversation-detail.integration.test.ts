import { eq } from "drizzle-orm";
import { createDb, messages, runMigrations, tenants } from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { signToken } from "../src/auth.ts";
import {
  createContact,
  createOpenConversation,
  createTenantFixture,
} from "./factories.ts";

const SLUG = "itest-conversation-detail";
const CHANNEL = "DETAIL_PNID";
const TOTAL_MESSAGES = 205;
const PAGE_SIZE = 200;

describe.skipIf(!process.env.DATABASE_URL_TEST)(
  "GET /api/conversations/:id recent messages",
  () => {
    let db: Db;
    let app: Awaited<ReturnType<typeof buildApp>>;
    let token = "";
    let conversationId = "";

    beforeAll(async () => {
      const url = process.env.DATABASE_URL_TEST;
      if (!url) throw new Error("DATABASE_URL_TEST is not set");
      db = createDb(url);
      await runMigrations(url);

      const fixture = await createTenantFixture(db, { slug: SLUG, phoneNumberId: CHANNEL });
      const contact = await createContact(db, fixture.tenantId, "+521555001234", "Long Thread");
      const conversation = await createOpenConversation(db, fixture.tenantId, contact.id);
      conversationId = conversation.id;

      const base = Date.now() - TOTAL_MESSAGES * 1000;
      const rows = Array.from({ length: TOTAL_MESSAGES }, (_, index) => ({
        tenantId: fixture.tenantId,
        conversationId,
        providerId: `wamid.DETAIL.${index}`,
        direction: "inbound" as const,
        sender: "customer" as const,
        status: "received" as const,
        body: `message-${index}`,
        createdAt: new Date(base + index * 1000),
      }));
      await db.insert(messages).values(rows);

      const env = loadEnv();
      token = await signToken(
        { sub: fixture.ownerUserId, tid: fixture.tenantId, role: "owner" },
        env.JWT_SECRET,
      );
      app = await buildApp({ env, db });
      await app.ready();
    });

    afterAll(async () => {
      if (app) await app.close();
      if (db) {
        await db.delete(tenants).where(eq(tenants.slug, SLUG));
        const client = (
          db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
        ).$client;
        await client?.end({ timeout: 5 });
      }
    });

    it("returns the newest 200 messages in chronological order", async () => {
      const response = await app.inject({
        method: "GET",
        url: `/api/conversations/${conversationId}`,
        headers: { authorization: `Bearer ${token}` },
      });

      expect(response.statusCode).toBe(200);
      const body = response.json() as { messages: Array<{ body: string }> };
      expect(body.messages).toHaveLength(PAGE_SIZE);
      expect(body.messages[0]?.body).toBe(`message-${TOTAL_MESSAGES - PAGE_SIZE}`);
      expect(body.messages[PAGE_SIZE - 1]?.body).toBe(
        `message-${TOTAL_MESSAGES - 1}`,
      );
    });
  },
);
