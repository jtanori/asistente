import type { InboundTextMessage } from "@ab/whatsapp";
import { ingestInbound } from "./inbound-ingest.ts";
import { processInboundMessage } from "./message-processor.ts";
import type { PipelineDeps } from "./pipeline-deps.ts";

/**
 * Thin orchestrator: persist first (durable, awaited by the webhook), then
 * process. Both halves are independently recoverable by the sweeper.
 */
export async function processInbound(
  deps: PipelineDeps,
  inbound: InboundTextMessage,
): Promise<void> {
  const ingested = await ingestInbound(deps, inbound);
  if (ingested.status !== "ingested") return;

  await processInboundMessage(deps, ingested.messageId, inbound.phoneNumberId);
}
