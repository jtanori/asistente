import { and, eq } from "drizzle-orm";
import { configVersions, createDb, runMigrations, tenants } from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { validatePublishConfig } from "@ab/config";
import { signToken } from "../src/auth.ts";
import { buildApp } from "../src/app.ts";
import { loadEnv } from "../src/env.ts";
import { publishedConfigFixture } from "./factories.ts";

/**
 * T-11: exactly one published config per tenant, even when two publishes race.
 * The publish route takes a FOR UPDATE lock on the tenant row, so the second
 * request waits, then replaces the first — last write wins, no 500.
 */
describe.skipIf(!process.env.DATABASE_URL_TEST)("config publish concurrency (T-11)", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let token = "";
  const slug = "itest-publish";

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");

    db = createDb(url);
    await runMigrations(url);
    const env = loadEnv();

    const { createTenantFixture } = await import("./factories.ts");
    const fixture = await createTenantFixture(db, { slug, phoneNumberId: "PUBLISH_PNID" });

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
      await db.delete(tenants).where(eq(tenants.slug, slug));
      const client = (
        db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
      ).$client;
      await client?.end({ timeout: 5 });
    }
  });

  it("keeps exactly one published row when two publishes run in parallel", async () => {
    const base = publishedConfigFixture();
    const configA = { ...base, assistant: { ...base.assistant, maxReplyLength: 700 } };
    const configB = { ...base, retentionDays: 30 };

    const publish = (config: unknown) =>
      app.inject({
        method: "POST",
        url: "/api/settings/publish",
        headers: { authorization: `Bearer ${token}` },
        payload: { config },
      });

    const [first, second] = await Promise.all([publish(configA), publish(configB)]);

    // no 500s: the loser of the race loses cleanly
    expect(first.statusCode, first.body).toBe(200);
    expect(second.statusCode, second.body).toBe(200);

    const fixture = await db
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.slug, slug))
      .limit(1);
    const tenantId = fixture[0]?.id;
    expect(tenantId).toBeDefined();

    const published = await db
      .select({ version: configVersions.version, config: configVersions.config })
      .from(configVersions)
      .where(
        and(eq(configVersions.tenantId, tenantId as string), eq(configVersions.status, "published")),
      );

    expect(published).toHaveLength(1);

    // Last write wins: the surviving row is whichever publish committed second.
    // Compared against the *validated* forms — the API stores what
    // validatePublishConfig returns (defaults applied), not the raw input.
    const storedA = validatePublishConfig(configA);
    const storedB = validatePublishConfig(configB);
    expect(storedA.ok).toBe(true);
    expect(storedB.ok).toBe(true);
    // jsonb does not preserve key order, so compare structurally.
    const expected = [storedA, storedB]
      .filter((result) => result.ok)
      .map((result) => result.config);
    expect(expected).toContainEqual(published[0]?.config);
    expect(published[0]?.version).toBeGreaterThanOrEqual(2);
  });
});

/**
 * #201: enabling handoff is a coherent draft/publish flow. Draft saves stay
 * permissive (draft rules), publish enforces the two dependencies
 * (modules.humanHandoff, handoff.notifyWebhookUrl), and a complete handoff
 * config publishes cleanly. Server validation is the source of truth.
 */
describe.skipIf(!process.env.DATABASE_URL_TEST)(
  "handoff enablement publish flow (#201)",
  () => {
    let db: Db;
    let app: Awaited<ReturnType<typeof buildApp>>;
    let token = "";
    const slug = "itest-handoff";

    beforeAll(async () => {
      const url = process.env.DATABASE_URL_TEST;
      if (!url) throw new Error("DATABASE_URL_TEST is not set");

      db = createDb(url);
      await runMigrations(url);
      const env = loadEnv();

      const { createTenantFixture } = await import("./factories.ts");
      const fixture = await createTenantFixture(db, {
        slug,
        phoneNumberId: "HANDOFF_PNID",
      });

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
        await db.delete(tenants).where(eq(tenants.slug, slug));
        const client = (
          db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
        ).$client;
        await client?.end({ timeout: 5 });
      }
    });

    function handoffConfig(overrides: {
      handoff?: Record<string, unknown>;
      modules?: Record<string, unknown>;
      fallback?: string;
    }) {
      const base = publishedConfigFixture();
      return {
        ...base,
        assistant: { ...base.assistant, fallback: overrides.fallback ?? base.assistant.fallback },
        modules: { ...base.modules, ...overrides.modules },
        handoff: { ...base.handoff, ...overrides.handoff },
      };
    }

    const putDraft = (config: unknown) =>
      app.inject({
        method: "PUT",
        url: "/api/settings/draft",
        headers: { authorization: `Bearer ${token}` },
        payload: { config },
      });

    const postPublish = (config: unknown) =>
      app.inject({
        method: "POST",
        url: "/api/settings/publish",
        headers: { authorization: `Bearer ${token}` },
        payload: { config },
      });

    it("saves a draft with handoff enabled but the webhook still missing", async () => {
      const draft = await putDraft(
        handoffConfig({ handoff: { enabled: true, businessHoursOnly: false } }),
      );
      expect(draft.statusCode, draft.body).toBe(200);
      expect(draft.json()).toMatchObject({ ok: true });
    });

    it("rejects publish when handoff is enabled without module and webhook", async () => {
      const publish = await postPublish(
        handoffConfig({ handoff: { enabled: true, businessHoursOnly: false } }),
      );
      expect(publish.statusCode).toBe(422);
      const issues = publish.json().issues as Array<{ path: string; message: string }>;
      expect(issues.map((issue) => issue.path).sort()).toEqual([
        "handoff.notifyWebhookUrl",
        "modules.humanHandoff",
      ]);
    });

    it("rejects publish when the module is off even if the webhook is set", async () => {
      const publish = await postPublish(
        handoffConfig({
          handoff: {
            enabled: true,
            businessHoursOnly: false,
            notifyWebhookUrl: "https://hooks.example.com/handoff",
          },
          modules: { humanHandoff: false },
        }),
      );
      expect(publish.statusCode).toBe(422);
      const issues = publish.json().issues as Array<{ path: string }>;
      expect(issues.map((issue) => issue.path)).toEqual(["modules.humanHandoff"]);
    });

    it("rejects publish when fallback is human_handoff but handoff is off", async () => {
      const publish = await postPublish(
        handoffConfig({ fallback: "human_handoff" }),
      );
      expect(publish.statusCode).toBe(422);
      const issues = publish.json().issues as Array<{ path: string }>;
      expect(issues.map((issue) => issue.path)).toEqual(["assistant.fallback"]);
    });

    it("publishes a complete handoff configuration", async () => {
      const publish = await postPublish(
        handoffConfig({
          fallback: "human_handoff",
          handoff: {
            enabled: true,
            businessHoursOnly: false,
            notifyWebhookUrl: "https://hooks.example.com/handoff",
          },
          modules: { humanHandoff: true },
        }),
      );
      expect(publish.statusCode, publish.body).toBe(200);
      expect(publish.json()).toMatchObject({ ok: true });

      const stored = await db
        .select({ config: configVersions.config })
        .from(configVersions)
        .where(and(eq(configVersions.tenantId, (await tenantId()) as string), eq(configVersions.status, "published")));
      const storedConfig = stored[0]?.config as Record<string, unknown>;
      const storedHandoff = storedConfig.handoff as Record<string, unknown>;
      expect(storedHandoff.enabled).toBe(true);
      expect(storedHandoff.notifyWebhookUrl).toBe(
        "https://hooks.example.com/handoff",
      );
    });

    async function tenantId(): Promise<string | undefined> {
      const rows = await db
        .select({ id: tenants.id })
        .from(tenants)
        .where(eq(tenants.slug, slug))
        .limit(1);
      return rows[0]?.id;
    }
  },
);
