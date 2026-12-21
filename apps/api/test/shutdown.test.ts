import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

const API_PORT = String(3900 + (process.pid % 90));

function tsxBinary(): string {
  const local = new URL("../node_modules/.bin/tsx", import.meta.url).pathname;
  if (existsSync(local)) return local;
  return "tsx";
}

function waitForHealth(port: number, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  return (async () => {
    while (Date.now() < deadline) {
      try {
        const response = await fetch(`http://127.0.0.1:${port}/health`);
        if (response.ok) return true;
      } catch {
        // not up yet
      }
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    return false;
  })();
}

describe("graceful shutdown (§6.1)", () => {
  it(
    "exits 0 on SIGTERM with a request in flight",
    async () => {
      const child = spawn(tsxBinary(), ["src/index.ts"], {
        cwd: new URL("..", import.meta.url).pathname,
        env: { ...process.env, API_PORT },
        stdio: ["ignore", "pipe", "pipe"],
      });

      const logs: string[] = [];
      child.stdout?.on("data", (chunk) => logs.push(String(chunk)));
      child.stderr?.on("data", (chunk) => logs.push(String(chunk)));

      try {
        const healthy = await waitForHealth(Number(API_PORT), 20_000);
        expect(healthy, `server never became healthy:\n${logs.join("")}`).toBe(true);

        // fire a request, then terminate while it is (potentially) in flight
        const inFlight = fetch(`http://127.0.0.1:${API_PORT}/health`).catch(() => null);
        child.kill("SIGTERM");

        const response = await inFlight;
        if (response) expect(response.status).toBe(200);

        const exitCode = await new Promise<number | null>((resolve) => {
          const timer = setTimeout(() => resolve(-999), 15_000);
          child.on("exit", (code) => {
            clearTimeout(timer);
            resolve(code);
          });
        });

        expect(exitCode, `logs:\n${logs.join("")}`).toBe(0);
        expect(logs.join("")).toContain("shutdown: complete");
      } finally {
        if (child.exitCode === null) child.kill("SIGKILL");
      }
    },
    40_000,
  );
});
