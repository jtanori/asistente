import type { FastifyInstance } from "fastify";
import { parseWebhookPayload, verifySignature } from "@ab/whatsapp";
import type { Logger } from "../logger.ts";
import { ingestInbound } from "../services/inbound-ingest.ts";
import { processInboundMessage } from "../services/message-processor.ts";
import type { AppDeps } from "../app-types.ts";

export function registerWebhookRoutes(app: FastifyInstance, deps: AppDeps): void {
  app.get("/webhooks/whatsapp", async (request, reply) => {
    const query = request.query as Record<string, string | undefined>;
    const mode = query["hub.mode"];
    const token = query["hub.verify_token"];
    const challenge = query["hub.challenge"];

    if (mode === "subscribe" && token === deps.env.META_VERIFY_TOKEN) {
      await reply.code(200).send(challenge ?? "");
      return;
    }

    await reply.code(403).send({ error: "forbidden" });
  });

  app.post("/webhooks/whatsapp", async (request, reply) => {
    const raw = request.rawBody ?? "";
    const header = request.headers["x-hub-signature-256"];
    const signature = typeof header === "string" ? header : undefined;

    if (!verifySignature(raw, signature, deps.env.META_APP_SECRET)) {
      request.log.warn({ signature: signature ?? null }, "webhook signature rejected");
      await reply.code(401).send({ error: "invalid_signature" });
      return;
    }

    const payload = parseWebhookPayload(request.body);

    // B6 inbox: persist BEFORE acknowledging. Meta gets its 200 only once the
    // inbound rows are durably stored (dedup included), so a crash after this
    // point can never lose a message.
    const ingested: Array<{ id: string; phoneNumberId: string }> = [];
    for (const inbound of payload.messages) {
      const result = await ingestInbound(deps.pipeline, inbound);
      if (result.status === "ingested") {
        ingested.push({ id: result.messageId, phoneNumberId: inbound.phoneNumberId });
      }
    }
    for (const status of payload.statuses) {
      await deps.applyStatusUpdate(status);
    }

    // Processing is deliberately after the ACK: it calls AI and WhatsApp.
    // The request logger carries the correlation id into every stage line.
    const pipeline = { ...deps.pipeline, logger: request.log as unknown as Logger };
    queueMicrotask(() => {
      void (async () => {
        for (const item of ingested) {
          await processInboundMessage(pipeline, item.id, item.phoneNumberId);
        }
      })().catch((error: unknown) => {
        app.log.error({ err: error }, "[ALERT] webhook processing failed");
      });
    });

    await reply.code(200).send({ ok: true });
  });
}
