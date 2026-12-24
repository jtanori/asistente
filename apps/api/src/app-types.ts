import type { Db } from "@ab/database";
import type { Env } from "./env.ts";
import type { Logger } from "./logger.ts";
import type { ConfigService } from "./services/config-service.ts";
import type { HandoffService } from "./services/handoff-service.ts";
import type { LlmCapacityGuard } from "./services/llm-capacity.ts";
import type { Notifier } from "./services/notifier.ts";
import type { AiGateway } from "./services/ai-gateway.ts";
import type { PipelineDeps, WaGateway } from "./services/pipeline-deps.ts";
import type { StatusUpdate } from "@ab/whatsapp";

/** Everything the routes need, built once by buildApp(). */
export interface AppDeps {
  env: Env;
  db: Db;
  logger: Logger;
  configService: ConfigService;
  handoffService: HandoffService;
  notifier: Notifier;
  ai: AiGateway;
  wa: WaGateway;
  llmCapacity: LlmCapacityGuard;
  pipeline: PipelineDeps;
  applyStatusUpdate(status: StatusUpdate): Promise<void>;
}
