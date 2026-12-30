import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { validatePublishConfig } from "@ab/config";
import {
  configVersions,
  contacts,
  conversations,
  createDb,
  events,
  handoffs,
  knowledgeItems,
  leads,
  messages,
  runMigrations,
  tenantChannels,
  tenants,
} from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  DECLINE_NO_HANDOFF,
  FALLBACK_NO_HANDOFF,
  HANDOFF_NOTICE,
  SAFETY_HANDOFF_NOTICE,
  SAFETY_NO_HANDOFF_NOTICE,
} from "../src/copy.ts";
import type { Logger } from "../src/logger.ts";
import type { AiGateway } from "../src/services/ai-gateway.ts";
import type { GenerateTurnInput, TurnResult } from "@ab/ai";
import { ConfigService } from "../src/services/config-service.ts";
import { HandoffService } from "../src/services/handoff-service.ts";
import { Notifier } from "../src/services/notifier.ts";
import { processInbound } from "../src/services/message-pipeline.ts";
import type { PipelineDeps, WaGateway } from "../src/services/pipeline-deps.ts";
import {
  PreviewCapacityError,
  createLlmCapacityGuard,
} from "../src/services/llm-capacity.ts";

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
  const readCalls: Array<{ messageId: string; typingIndicator?: boolean }> = [];
  const turnInputs: GenerateTurnInput[] = [];
  let turnOverride: Partial<TurnResult> | null = null;
  let turnError: Error | null = null;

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
    async markAsRead(input) {
      readCalls.push({
        messageId: input.messageId,
        ...(input.typingIndicator !== undefined ? { typingIndicator: input.typingIndicator } : {}),
      });
    },
  };

  const fakeAi: AiGateway = {
    async generateTurn(input) {
      turnInputs.push(input);
      if (turnError) throw turnError;
      const english = /^(what|is|do|how|when|where|hi|hello)\b/i.test(input.text.trim());
      return {
        language: english ? "en" : "es",
        intent: "faq_question",
        explicitEscalation: false,
        isLead: false,
        lead: null,
        answerType: "knowledge",
        needsHuman: false,
        handoffReason: null,
        usedKnowledgeIds: [],
        reply: "Respuesta de prueba",
        ...turnOverride,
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
    readCalls.length = 0;
    turnInputs.length = 0;
    turnOverride = null;
    turnError = null;
    deps.llmCapacity = undefined;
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
    expect(readCalls.some((c) => c.messageId === "wamid.T06.1" && c.typingIndicator === true)).toBe(
      true,
    );

    const conversationId = await conversationIdFor(phone);
    await deps.handoffService.takeover(tenantId, conversationId, randomUUID());

    await send(2);
    expect(await rowsFor("wamid.T06.2")).toHaveLength(1);
    expect(sent).toHaveLength(1);
    expect(readCalls.some((c) => c.messageId === "wamid.T06.2" && c.typingIndicator === true)).toBe(
      false,
    );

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

  async function knowledgeGapEvents() {
    return db
      .select({ payload: events.payload })
      .from(events)
      .where(and(eq(events.tenantId, tenantId), eq(events.type, "knowledge.gap")));
  }

  async function enableHandoff(): Promise<() => Promise<void>> {
    const configRows = await db
      .select({ id: configVersions.id, config: configVersions.config })
      .from(configVersions)
      .where(eq(configVersions.tenantId, tenantId));
    const configRow = configRows[0];
    const current = configRow?.config as Record<string, unknown> | undefined;
    if (!configRow || !current) throw new Error("missing config fixture");

    const validated = validatePublishConfig({
      ...current,
      modules: { ...(current.modules as Record<string, unknown>), humanHandoff: true },
      handoff: {
        ...(current.handoff as Record<string, unknown>),
        enabled: true,
        notifyWebhookUrl: "https://example.test/handoff",
      },
    });
    if (!validated.ok) {
      throw new Error(`enabled-handoff fixture invalid: ${JSON.stringify(validated.issues)}`);
    }

    await db
      .update(configVersions)
      .set({ config: validated.config })
      .where(eq(configVersions.id, configRow.id));
    deps.configService.invalidate(tenantId);

    return async () => {
      await db
        .update(configVersions)
        .set({ config: current })
        .where(eq(configVersions.id, configRow.id));
      deps.configService.invalidate(tenantId);
    };
  }

  it("sends recent history to the unified turn without the current message or failed outbound", async () => {
    const phone = "+521555000004";
    turnOverride = {
      intent: "greeting",
      answerType: "chitchat",
      needsHuman: false,
      reply: "¡Hola! ¿Cómo estás?",
    };

    await processInbound(deps, {
      providerMessageId: "wamid.GREET.1",
      phoneNumberId: CHANNEL,
      from: phone,
      text: "Hola, ¿cómo estás?",
      timestamp: Math.floor(Date.now() / 1000),
    });

    expect(sent).toHaveLength(1);
    expect(turnInputs).toHaveLength(1);
    expect(turnInputs[0]?.history).toEqual([]);
    expect(turnInputs[0]?.handoffEnabled).toBe(false);

    const conversationId = await conversationIdFor(phone);
    await db.insert(messages).values({
      tenantId,
      conversationId,
      direction: "outbound",
      sender: "assistant",
      status: "failed",
      body: "Falló esto",
    });

    turnOverride = { intent: "faq_question", answerType: "knowledge", reply: "Respuesta de prueba" };
    await processInbound(deps, {
      providerMessageId: "wamid.GREET.2",
      phoneNumberId: CHANNEL,
      from: phone,
      text: "¿A qué hora es el check-in?",
      timestamp: Math.floor(Date.now() / 1000),
    });

    expect(sent).toHaveLength(2);
    expect(turnInputs).toHaveLength(2);
    expect(turnInputs[1]?.history.map((item) => item.content)).toEqual([
      "Hola, ¿cómo estás?",
      "¡Hola! ¿Cómo estás?",
    ]);
  });

  it("does not create a handoff when disabled and avoids promising a person", async () => {
    const phone = "+521555000005";
    turnOverride = {
      answerType: "decline",
      needsHuman: true,
      handoffReason: "knowledge_gap",
      usedKnowledgeIds: [],
      reply: "texto del modelo",
    };

    await processInbound(deps, {
      providerMessageId: "wamid.NOHANDOFF.1",
      phoneNumberId: CHANNEL,
      from: phone,
      text: "¿Tienen jacuzzi?",
      timestamp: Math.floor(Date.now() / 1000),
    });

    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toBe(DECLINE_NO_HANDOFF.es);
    expect(turnInputs).toHaveLength(1);
    const conversationId = await conversationIdFor(phone);
    const conversation = await db
      .select({ owner: conversations.owner })
      .from(conversations)
      .where(eq(conversations.id, conversationId));
    expect(conversation[0]?.owner).toBe("automated");
    const handoffRows = await db
      .select({ id: handoffs.id })
      .from(handoffs)
      .where(eq(handoffs.conversationId, conversationId));
    expect(handoffRows).toHaveLength(0);
  });

  it("explicit escalation turn with handoff disabled sends one safe notice and keeps automated", async () => {
    const phone = "+521555000006";
    turnOverride = {
      intent: "escalation_request",
      explicitEscalation: true,
      answerType: "decline",
      needsHuman: true,
      handoffReason: "explicit_escalation",
      usedKnowledgeIds: [],
      reply: "Te conecto con una persona.",
    };

    await processInbound(deps, {
      providerMessageId: "wamid.NOHANDOFF.2",
      phoneNumberId: CHANNEL,
      from: phone,
      text: "Necesito que me atienda el encargado ahora mismo",
      timestamp: Math.floor(Date.now() / 1000),
    });

    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toBe(DECLINE_NO_HANDOFF.es);
    expect(turnInputs).toHaveLength(1);
    const conversationId = await conversationIdFor(phone);
    const conversation = await db
      .select({ owner: conversations.owner })
      .from(conversations)
      .where(eq(conversations.id, conversationId));
    expect(conversation[0]?.owner).toBe("automated");
  });

  it("locked safety rules bypass the LLM, win over explicit escalation and request a handoff", async () => {
    const restore = await enableHandoff();
    try {
      const before = (await knowledgeGapEvents()).length;
      const phone = "+521555000019";
      await processInbound(deps, {
        providerMessageId: "wamid.SAFETY.1",
        phoneNumberId: CHANNEL,
        from: phone,
        text: "Tengo una alergia al gluten y quiero hablar con una persona",
        timestamp: Math.floor(Date.now() / 1000),
      });

      expect(turnInputs).toHaveLength(0);
      expect(sent).toHaveLength(1);
      expect(sent[0]?.body).toBe(SAFETY_HANDOFF_NOTICE.allergies.es);
      expect(await knowledgeGapEvents()).toHaveLength(before);

      const conversationId = await conversationIdFor(phone);
      const conversation = await db
        .select({ owner: conversations.owner })
        .from(conversations)
        .where(eq(conversations.id, conversationId));
      expect(conversation[0]?.owner).toBe("handoff_requested");
      const handoffRows = await db
        .select({ status: handoffs.status, reason: handoffs.reason })
        .from(handoffs)
        .where(eq(handoffs.conversationId, conversationId));
      expect(handoffRows).toEqual([{ status: "requested", reason: "safety_allergies" }]);
    } finally {
      await restore();
    }
  });

  it("locked safety rules with handoff disabled send safe copy without creating a handoff", async () => {
    const before = (await knowledgeGapEvents()).length;
    const phone = "+521555000020";
    await processInbound(deps, {
      providerMessageId: "wamid.SAFETY.2",
      phoneNumberId: CHANNEL,
      from: phone,
      text: "Quiero reservar para 10 personas",
      timestamp: Math.floor(Date.now() / 1000),
    });

    expect(turnInputs).toHaveLength(0);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toBe(SAFETY_NO_HANDOFF_NOTICE.es);
    expect(await knowledgeGapEvents()).toHaveLength(before);
    const conversationId = await conversationIdFor(phone);
    const conversation = await db
      .select({ owner: conversations.owner })
      .from(conversations)
      .where(eq(conversations.id, conversationId));
    expect(conversation[0]?.owner).toBe("automated");
    const handoffRows = await db
      .select({ id: handoffs.id })
      .from(handoffs)
      .where(eq(handoffs.conversationId, conversationId));
    expect(handoffRows).toHaveLength(0);
  });

  it("post-LLM large group override keeps the safety reply when handoff is disabled", async () => {
    const phone = "+521555000022";
    turnOverride = {
      isLead: true,
      lead: { name: "Ana", service: "Cena", date: "2026-12-30", partySize: 10 },
      answerType: "knowledge",
      needsHuman: false,
      handoffReason: null,
      reply: "Mesa confirmada",
    };
    await processInbound(deps, {
      providerMessageId: "wamid.SAFETY.4",
      phoneNumberId: CHANNEL,
      from: phone,
      text: "Quiero una reserva especial",
      timestamp: Math.floor(Date.now() / 1000),
    });
    expect(turnInputs).toHaveLength(1);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toBe(SAFETY_NO_HANDOFF_NOTICE.es);
  });

  it("post-LLM large group capture is overridden by locked safety and does not persist a lead", async () => {
    const restore = await enableHandoff();
    try {
      const phone = "+521555000021";
      turnOverride = {
        isLead: true,
        lead: { name: "Ana", service: "Cena", date: "2026-12-30", partySize: 10 },
        answerType: "knowledge",
        needsHuman: false,
        handoffReason: null,
        reply: "Mesa confirmada",
      };
      await processInbound(deps, {
        providerMessageId: "wamid.SAFETY.3",
        phoneNumberId: CHANNEL,
        from: phone,
        text: "Quiero una reserva especial",
        timestamp: Math.floor(Date.now() / 1000),
      });

      expect(turnInputs).toHaveLength(1);
      expect(sent).toHaveLength(1);
      expect(sent[0]?.body).toBe(SAFETY_HANDOFF_NOTICE.large_groups.es);
      const contactRows = await db
        .select({ id: contacts.id })
        .from(contacts)
        .where(and(eq(contacts.tenantId, tenantId), eq(contacts.phone, phone)));
      const contactId = contactRows[0]?.id;
      if (!contactId) throw new Error("contact not created");
      const leadRows = await db
        .select({ id: leads.id })
        .from(leads)
        .where(and(eq(leads.tenantId, tenantId), eq(leads.contactId, contactId)));
      expect(leadRows).toHaveLength(0);
      const conversationId = await conversationIdFor(phone);
      const handoffRows = await db
        .select({ status: handoffs.status, reason: handoffs.reason })
        .from(handoffs)
        .where(eq(handoffs.conversationId, conversationId));
      expect(handoffRows).toEqual([{ status: "requested", reason: "safety_large_groups" }]);
    } finally {
      await restore();
    }
  });

  it("LLM failure with handoff disabled sends one decline that does not promise a person", async () => {
    const phone = "+521555000007";
    turnError = new Error("LLM down");

    await processInbound(deps, {
      providerMessageId: "wamid.NOHANDOFF.3",
      phoneNumberId: CHANNEL,
      from: phone,
      text: "¿A qué hora es el check-in?",
      timestamp: Math.floor(Date.now() / 1000),
    });

    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toBe(DECLINE_NO_HANDOFF.es);
    const conversationId = await conversationIdFor(phone);
    const conversation = await db
      .select({ owner: conversations.owner })
      .from(conversations)
      .where(eq(conversations.id, conversationId));
    expect(conversation[0]?.owner).toBe("automated");
  });

  it("answers exact chitchat via Tier 0 without calling the LLM, then resumes the pipeline", async () => {
    const phone = "+521555000010";

    await processInbound(deps, {
      providerMessageId: "wamid.FAST.1",
      phoneNumberId: CHANNEL,
      from: phone,
      text: "¡Hola!",
      timestamp: Math.floor(Date.now() / 1000),
    });

    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toContain("Integration Test");
    expect(sent[0]?.body).toContain("Hola");
    expect(turnInputs).toHaveLength(0);
    expect(readCalls.some((c) => c.messageId === "wamid.FAST.1" && c.typingIndicator === true)).toBe(
      false,
    );

    const conversationId = await conversationIdFor(phone);
    const conversation = await db
      .select({ owner: conversations.owner })
      .from(conversations)
      .where(eq(conversations.id, conversationId));
    expect(conversation[0]?.owner).toBe("automated");

    await processInbound(deps, {
      providerMessageId: "wamid.FAST.2",
      phoneNumberId: CHANNEL,
      from: phone,
      text: "¿A qué hora es el check-in?",
      timestamp: Math.floor(Date.now() / 1000),
    });

    expect(sent).toHaveLength(2);
    expect(turnInputs).toHaveLength(1);
  });

  it("live pipeline still generates when preview capacity is exhausted", async () => {
    const guard = createLlmCapacityGuard({
      maxConcurrent: 2,
      reservedLiveSlots: 1,
      previewMaxConcurrent: 1,
      previewMaxPerMinute: 1,
    });
    const release = guard.acquirePreview();
    release();
    expect(() => guard.acquirePreview()).toThrowError(PreviewCapacityError);
    deps.llmCapacity = guard;

    await processInbound(deps, {
      providerMessageId: "wamid.CAPACITY.1",
      phoneNumberId: CHANNEL,
      from: "+521555000012",
      text: "¿A qué hora es el check-in?",
      timestamp: Math.floor(Date.now() / 1000),
    });

    expect(sent).toHaveLength(1);
    expect(turnInputs).toHaveLength(1);
    expect(guard.snapshot().liveInFlight).toBe(0);
  });

  it("Tier 0 explicit escalation respects handoff disabled without calling the LLM", async () => {
    const phone = "+521555000011";

    await processInbound(deps, {
      providerMessageId: "wamid.FAST.3",
      phoneNumberId: CHANNEL,
      from: phone,
      text: "Quiero hablar con una persona",
      timestamp: Math.floor(Date.now() / 1000),
    });

    expect(turnInputs).toHaveLength(0);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toBe(DECLINE_NO_HANDOFF.es);
    const conversationId = await conversationIdFor(phone);
    const conversation = await db
      .select({ owner: conversations.owner })
      .from(conversations)
      .where(eq(conversations.id, conversationId));
    expect(conversation[0]?.owner).toBe("automated");
  });

  it("Tier 0 explicit escalation requests a handoff without calling the LLM when enabled", async () => {
    const restore = await enableHandoff();
    try {
      const phone = "+521555000012";
      await processInbound(deps, {
        providerMessageId: "wamid.FAST.4",
        phoneNumberId: CHANNEL,
        from: phone,
        text: "Can I speak to a human please?",
        timestamp: Math.floor(Date.now() / 1000),
      });

      expect(turnInputs).toHaveLength(0);
      expect(sent).toHaveLength(1);
      expect(sent[0]?.body).toBe(HANDOFF_NOTICE.en);
      const conversationId = await conversationIdFor(phone);
      const conversation = await db
        .select({ owner: conversations.owner })
        .from(conversations)
        .where(eq(conversations.id, conversationId));
      expect(conversation[0]?.owner).toBe("handoff_requested");
      const handoffRows = await db
        .select({ status: handoffs.status })
        .from(handoffs)
        .where(eq(handoffs.conversationId, conversationId));
      expect(handoffRows).toHaveLength(1);
      expect(handoffRows[0]?.status).toBe("requested");
    } finally {
      await restore();
    }
  });

  it("requests a handoff for decline turns when handoff is enabled and keeps failure fallback", async () => {
    const restore = await enableHandoff();
    try {
      turnOverride = {
        answerType: "decline",
        needsHuman: true,
        handoffReason: "knowledge_gap",
        usedKnowledgeIds: [],
        reply: "No tengo esa información.",
      };
      const phone = "+521555000008";
      await processInbound(deps, {
        providerMessageId: "wamid.HANDOFF.1",
        phoneNumberId: CHANNEL,
        from: phone,
        text: "¿Tienen jacuzzi?",
        timestamp: Math.floor(Date.now() / 1000),
      });

      expect(sent).toHaveLength(1);
      expect(sent[0]?.body).toBe("No tengo esa información.");
      const conversationId = await conversationIdFor(phone);
      const conversation = await db
        .select({ owner: conversations.owner })
        .from(conversations)
        .where(eq(conversations.id, conversationId));
      expect(conversation[0]?.owner).toBe("handoff_requested");
      const handoffRows = await db
        .select({ status: handoffs.status })
        .from(handoffs)
        .where(eq(handoffs.conversationId, conversationId));
      expect(handoffRows).toHaveLength(1);
      expect(handoffRows[0]?.status).toBe("requested");

      turnError = new Error("LLM down");
      turnOverride = null;
      await processInbound(deps, {
        providerMessageId: "wamid.HANDOFF.2",
        phoneNumberId: CHANNEL,
        from: "+521555000009",
        text: "¿A qué hora es el check-in?",
        timestamp: Math.floor(Date.now() / 1000),
      });
      expect(sent).toHaveLength(2);
      expect(sent[1]?.body).toBe(FALLBACK_NO_HANDOFF.es);
    } finally {
      await restore();
      turnError = null;
      turnOverride = null;
    }
  });

  it("captures a lead and asks for missing fields inside the single reply", async () => {
    const phone = "+521555000013";
    turnOverride = {
      isLead: true,
      lead: { name: null, service: "tour", date: null, partySize: 4 },
      answerType: "chitchat",
      needsHuman: false,
      handoffReason: null,
      reply: "¡Con gusto! ¿Me confirmas tu nombre y fecha?",
    };

    await processInbound(deps, {
      providerMessageId: "wamid.LEAD.1",
      phoneNumberId: CHANNEL,
      from: phone,
      text: "Quiero reservar un tour para 4",
      timestamp: Math.floor(Date.now() / 1000),
    });

    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toBe("¡Con gusto! ¿Me confirmas tu nombre y fecha?");
    expect(turnInputs[0]?.requiredLeadFields).toEqual(["name", "date"]);

    const contactRows = await db
      .select({ id: contacts.id })
      .from(contacts)
      .where(and(eq(contacts.tenantId, tenantId), eq(contacts.phone, phone)));
    const contactId = contactRows[0]?.id;
    if (!contactId) throw new Error("contact not created");
    const leadRows = await db
      .select({ payload: leads.payload })
      .from(leads)
      .where(and(eq(leads.tenantId, tenantId), eq(leads.contactId, contactId)));
    expect(leadRows).toHaveLength(1);
    expect(leadRows[0]?.payload).toMatchObject({
      service: "tour",
      partySize: 4,
      missingFields: ["name", "date"],
    });
  });

  it("records one knowledge gap for a decline and none for escalation or Tier 0", async () => {
    const before = (await knowledgeGapEvents()).length;

    turnOverride = {
      answerType: "decline",
      needsHuman: true,
      handoffReason: "knowledge_gap",
      usedKnowledgeIds: [],
      reply: "No tengo esa información.",
    };
    await processInbound(deps, {
      providerMessageId: "wamid.GAP.1",
      phoneNumberId: CHANNEL,
      from: "+521555000015",
      text: "¿Tienen jacuzzi?",
      timestamp: Math.floor(Date.now() / 1000),
    });

    const afterDecline = await knowledgeGapEvents();
    expect(afterDecline).toHaveLength(before + 1);
    const payload = afterDecline.at(-1)?.payload as Record<string, unknown>;
    expect(payload).toMatchObject({
      question: "¿Tienen jacuzzi?",
      normalizedQuestion: "tienen jacuzzi",
      locale: "es",
      reason: "knowledge_gap",
    });

    turnOverride = {
      intent: "escalation_request",
      explicitEscalation: true,
      answerType: "decline",
      needsHuman: true,
      handoffReason: "explicit_escalation",
      usedKnowledgeIds: [],
      reply: "Te conecto con una persona.",
    };
    await processInbound(deps, {
      providerMessageId: "wamid.GAP.2",
      phoneNumberId: CHANNEL,
      from: "+521555000016",
      text: "Necesito que me atienda el encargado ahora mismo",
      timestamp: Math.floor(Date.now() / 1000),
    });

    turnOverride = {
      answerType: "decline",
      needsHuman: true,
      handoffReason: "knowledge_gap",
      usedKnowledgeIds: [],
      reply: "   ",
    };
    await processInbound(deps, {
      providerMessageId: "wamid.GAP.3",
      phoneNumberId: CHANNEL,
      from: "+521555000018",
      text: "¿Pregunta con respuesta vacía?",
      timestamp: Math.floor(Date.now() / 1000),
    });

    turnOverride = null;
    await processInbound(deps, {
      providerMessageId: "wamid.GAP.4",
      phoneNumberId: CHANNEL,
      from: "+521555000017",
      text: "¡Hola!",
      timestamp: Math.floor(Date.now() / 1000),
    });

    expect(await knowledgeGapEvents()).toHaveLength(before + 1);
  });

  it("passes published knowledge in all locales to the unified turn", async () => {
    const phone = "+521555000014";
    const inserted = await db
      .insert(knowledgeItems)
      .values([
        {
          tenantId,
          locale: "es",
          category: "FAQ",
          question: "¿Pregunta ES?",
          answer: "Respuesta ES",
          status: "published",
        },
        {
          tenantId,
          locale: "en",
          category: "FAQ",
          question: "EN question?",
          answer: "EN answer",
          status: "published",
        },
      ])
      .returning({ id: knowledgeItems.id });

    try {
      await processInbound(deps, {
        providerMessageId: "wamid.KNOWLEDGE.1",
        phoneNumberId: CHANNEL,
        from: phone,
        text: "¿A qué hora es el check-in?",
        timestamp: Math.floor(Date.now() / 1000),
      });

      expect(turnInputs).toHaveLength(1);
      const locales = (turnInputs[0]?.knowledge ?? []).map((item) => item.locale).sort();
      expect(locales).toEqual(["en", "es"]);
    } finally {
      await db.delete(knowledgeItems).where(
        inArray(
          knowledgeItems.id,
          inserted.map((item) => item.id),
        ),
      );
    }
  });
});
