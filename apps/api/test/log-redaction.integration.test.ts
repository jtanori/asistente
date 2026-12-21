import { createHmac } from "node:crypto";
import { Writable } from "node:stream";
import { eq } from "drizzle-orm";
import { createDb, runMigrations, tenants } from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { createTenantFixture } from "./factories.ts";

/**
 * H1 / T-12: nothing sensitive may reach the logs — not the customer phone,
 * not the JWT, not the app secret, not a password.
 */
describe.skipIf(!process.env.DATABASE_URL_TEST)("log redaction", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let env: ReturnType<typeof loadEnv>;
  const chunks: string[] = [];
  const slug = "itest-logs";
  const CUSTOMER_PHONE = "+521555000123";
  const LOGIN_PASSWORD = "clave-de-prueba-2026";

  const stream = new Writable({
    write(chunk, _encoding, callback) {
      chunks.push(String(chunk));
      callback();
    },
  });

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");

    db = createDb(url);
    await runMigrations(url);
    env = loadEnv();

    await createTenantFixture(db, {
      slug,
      phoneNumberId: "LOGS_PNID",
      password: LOGIN_PASSWORD,
    });

    app = await buildApp({ env, db, logStream: stream });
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

  it("never writes secrets or the customer phone while serving a webhook and a login", async () => {
    const payload = JSON.stringify({
      object: "whatsapp_business_account",
      entry: [
        {
          id: "LOGS_WABA",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: { display_phone_number: "526381002233", phone_number_id: "LOGS_PNID" },
                contacts: [{ profile: { name: "Cliente Log" }, wa_id: CUSTOMER_PHONE }],
                messages: [
                  {
                    from: CUSTOMER_PHONE,
                    id: "wamid.LOGS.1",
                    timestamp: String(Math.floor(Date.now() / 1000)),
                    type: "text",
                    text: { body: "¿Hay Wi-Fi?" },
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    const signature = `sha256=${createHmac("sha256", env.META_APP_SECRET).update(payload).digest("hex")}`;

    const webhook = await app.inject({
      method: "POST",
      url: "/webhooks/whatsapp",
      headers: { "content-type": "application/json", "x-hub-signature-256": signature },
      payload,
    });
    expect(webhook.statusCode).toBe(200);

    const login = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: "owner-itest-logs@demo.local", password: LOGIN_PASSWORD },
    });
    expect(login.statusCode).toBe(200);

    // let the async processing finish so its stage lines are captured too
    await new Promise((resolve) => setTimeout(resolve, 750));

    const logText = chunks.join("");

    expect(logText).toContain("inbound.received");
    expect(logText).not.toContain(CUSTOMER_PHONE);
    expect(logText).not.toContain(LOGIN_PASSWORD);
    expect(logText).not.toContain(env.JWT_SECRET);
    expect(logText).not.toContain(env.META_APP_SECRET);
    expect(logText).not.toContain(env.WHATSAPP_ACCESS_TOKEN);
    expect(logText).not.toContain(login.json().token);
  });
});
