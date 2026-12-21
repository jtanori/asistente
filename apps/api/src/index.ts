import { closeAllConnections } from "@ab/database";
import { buildApp } from "./app.ts";
import { loadEnv } from "./env.ts";
import type { PipelineDeps } from "./services/pipeline-deps.ts";
import { sweepStuckMessages } from "./services/sweeper.ts";

const env = loadEnv();
const app = await buildApp({ env });
const pipeline = (app as unknown as { pipelineDeps: PipelineDeps }).pipelineDeps;

/** B6/6.3: recover anything persisted but not finished — on boot, then every 60s. */
async function sweep(): Promise<void> {
  try {
    await sweepStuckMessages(pipeline);
  } catch (error) {
    app.log.error({ err: error }, "[ALERT] sweeper failed");
  }
}

await sweep();
const sweepTimer = setInterval(() => void sweep(), 60_000);
sweepTimer.unref();

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info({ signal }, "shutdown: draining in-flight requests");
  clearInterval(sweepTimer);

  const cap = setTimeout(() => {
    app.log.error({ signal }, "shutdown: 10s cap exceeded, forcing exit");
    process.exit(1);
  }, 10_000);
  cap.unref();

  try {
    await app.close();
    await closeAllConnections();
    clearTimeout(cap);
    app.log.info({ signal }, "shutdown: complete");
    process.exit(0);
  } catch (error) {
    app.log.error({ err: error }, "shutdown failed");
    process.exit(1);
  }
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

await app.listen({ port: env.API_PORT, host: "0.0.0.0" });
