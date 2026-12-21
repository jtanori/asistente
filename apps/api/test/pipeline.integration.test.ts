import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { validatePublishConfig } from "@ab/config";
import {
  configVersions,
  contacts,
  conversations,
  createDb,
  messages,
  runMigrations,
  tenantChannels,
  tenants,
} from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Logger } from "../src/logger.ts";
import type { AiGateway } from "../src/services/ai-gateway.ts";
import { ConfigService } from "../src/services/config-service.ts";
import { HandoffService } from "../src/services/handoff-service.ts";
import { Notifier } from "../src/services/notifier.ts";
import { processInbound } from "../src/services/message-pipeline.ts";
import type { PipelineDeps, WaGateway } from "../src/services/pipeline-deps.ts";

const CHANNEL = "ITEST_PNID";
const SLUG = "itest-tenant";

/**
 * Runs against a real Postgres with real migrations when DATABASE_URL_TEST is
 * set; otherwise the whole suite is skipped. The WhatsApp client and the AI
 * layer are injected fakes — the database and the pipeline are real.
 */
describe.skipIf(!process.env.DATABASE_URL_TEST)("message pipeline (integration)", () => {
  let db: Db;
  let deps: PipelineDeps;
  let tenantId = "";

  const sent: Array<{ to: string; body: string }> = [];

  const logger: Logger = {
    info: () => {},
    warn: () => {},
    error: () => {},
  };

  const fakeWa: WaGateway = {
    async sendText({ to, body }) {
      sent.push({ to, body });
      return { providerMessageId: `wamid.OUT.${sent.length}.${randomUUID().slice(0, 8)}` };
    },
    async markAsRead() {},
  };

  const fakeAi: AiGateway = {
    async classify(text) {
      const english = /^(what|is|do|how|when|where|hi|hello)\b/i.test(text.trim());
      return {
        language: english ? "en" : "es",
        intent: "faq_question",
        isLead: false,
        explicitEscalation: false,
        confidence: 1,
      };
    },
    async generateReply() {
      return {
        reply: "Respuesta de prueba",
        grounded: true,
        escalate: false,
        escalationReason: null,
        usedKnowledgeIds: [],
      };
    },
  };

  async function rowsFor(providerId: string) {
    return db
      .select({ id: messages.id, status: messages.status, sender: messages.sender })
      .from(messages)
      .where(eq(messages.providerId, providerId));
  }

  async function conversationIdFor(phone: string): Promise<string> {
    const rows = await db
      .select({ id: conversations.id })
      .from(conversations)
      .innerJoin(contacts, eq(conversations.contactId, contacts.id))
      .where(and(eq(contacts.phone, phone), eq(conversations.tenantId, tenantId)))
      .limit(1);

    const row = rows[0];
    if (!row) throw new Error(`no conversation for ${phone}`);
    return row.id;
  }

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");

    db = createDb(url);
    await runMigrations(url);

    await db.delete(tenants).where(eq(tenants.slug, SLUG));

    const insertedTenants = await db
      .insert(tenants)
      .values({ name: "Integration Test Tenant", slug: SLUG })
      .returning();

    const tenant = insertedTenants[0];
    if (!tenant) throw new Error("could not create the fixture tenant");
    tenantId = tenant.id;

    await db.insert(tenantChannels).values({
      tenantId,
      phoneNumberId: CHANNEL,
      displayName: "Integration Test",
      accessTokenRef: "env:WHATSAPP_ACCESS_TOKEN",
    });

    const fixtureConfig = {
      schemaVersion: 1,
      business: {
        name: "Integration Test",
        timezone: "America/Hermosillo",
        languages: ["es", "en"],
        defaultLanguage: "es",
      },
      assistant: {
        enabled: true,
        tone: "friendly",
        fallback: "polite_decline",
        autoReplyEnabled: true,
        maxReplyLength: 900,
      },
      modules: {
        faq: true,
        leadCapture: true,
        humanHandoff: false,
        vacationRental: true,
        tours: false,
        restaurant: false,
      },
      lead: { requiredFields: ["name", "date"] },
      handoff: { enabled: false, businessHoursOnly: false },
      notifications: {},
    };

    const validated = validatePublishConfig(fixtureConfig);
    if (!validated.ok) {
      throw new Error(`fixture config is invalid: ${JSON.stringify(validated.issues)}`);
    }

    await db.insert(configVersions).values({
      tenantId,
      version: 1,
      status: "published",
      config: validated.config,
      publishedAt: new Date(),
    });

    const notifier = new Notifier({
      db,
      secret: "itest-signing-secret-0123",
      dashboardUrl: "http://localhost:3000",
      logger,
    });

    deps = {
      db,
      configService: new ConfigService(db, logger),
      handoffService: new HandoffService(db, notifier, logger),
      notifier,
      ai: fakeAi,
      wa: fakeWa,
      logger,
    };
  });

  beforeEach(() => {
    sent.length = 0;
  });

  afterAll(async () => {
    if (!db) return;
    const client = (
      db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
    ).$client;
    await client?.end({ timeout: 5 });
  });

  it("T-08: the same providerMessageId creates exactly one row and one reply", async () => {
    const inbound = {
      providerMessageId: "wamid.T08.1",
      phoneNumberId: CHANNEL,
      from: "+521555000001",
      text: "¿A qué hora es el check-in?",
      timestamp: Math.floor(Date.now() / 1000),
    };

    await processInbound(deps, inbound);
    expect(await rowsFor(inbound.providerMessageId)).toHaveLength(1);
    expect(sent).toHaveLength(1);

    await processInbound(deps, inbound);
    expect(await rowsFor(inbound.providerMessageId)).toHaveLength(1);
    expect(sent).toHaveLength(1);
  });

  it("T-06: no auto reply while a person owns the conversation", async () => {
    const phone = "+521555000002";
    const send = (n: number) =>
      processInbound(deps, {
        providerMessageId: `wamid.T06.${n}`,
        phoneNumberId: CHANNEL,
        from: phone,
        text: `¿A qué hora es el check-in? (${n})`,
        timestamp: Math.floor(Date.now() / 1000),
      });

    await send(1);
    expect(sent).toHaveLength(1);

    const conversationId = await conversationIdFor(phone);
    await deps.handoffService.takeover(tenantId, conversationId, randomUUID());

    await send(2);
    expect(await rowsFor("wamid.T06.2")).toHaveLength(1);
    expect(sent).toHaveLength(1);

    await deps.handoffService.release(tenantId, conversationId, randomUUID());

    await send(3);
    expect(await rowsFor("wamid.T06.3")).toHaveLength(1);
    expect(sent).toHaveLength(2);
  });

  it("stores the outbound reply as sent once the provider accepts it", async () => {
    await processInbound(deps, {
      providerMessageId: "wamid.OUTBOUND.1",
      phoneNumberId: CHANNEL,
      from: "+521555000003",
      text: "¿Hay Wi-Fi?",
      timestamp: Math.floor(Date.now() / 1000),
    });

    expect(sent).toHaveLength(1);

    const conversationId = await conversationIdFor("+521555000003");
    const outbound = await db
      .select({
        status: messages.status,
        sender: messages.sender,
        providerId: messages.providerId,
      })
      .from(messages)
      .where(
        and(eq(messages.conversationId, conversationId), eq(messages.direction, "outbound")),
      );

    expect(outbound).toHaveLength(1);
    expect(outbound[0]?.status).toBe("sent");
    expect(outbound[0]?.sender).toBe("assistant");
    expect(outbound[0]?.providerId).toMatch(/^wamid\.OUT\./);
  });
});
