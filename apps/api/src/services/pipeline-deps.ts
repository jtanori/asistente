import type { Db } from "@ab/database";
import type { SendTemplateInput, SendTemplateResult } from "@ab/whatsapp";
import type { Logger } from "../logger.ts";
import type { AiGateway } from "./ai-gateway.ts";
import type { ConfigService } from "./config-service.ts";
import type { HandoffService } from "./handoff-service.ts";
import type { LlmCapacityGuard } from "./llm-capacity.ts";
import type { Notifier } from "./notifier.ts";

export interface WaGateway {
  sendText(input: {
    phoneNumberId: string;
    to: string;
    body: string;
  }): Promise<{ providerMessageId: string }>;
  markAsRead(input: {
    phoneNumberId: string;
    messageId: string;
    typingIndicator?: boolean;
  }): Promise<void>;
  sendTemplate?(input: SendTemplateInput): Promise<SendTemplateResult>;
}

/** Everything the pipeline needs, built once by buildApp(). */
export interface PipelineDeps {
  db: Db;
  configService: ConfigService;
  handoffService: HandoffService;
  notifier: Notifier;
  ai: AiGateway;
  wa: WaGateway;
  logger: Logger;
  /** Shared with the preview endpoint; optional for isolated test doubles. */
  llmCapacity?: LlmCapacityGuard;
}
