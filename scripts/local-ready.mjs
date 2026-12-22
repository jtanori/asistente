#!/usr/bin/env node
/**
 * Lightweight readiness check for the local stack:
 *   pnpm local:ready
 *
 * Polls PostgreSQL, the API (/health and /ready) and the dashboard
 * (/api/health and /login) until everything answers or LOCAL_READY_TIMEOUT
 * expires. No build, no test suite, no external dependencies.
 */
import { existsSync, readFileSync } from "node:fs";
import net from "node:net";

function loadDotEnv(path = ".env") {
  if (!existsSync(path)) return;
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function parseTimeout() {
  const raw = process.env.LOCAL_READY_TIMEOUT;
  if (raw === undefined || raw === "") return 120_000;
  const seconds = Number(raw);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    console.error("LOCAL_READY_TIMEOUT must be a positive number of seconds");
    process.exit(2);
  }
  return Math.round(seconds * 1000);
}

function tcpCheck(host, port, timeoutMs = 1500) {
  return new Promise((resolve) => {
    let settled = false;
    const socket = net.createConnection({ host, port });
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs, () => finish(false));
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
  });
}

async function httpCheck(url, timeoutMs = 2000) {
  try {
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    // Drain the body so keep-alive connections are released.
    await response.arrayBuffer().catch(() => {});
    return response.status;
  } catch {
    return 0;
  }
}

function dbTarget() {
  const raw =
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@127.0.0.1:55432/automation";
  try {
    const url = new URL(raw);
    return {
      host: url.hostname || "127.0.0.1",
      port: Number(url.port || "5432"),
    };
  } catch {
    return { host: "127.0.0.1", port: 55432 };
  }
}

loadDotEnv();

const timeoutMs = parseTimeout();
const apiPort = process.env.API_PORT || "3001";
const dashboardUrl = process.env.DASHBOARD_URL || "http://localhost:3000";
const dashboardPort = (() => {
  try {
    return new URL(dashboardUrl).port || "3000";
  } catch {
    return "3000";
  }
})();
const db = dbTarget();

const checks = [
  {
    name: `PostgreSQL ${db.host}:${db.port}`,
    hint: "pnpm db:up",
    run: () => tcpCheck(db.host, db.port),
  },
  {
    name: `API http://127.0.0.1:${apiPort}/health`,
    hint: "pnpm dev:api (revisa la terminal de pnpm dev)",
    run: async () => (await httpCheck(`http://127.0.0.1:${apiPort}/health`)) === 200,
  },
  {
    name: `API http://127.0.0.1:${apiPort}/ready`,
    hint: "pnpm db:up && pnpm db:migrate",
    run: async () => (await httpCheck(`http://127.0.0.1:${apiPort}/ready`)) === 200,
  },
  {
    name: `Dashboard http://127.0.0.1:${dashboardPort}/api/health`,
    hint: "pnpm dev:dashboard",
    run: async () =>
      (await httpCheck(`http://127.0.0.1:${dashboardPort}/api/health`)) === 200,
  },
  {
    name: `Dashboard http://127.0.0.1:${dashboardPort}/login`,
    hint: "espera a que Next compile (Ready in …); puede tardar ~30-60s",
    // First request compiles middleware + the page; allow time for dev compile.
    run: async () =>
      (await httpCheck(`http://127.0.0.1:${dashboardPort}/login`, 15_000)) === 200,
  },
];

const pending = new Set(checks);
const deadline = Date.now() + timeoutMs;
let lastAttempt = 0;

console.log(
  `Checking local stack readiness (timeout ${Math.round(timeoutMs / 1000)}s)...`,
);

while (pending.size > 0) {
  lastAttempt = Date.now();
  const snapshot = [...pending];
  const results = await Promise.all(snapshot.map((check) => check.run()));
  snapshot.forEach((check, index) => {
    if (results[index]) {
      pending.delete(check);
      console.log(`  ✓ ${check.name}`);
    }
  });
  if (pending.size === 0) break;
  if (Date.now() >= deadline) break;
  await new Promise((resolve) => setTimeout(resolve, 700));
}

if (pending.size > 0) {
  console.error(`\nNot ready after ${Math.round(timeoutMs / 1000)}s:`);
  for (const check of pending) {
    console.error(`  ✗ ${check.name} — hint: ${check.hint}`);
  }
  console.error(
    "\nStart the stack in another terminal with `pnpm dev` (or `pnpm db:up` first).",
  );
  process.exit(1);
}

if (lastAttempt === 0) {
  console.error("No readiness checks ran.");
  process.exit(2);
}

console.log("\nLocal stack is ready: http://localhost:3000");
