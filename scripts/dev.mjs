#!/usr/bin/env node
/**
 * Local dev launcher for @ab/api + @ab/dashboard.
 *
 * Loads the repo-root .env (shell env wins), then derives Next.js's PORT from
 * DASHBOARD_URL so changing local ports in .env is enough to avoid collisions
 * with other projects. Examples:
 *   pnpm dev
 *   pnpm dev:api
 *   pnpm dev:dashboard
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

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

const target = process.argv[2] ?? "all";
if (target !== "all" && target !== "api" && target !== "dashboard") {
  console.error("Usage: node scripts/dev.mjs [all|api|dashboard]");
  process.exit(2);
}

loadDotEnv();
const env = { ...process.env };

if ((target === "all" || target === "dashboard") && !env.PORT) {
  const rawDashboardUrl = env.DASHBOARD_URL || "http://localhost:3000";
  try {
    const parsed = new URL(rawDashboardUrl);
    if (parsed.port) env.PORT = parsed.port;
  } catch {
    console.warn(
      `DASHBOARD_URL is not a valid URL (${rawDashboardUrl}); Next will use its default port.`,
    );
  }
}

const args =
  target === "all"
    ? ["--parallel", "--filter", "@ab/api", "--filter", "@ab/dashboard", "dev"]
    : ["--filter", target === "api" ? "@ab/api" : "@ab/dashboard", "dev"];

const child = spawn("pnpm", args, { stdio: "inherit", env });
child.on("error", (error) => {
  console.error(`Failed to start pnpm: ${error.message}`);
  process.exit(1);
});
child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
