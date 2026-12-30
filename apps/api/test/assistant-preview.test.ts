import type { GenerateTurnInput, TurnResult } from "@ab/ai";
import type { TenantConfig } from "@ab/config";
import { knowledgeItems } from "@ab/database";
import type { Db } from "@ab/database";
import { describe, expect, it } from "vitest";
import {
  DECLINE_NO_HANDOFF,
  FALLBACK_NO_HANDOFF,
  HANDOFF_NOTICE,
  SAFETY_HANDOFF_NOTICE,
  SAFETY_NO_HANDOFF_NOTICE,
} from "../src/copy.ts";
import type { AiGateway } from "../src/services/ai-gateway.ts";
import {
  PreviewConfigUnavailableError,
  PreviewDraftValidationError,
  buildPreviewTurn,
  createPreviewRateLimiter,
} from "../src/services/assistant-preview.ts";
import {
  PreviewCapacityError,
  createLlmCapacityGuard,
} from "../src/services/llm-capacity.ts";
import type { ConfigService } from "../src/services/config-service.ts";
import { publishedConfigFixture } from "./factories.ts";

interface KnowledgeRow {
  id: string;
  question: string;
  answer: string;
  locale: string;
  status: "published" | "draft";
}

const KNOWLEDGE: KnowledgeRow[] = [
  {
    id: "k-pub",
    question: "¿A qué hora es el check-in?",
    answer: "A las 15:00",
    locale: "es",
    status: "published",
  },
  {
    id: "k-draft",
    question: "¿Incluye desayuno?",
    answer: "Sí, incluido",
    locale: "es",
    status: "draft",
  },
];

function config(overrides: Partial<TenantConfig> = {}): TenantConfig {
  return { ...publishedConfigFixture(), ...overrides } as TenantConfig;
}

function fakeDb(
  knowledgeRows: KnowledgeRow[],
  published: TenantConfig | number | null,
  version = 1,
): Db {
  const publishedConfig = typeof published === "number" ? config() : published;
  const publishedVersion = typeof published === "number" ? published : version;
  return {
    select: () => ({
      from: (table: unknown) => {
        const isKnowledge = table === knowledgeItems;
        const rows = isKnowledge
          ? knowledgeRows
          : publishedConfig === null
            ? []
            : [{ version: publishedVersion, config: publishedConfig }];
        const result = {
          where: () => result,
          orderBy: () => (isKnowledge ? Promise.resolve(rows) : result),
          limit: () => Promise.resolve(rows),
          then: (
            resolve: (value: unknown) => unknown,
            reject?: (reason: unknown) => unknown,
          ) => Promise.resolve(rows).then(resolve, reject),
        };
        return result;
      },
    }),
  } as unknown as Db;
}

function fakeConfigService(options: {
  draft: { config: Record<string, unknown>; version: number } | null;
  published: TenantConfig | null;
}): ConfigService {
  return {
    getLatestDraft: async () => options.draft,
    getPublishedConfig: async () => options.published,
  } as unknown as ConfigService;
}

function fakeAi(
  resultOrError: TurnResult | Error,
): AiGateway & { calls: GenerateTurnInput[] } {
  const calls: GenerateTurnInput[] = [];
  return {
    calls,
    async generateTurn(input) {
      calls.push(input);
      if (resultOrError instanceof Error) throw resultOrError;
      return resultOrError;
    },
  };
}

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

describe("buildPreviewTurn", () => {
  it("uses the deterministic fast path for greetings without calling AI", async () => {
    const cfg = config({
      business: { ...config().business, name: "Casa Prueba" },
    });
    const ai = fakeAi(turn());
    const result = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, cfg, 7),
        configService: fakeConfigService({ draft: null, published: cfg }),
        ai,
      },
      { tenantId: "tenant-1", text: "  Hola  ", history: [] },
    );

    expect(ai.calls).toHaveLength(0);
    expect(result).toMatchObject({
      wouldReply: true,
      skipReason: null,
      tier: 0,
      language: "es",
      intent: "greeting",
      answerType: "chitchat",
      explicitEscalation: false,
      wouldHandoff: false,
      usedKnowledgeIds: [],
      sources: [],
      context: {
        configSource: "published",
        configVersion: 7,
        knowledgePublished: 1,
        knowledgeDraft: 1,
      },
    });
    expect(result.reply).toContain("Casa Prueba");
  });

  it("handles fast-path explicit escalation with handoff enabled and disabled", async () => {
    const ai = fakeAi(turn());
    const enabledConfig = config({
      modules: { ...config().modules, humanHandoff: true },
      handoff: {
        enabled: true,
        businessHoursOnly: false,
        notifyWebhookUrl: "https://hooks.example.test/handoff",
      },
    });
    const enabled = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, enabledConfig, 1),
        configService: fakeConfigService({ draft: null, published: enabledConfig }),
        ai,
      },
      { tenantId: "tenant-1", text: "Quiero hablar con una persona", history: [] },
    );
    expect(enabled).toMatchObject({
      tier: 0,
      reply: HANDOFF_NOTICE.es,
      intent: "escalation_request",
      answerType: "decline",
      explicitEscalation: true,
      needsHuman: true,
      handoffReason: "explicit_escalation",
      wouldHandoff: true,
    });

    const disabled = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, 1),
        configService: fakeConfigService({ draft: null, published: config() }),
        ai,
      },
      { tenantId: "tenant-1", text: "Quiero hablar con una persona", history: [] },
    );
    expect(disabled).toMatchObject({
      tier: 0,
      reply: DECLINE_NO_HANDOFF.es,
      explicitEscalation: true,
      wouldHandoff: false,
    });
    expect(ai.calls).toHaveLength(0);
  });

  it("returns wouldReply=false with the right skip reason and context", async () => {
    const ai = fakeAi(turn());
    const disabledConfig = config({
      assistant: { ...config().assistant, enabled: false },
    });
    const disabled = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, disabledConfig, 1),
        configService: fakeConfigService({
          draft: null,
          published: disabledConfig,
        }),
        ai,
      },
      { tenantId: "tenant-1", text: "Hola", history: [] },
    );
    expect(disabled).toMatchObject({
      wouldReply: false,
      skipReason: "assistant_disabled",
      tier: null,
      reply: null,
      language: null,
      intent: null,
      answerType: null,
      wouldHandoff: false,
      sources: [],
      context: { knowledgePublished: 1, knowledgeDraft: 1 },
    });

    const autoReplyConfig = config({
      assistant: { ...config().assistant, autoReplyEnabled: false },
    });
    const autoReplyOff = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, autoReplyConfig, 1),
        configService: fakeConfigService({
          draft: null,
          published: autoReplyConfig,
        }),
        ai,
      },
      { tenantId: "tenant-1", text: "Hola", history: [] },
    );
    expect(autoReplyOff.skipReason).toBe("auto_reply_disabled");
    expect(ai.calls).toHaveLength(0);
  });

  it("prefers a valid draft over published and passes its version", async () => {
    const draftConfig = config({
      business: { ...config().business, name: "Casa Borrador" },
    });
    const ai = fakeAi(turn({ answerType: "knowledge", usedKnowledgeIds: ["k-pub"] }));
    const result = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, 1),
        configService: fakeConfigService({
          draft: { config: draftConfig as unknown as Record<string, unknown>, version: 4 },
          published: config(),
        }),
        ai,
      },
      { tenantId: "tenant-1", text: "¿A qué hora es el check-in?", history: [] },
    );
    expect(result.context).toMatchObject({ configSource: "draft", configVersion: 4 });
    expect(ai.calls[0]?.businessName).toBe("Casa Borrador");
  });

  it("rejects an invalid draft instead of falling back to published", async () => {
    const ai = fakeAi(turn());
    await expect(
      buildPreviewTurn(
        {
          db: fakeDb(KNOWLEDGE, 1),
          configService: fakeConfigService({
            draft: {
              config: { schemaVersion: 1, business: { name: "" } },
              version: 3,
            },
            published: config(),
          }),
          ai,
        },
        { tenantId: "tenant-1", text: "Hola", history: [] },
      ),
    ).rejects.toBeInstanceOf(PreviewDraftValidationError);
    expect(ai.calls).toHaveLength(0);
  });

  it("throws config_unavailable when there is no draft or published config", async () => {
    const ai = fakeAi(turn());
    await expect(
      buildPreviewTurn(
        {
          db: fakeDb([], null),
          configService: fakeConfigService({ draft: null, published: null }),
          ai,
        },
        { tenantId: "tenant-1", text: "Hola", history: [] },
      ),
    ).rejects.toBeInstanceOf(PreviewConfigUnavailableError);
  });

  it("calls AI with shared input, returns sources for published/draft and computes missing lead fields", async () => {
    const cfg = config({
      modules: { ...config().modules, leadCapture: true },
      lead: { requiredFields: ["name", "service"] },
    });
    const ai = fakeAi(
      turn({
        answerType: "knowledge",
        usedKnowledgeIds: ["k-pub", "k-draft", "missing-id"],
        reply: "  Respuesta de la IA  ",
        isLead: true,
        lead: { name: "Ana", service: null, date: null, partySize: 2 },
      }),
    );
    const history = [
      { role: "user" as const, content: "Hola" },
      { role: "assistant" as const, content: "¿En qué te ayudo?" },
    ];
    const result = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, cfg, 1),
        configService: fakeConfigService({ draft: null, published: cfg }),
        ai,
      },
      { tenantId: "tenant-1", text: "Soy Ana, para 2", history },
    );

    expect(ai.calls).toHaveLength(1);
    const input = ai.calls[0];
    expect(input).toMatchObject({
      businessName: cfg.business.name,
      text: "Soy Ana, para 2",
      history,
      handoffEnabled: false,
      requiredLeadFields: ["name", "service"],
    });
    expect(input?.knowledge.map((item) => item.id)).toEqual(["k-pub", "k-draft"]);

    expect(result).toMatchObject({
      wouldReply: true,
      tier: 1,
      reply: "Respuesta de la IA",
      answerType: "knowledge",
      isLead: true,
      lead: { name: "Ana", service: null, date: null, partySize: 2 },
      missingFields: ["service"],
      usedKnowledgeIds: ["k-pub", "k-draft", "missing-id"],
      sources: [
        { id: "k-pub", question: KNOWLEDGE[0]?.question, locale: "es", status: "published" },
        { id: "k-draft", question: KNOWLEDGE[1]?.question, locale: "es", status: "draft" },
      ],
      context: {
        configSource: "published",
        configVersion: 1,
        knowledgePublished: 1,
        knowledgeDraft: 1,
      },
    });
  });

  it("does not expose lead data when leadCapture is disabled", async () => {
    const cfg = config({ modules: { ...config().modules, leadCapture: false } });
    const ai = fakeAi(
      turn({
        isLead: true,
        lead: { name: "Ana", service: null, date: null, partySize: 2 },
      }),
    );
    const result = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, cfg, 1),
        configService: fakeConfigService({ draft: null, published: cfg }),
        ai,
      },
      { tenantId: "tenant-1", text: "Soy Ana", history: [] },
    );
    expect(result.isLead).toBe(true);
    expect(result.lead).toBeNull();
    expect(result.missingFields).toEqual([]);
  });

  it("applies effective reply rules and wouldHandoff for declines and empty replies", async () => {
    const noHandoff = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, 1),
        configService: fakeConfigService({ draft: null, published: config() }),
        ai: fakeAi(
          turn({
            answerType: "decline",
            needsHuman: true,
            handoffReason: "knowledge_gap",
            reply: "texto del modelo",
          }),
        ),
      },
      { tenantId: "tenant-1", text: "pregunta rara", history: [] },
    );
    expect(noHandoff).toMatchObject({
      reply: DECLINE_NO_HANDOFF.es,
      answerType: "decline",
      wouldHandoff: false,
    });

    const handoffEnabled = config({
      modules: { ...config().modules, humanHandoff: true },
      handoff: {
        enabled: true,
        businessHoursOnly: false,
        notifyWebhookUrl: "https://hooks.example.test/handoff",
      },
    });
    const emptyWithHandoff = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, handoffEnabled, 1),
        configService: fakeConfigService({ draft: null, published: handoffEnabled }),
        ai: fakeAi(
          turn({
            answerType: "decline",
            needsHuman: true,
            handoffReason: "empty_reply",
            reply: "   ",
          }),
        ),
      },
      { tenantId: "tenant-1", text: "pregunta rara", history: [] },
    );
    expect(emptyWithHandoff).toMatchObject({
      reply: FALLBACK_NO_HANDOFF.es,
      wouldHandoff: true,
    });
  });

  it("uses preview capacity only for LLM calls and releases it on failure", async () => {
    const guard = createLlmCapacityGuard({
      maxConcurrent: 8,
      reservedLiveSlots: 2,
      previewMaxConcurrent: 1,
      previewMaxPerMinute: 1,
    });
    const release = guard.acquirePreview();
    release();

    const fastAi = fakeAi(turn());
    const fast = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, 1),
        configService: fakeConfigService({ draft: null, published: config() }),
        ai: fastAi,
        capacity: guard,
      },
      { tenantId: "tenant-1", text: "Hola", history: [] },
    );
    expect(fast.tier).toBe(0);
    expect(fastAi.calls).toHaveLength(0);
    expect(guard.snapshot().previewCallsInWindow).toBe(1);

    const blockedAi = fakeAi(turn());
    await expect(
      buildPreviewTurn(
        {
          db: fakeDb(KNOWLEDGE, 1),
          configService: fakeConfigService({ draft: null, published: config() }),
          ai: blockedAi,
          capacity: guard,
        },
        { tenantId: "tenant-1", text: "¿A qué hora es el check-in?", history: [] },
      ),
    ).rejects.toBeInstanceOf(PreviewCapacityError);
    expect(blockedAi.calls).toHaveLength(0);

    const failureGuard = createLlmCapacityGuard({
      maxConcurrent: 8,
      reservedLiveSlots: 2,
      previewMaxConcurrent: 1,
      previewMaxPerMinute: 10,
    });
    const failure = new Error("provider down");
    await expect(
      buildPreviewTurn(
        {
          db: fakeDb(KNOWLEDGE, 1),
          configService: fakeConfigService({ draft: null, published: config() }),
          ai: fakeAi(failure),
          capacity: failureGuard,
        },
        { tenantId: "tenant-1", text: "¿A qué hora es el check-in?", history: [] },
      ),
    ).rejects.toBe(failure);
    expect(failureGuard.snapshot().previewInFlight).toBe(0);
  });

  it("short-circuits locked safety rules before fast path and AI with handoff metadata", async () => {
    const ai = fakeAi(turn());
    const enabledConfig = config({
      modules: { ...config().modules, humanHandoff: true },
      handoff: {
        enabled: true,
        businessHoursOnly: false,
        notifyWebhookUrl: "https://hooks.example.test/handoff",
      },
    });
    const enabled = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, enabledConfig, 1),
        configService: fakeConfigService({ draft: null, published: enabledConfig }),
        ai,
      },
      {
        tenantId: "tenant-1",
        text: "Tengo alergia al gluten y quiero hablar con una persona",
        history: [],
      },
    );
    expect(ai.calls).toHaveLength(0);
    expect(enabled).toMatchObject({
      tier: 0,
      safetyRule: "allergies",
      intent: "escalation_request",
      answerType: "decline",
      explicitEscalation: true,
      needsHuman: true,
      handoffReason: "safety_allergies",
      wouldHandoff: true,
      reply: SAFETY_HANDOFF_NOTICE.allergies.es,
      sources: [],
    });

    const disabled = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, 1),
        configService: fakeConfigService({ draft: null, published: config() }),
        ai,
      },
      { tenantId: "tenant-1", text: "Tengo alergia al gluten", history: [] },
    );
    expect(disabled).toMatchObject({
      tier: 0,
      safetyRule: "allergies",
      wouldHandoff: false,
      reply: SAFETY_NO_HANDOFF_NOTICE.es,
    });
    expect(ai.calls).toHaveLength(0);
  });

  it("does not escalate vegetarian questions and preserves optional lead capture fields", async () => {
    const cfg = config({
      modules: { ...config().modules, leadCapture: true },
      lead: { requiredFields: ["name", "date", "time", "partySize"] },
    });
    const ai = fakeAi(
      turn({
        answerType: "knowledge",
        usedKnowledgeIds: ["k-pub"],
        reply: "Sí, tenemos opciones vegetarianas.",
        isLead: true,
        lead: {
          name: "Ana",
          service: "Cena",
          date: "2026-12-30",
          time: "20:00",
          partySize: 4,
          area: "Terraza",
          notes: "Cumpleaños",
        },
      }),
    );
    const result = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, cfg, 1),
        configService: fakeConfigService({ draft: null, published: cfg }),
        ai,
      },
      { tenantId: "tenant-1", text: "¿Tienen opciones vegetarianas?", history: [] },
    );
    expect(ai.calls).toHaveLength(1);
    expect(result.safetyRule).toBeNull();
    expect(result.lead).toMatchObject({
      name: "Ana",
      service: "Cena",
      date: "2026-12-30",
      time: "20:00",
      partySize: 4,
      area: "Terraza",
      notes: "Cumpleaños",
    });
    expect(result.missingFields).toEqual([]);
  });

  it("overrides a post-LLM large-group capture with locked safety escalation", async () => {
    const enabledConfig = config({
      modules: { ...config().modules, humanHandoff: true, leadCapture: true },
      handoff: {
        enabled: true,
        businessHoursOnly: false,
        notifyWebhookUrl: "https://hooks.example.test/handoff",
      },
    });
    const ai = fakeAi(
      turn({
        isLead: true,
        lead: { name: "Ana", service: "Cena", date: "2026-12-30", partySize: 10 },
        answerType: "knowledge",
        usedKnowledgeIds: ["k-pub"],
        reply: "Mesa confirmada",
      }),
    );
    const result = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, enabledConfig, 1),
        configService: fakeConfigService({ draft: null, published: enabledConfig }),
        ai,
      },
      { tenantId: "tenant-1", text: "Quiero reservar una mesa especial", history: [] },
    );
    expect(ai.calls).toHaveLength(1);
    expect(result).toMatchObject({
      safetyRule: "large_groups",
      handoffReason: "safety_large_groups",
      answerType: "decline",
      needsHuman: true,
      isLead: false,
      lead: null,
      missingFields: [],
      wouldHandoff: true,
      reply: SAFETY_HANDOFF_NOTICE.large_groups.es,
    });

    const disabledConfig = config({
      modules: { ...config().modules, leadCapture: true },
    });
    const disabled = await buildPreviewTurn(
      {
        db: fakeDb(KNOWLEDGE, disabledConfig, 1),
        configService: fakeConfigService({ draft: null, published: disabledConfig }),
        ai,
      },
      { tenantId: "tenant-1", text: "Quiero reservar una mesa especial", history: [] },
    );
    expect(disabled).toMatchObject({
      safetyRule: "large_groups",
      wouldHandoff: false,
      reply: SAFETY_NO_HANDOFF_NOTICE.es,
    });
  });

  it("propagates AI failures for the route to map to a controlled 502", async () => {
    const failure = new Error("provider down: secret detail");
    await expect(
      buildPreviewTurn(
        {
          db: fakeDb(KNOWLEDGE, 1),
          configService: fakeConfigService({ draft: null, published: config() }),
          ai: fakeAi(failure),
        },
        { tenantId: "tenant-1", text: "¿A qué hora es el check-in?", history: [] },
      ),
    ).rejects.toBe(failure);
  });
});

describe("createPreviewRateLimiter", () => {
  it("limits per key, reports retry-after and resets after the window", () => {
    let clock = 1_000;
    const limiter = createPreviewRateLimiter({
      max: 2,
      windowMs: 60_000,
      now: () => clock,
    });

    expect(limiter.check("tenant-1:user-1").allowed).toBe(true);
    expect(limiter.check("tenant-1:user-1").allowed).toBe(true);
    const denied = limiter.check("tenant-1:user-1");
    expect(denied).toMatchObject({ allowed: false });
    expect(denied.retryAfterSeconds).toBe(60);

    expect(limiter.check("tenant-1:user-2").allowed).toBe(true);

    clock += 60_000;
    expect(limiter.check("tenant-1:user-1").allowed).toBe(true);
  });
});
