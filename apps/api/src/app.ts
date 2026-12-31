import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import compress from "@fastify/compress";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { eq, sql } from "drizzle-orm";
import { createDb } from "@ab/database";
import type { Db } from "@ab/database";
import { messages } from "@ab/database";
import { WhatsAppClient } from "@ab/whatsapp";
import type { StatusUpdate } from "@ab/whatsapp";
import { createAuthenticate } from "./auth.ts";
import { createLlmCapacityGuard } from "./services/llm-capacity.ts";
import { loadEnv } from "./env.ts";
import type { Env } from "./env.ts";
import type { Logger } from "./logger.ts";
import type { AppDeps } from "./app-types.ts";
import { registerApiRoutes } from "./routes/api.ts";
import { registerAuthRoutes } from "./routes/auth.ts";
import { registerLegalRoutes } from "./routes/legal.ts";
import { registerMarketingRoutes } from "./routes/marketing.ts";
import { registerTenantRoutes } from "./routes/tenant.ts";
import { registerWebhookRoutes } from "./routes/webhook.ts";
import { ConfigService } from "./services/config-service.ts";
import { HandoffService } from "./services/handoff-service.ts";
import { Notifier } from "./services/notifier.ts";
import { OwnerAlertService } from "./services/owner-alert-service.ts";
import { createAiService } from "./services/ai-service.ts";
import type { AiGateway } from "./services/ai-gateway.ts";
import type { PipelineDeps, WaGateway } from "./services/pipeline-deps.ts";

export interface BuildOverrides {
  env?: Env;
  /** Test seam: capture log output instead of writing to stdout. */
  logStream?: NodeJS.WritableStream;
  db?: Db;
  wa?: WaGateway;
  ai?: AiGateway;
}

const STATUS_MAP: Record<string, "sent" | "delivered" | "read" | "failed"> = {
  sent: "sent",
  delivered: "delivered",
  read: "read",
  failed: "failed",
};

export async function buildApp(overrides: BuildOverrides = {}) {
  const env = overrides.env ?? loadEnv();

  const app = Fastify({
    // M5: explicit body cap (Fastify default is 1 MiB).
    bodyLimit: 100 * 1024,
    // 7.1: honour an incoming correlation id, else mint one.
    genReqId: (req) => {
      const incoming = req.headers["x-request-id"];
      if (typeof incoming === "string" && incoming.length > 0 && incoming.length <= 128) {
        return incoming;
      }
      return randomUUID();
    },
    logger: {
      level: "info",
      ...(overrides.logStream ? { stream: overrides.logStream } : {}),
      redact: {
        paths: [
          "req.headers.authorization",
          "req.headers['x-ab-signature']",
          "req.headers.cookie",
          "res.headers['set-cookie']",
        ],
        censor: "[REDACTED]",
      },
    },
  });

  // Keep the raw body: Meta's HMAC is computed over the exact bytes.
  app.addContentTypeParser(
    "application/json",
    { parseAs: "string" },
    (request, body, done) => {
      const raw = typeof body === "string" ? body : Buffer.from(body).toString("utf8");
      request.rawBody = raw;

      if (raw.length === 0) {
        done(null, {});
        return;
      }

      try {
        done(null, JSON.parse(raw));
      } catch (error) {
        done(error as Error, undefined);
      }
    },
  );

  await app.register(cors, {
    origin: env.DASHBOARD_URL,
    credentials: true,
  });

  // M6/1.3: this process serves JSON only.
  await app.register(helmet, {
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"] } },
    crossOriginResourcePolicy: { policy: "same-site" },
  });

  // 1.1/B4: generous global ceiling (Meta retries are legitimate); the login
  // route overrides it with a much tighter per-IP limit.
  await app.register(rateLimit, {
    global: true,
    max: 600,
    timeWindow: "1 minute",
    // @fastify/rate-limit THROWS this value, so it must be an Error carrying
    // the status code — a plain object surfaces as a 500.
    errorResponseBuilder: (_request, context) => {
      const error = new Error("too many requests") as Error & { statusCode: number };
      error.statusCode = context.statusCode;
      return error;
    },
  });

  // 3.1: free bytes on JSON responses.
  await app.register(compress, { encodings: ["gzip", "deflate", "br"] });

  const db = overrides.db ?? createDb(env.DATABASE_URL);
  const logger = app.log as unknown as Logger;

  const wa: WaGateway =
    overrides.wa ??
    new WhatsAppClient({
      accessToken: env.WHATSAPP_ACCESS_TOKEN,
      apiVersion: env.WHATSAPP_API_VERSION,
      typingIndicatorEnabled: env.WHATSAPP_TYPING_INDICATOR_ENABLED,
    });

  const ai = overrides.ai ?? createAiService(env, logger);

  const configService = new ConfigService(db, logger);
  const ownerAlertService = new OwnerAlertService({ db, configService, wa, logger });
  const notifier = new Notifier({
    db,
    secret: env.MAKE_WEBHOOK_SIGNING_SECRET,
    webhookUrl: env.MAKE_HANDOFF_WEBHOOK_URL,
    dashboardUrl: env.DASHBOARD_URL,
    logger,
    ownerAlerts: ownerAlertService,
  });

  const handoffService = new HandoffService(db, notifier, logger);

  const applyStatusUpdate = async (status: StatusUpdate): Promise<void> => {
    const next = STATUS_MAP[status.status];
    if (!next) return;

    await db
      .update(messages)
      .set({ status: next })
      .where(eq(messages.providerId, status.providerMessageId));
  };

  const llmCapacity = createLlmCapacityGuard({
    maxConcurrent: env.LLM_CAPACITY_MAX_CONCURRENT,
    reservedLiveSlots: env.LLM_CAPACITY_RESERVED_LIVE_SLOTS,
    previewMaxConcurrent: env.PREVIEW_LLM_MAX_CONCURRENT,
    previewMaxPerMinute: env.PREVIEW_LLM_MAX_PER_MINUTE,
  });

  const pipeline: PipelineDeps = {
    db,
    configService,
    handoffService,
    notifier,
    ai,
    wa,
    logger,
    llmCapacity,
  };

  const deps: AppDeps = {
    env,
    db,
    logger,
    configService,
    handoffService,
    notifier,
    ai,
    wa,
    llmCapacity,
    pipeline,
    applyStatusUpdate,
  };

  // /health is dependency-free; /ready proves the database answers.
  // Exposed so index.ts can run the sweeper and shut the pool down cleanly.
  app.decorate("pipelineDeps", deps);

  app.get("/health", async () => ({ ok: true }));
  app.get("/ready", async (_request, reply) => {
    try {
      await db.execute(sql`select 1`);
      return { ok: true };
    } catch (error) {
      app.log.error({ err: error }, "[ALERT] readiness check failed");
      return reply.code(503).send({ ok: false });
    }
  });

  const authenticate = createAuthenticate(env.JWT_SECRET);
  registerWebhookRoutes(app, deps);
  registerAuthRoutes(app, deps);
  registerLegalRoutes(app, deps, authenticate);
  registerMarketingRoutes(app, deps);
  registerApiRoutes(app, deps, authenticate);
  registerTenantRoutes(app, deps, authenticate);

  return app;
}
