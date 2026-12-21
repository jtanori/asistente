import { eq } from "drizzle-orm";
import { createDb, messages, runMigrations, tenants } from "@ab/database";
import type { Db } from "@ab/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Logger } from "../src/logger.ts";
import type { AiGateway } from "../src/services/ai-gateway.ts";
import { ConfigService } from "../src/services/config-service.ts";
import { HandoffService } from "../src/services/handoff-service.ts";
import { Notifier } from "../src/services/notifier.ts";
import { ingestInbound } from "../src/services/inbound-ingest.ts";
import { processInboundMessage } from "../src/services/message-processor.ts";
import type { PipelineDeps, WaGateway } from "../src/services/pipeline-deps.ts";
import { sweepStuckMessages } from "../src/services/sweeper.ts";
import { countMessages, createTenantFixture } from "./factories.ts";

const CHANNEL = "ITEST_INBOX_PNID";
const SLUG = "itest-inbox";

/**
 * B6 acceptance: an inbound row that was persisted but never processed must be
 * recovered by the sweeper — exactly once, no duplicate replies.
 */
describe.skipIf(!process.env.DATABASE_URL_TEST)("inbox durability (B6)", () => {
  let db: Db;
  let deps: PipelineDeps;
  const sent: string[] = [];

  const logger: Logger = {
    info: () => {},
    warn: () => {},
    error: () => {},
  };

  const fakeWa: WaGateway = {
    async sendText({ body }) {
      sent.push(body);
      return { providerMessageId: `wamid.OUT.${sent.length}` };
    },
    async markAsRead() {},
  };

  const fakeAi: AiGateway = {
    async classify(text) {
      return {
        language: /^what|is |do /i.test(text) ? "en" : "es",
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

  beforeAll(async () => {
    const url = process.env.DATABASE_URL_TEST;
    if (!url) throw new Error("DATABASE_URL_TEST is not set");
    db = createDb(url);
    await runMigrations(url);

    await createTenantFixture(db, { slug: SLUG, phoneNumberId: CHANNEL });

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

  afterAll(async () => {
    if (!db) return;
    await db.delete(tenants).where(eq(tenants.slug, SLUG));
    const client = (
      db as unknown as { $client?: { end: (options?: { timeout?: number }) => Promise<void> } }
    ).$client;
    await client?.end({ timeout: 5 });
  });

  it("recovers a persisted-but-unprocessed message exactly once", async () => {
    sent.length = 0;

    // 1. the webhook persists (this is all it does before ACKing)
    const ingested = await ingestInbound(deps, {
      providerMessageId: "wamid.INBOX.1",
      phoneNumberId: CHANNEL,
      from: "+521555000777",
      text: "¿A qué hora es el check-in?",
      timestamp: Math.floor(Date.now() / 1000),
    });
    expect(ingested.status).toBe("ingested");
    if (ingested.status !== "ingested") return;

    // 2. the processor is "killed": nothing runs. Backdate so the sweep window applies.
    await db
      .update(messages)
      .set({ createdAt: new Date(Date.now() - 10 * 60 * 1000) })
      .where(eq(messages.id, ingested.messageId));

    expect(await countMessages(db, ingested.conversationId, "outbound")).toBe(0);

    // 3. the sweeper runs and finishes the work
    const reprocessed = await sweepStuckMessages(deps);
    expect(reprocessed).toBeGreaterThanOrEqual(1);
    expect(await countMessages(db, ingested.conversationId, "outbound")).toBe(1);
    expect(sent).toHaveLength(1);

    const row = await db
      .select({ processedAt: messages.processedAt, status: messages.status })
      .from(messages)
      .where(eq(messages.id, ingested.messageId));
    expect(row[0]?.processedAt).not.toBeNull();
    expect(row[0]?.status).toBe("received");

    // 4. running the sweeper again must be a no-op (no second reply)
    const again = await sweepStuckMessages(deps);
    expect(again).toBe(0);
    expect(await countMessages(db, ingested.conversationId, "outbound")).toBe(1);
    expect(sent).toHaveLength(1);
  });

  it("refuses to process the same row twice concurrently", async () => {
    const ingested = await ingestInbound(deps, {
      providerMessageId: "wamid.INBOX.2",
      phoneNumberId: CHANNEL,
      from: "+521555000778",
      text: "¿Hay Wi-Fi?",
      timestamp: Math.floor(Date.now() / 1000),
    });
    expect(ingested.status).toBe("ingested");
    if (ingested.status !== "ingested") return;

    sent.length = 0;
    const [first, second] = await Promise.all([
      processInboundMessage(deps, ingested.messageId, CHANNEL),
      processInboundMessage(deps, ingested.messageId, CHANNEL),
    ]);

    const processed = [first, second].filter((r) => r.status === "processed");
    expect(processed).toHaveLength(1);
    expect(await countMessages(db, ingested.conversationId, "outbound")).toBe(1);
    expect(sent).toHaveLength(1);

    // and a third call after completion is still a no-op
    const third = await processInboundMessage(deps, ingested.messageId, CHANNEL);
    expect(third.status).toBe("skipped");
    expect(await countMessages(db, ingested.conversationId, "outbound")).toBe(1);
  });

  it("leaves the row untouched when the sweep window has not elapsed", async () => {
    const ingested = await ingestInbound(deps, {
      providerMessageId: "wamid.INBOX.3",
      phoneNumberId: CHANNEL,
      from: "+521555000779",
      text: "¿Dónde están ubicados?",
      timestamp: Math.floor(Date.now() / 1000),
    });
    expect(ingested.status).toBe("ingested");
    if (ingested.status !== "ingested") return;

    await sweepStuckMessages(deps);
    expect(await countMessages(db, ingested.conversationId, "outbound")).toBe(0);

    const row = await db
      .select({ processedAt: messages.processedAt })
      .from(messages)
      .where(eq(messages.id, ingested.messageId));
    expect(row[0]?.processedAt).toBeNull();
  });
});
