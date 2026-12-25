import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Minimal .env loader for standalone scripts: only DATABASE_URL and friends
 * are needed here, so these scripts must not run full env validation.
 * Falls back to a tiny parser on runtimes before Node 21.7 (no process.loadEnvFile).
 *
 * Secret-manager injection: any `VAR_FILE=/path` in the environment is read
 * and exposed as `VAR` (same convention as apps/api/src/env.ts), so the
 * production containers can keep the database URL in /run/secrets.
 */
export function loadScriptEnv(): void {
  const path = fileURLToPath(new URL("../../../.env", import.meta.url));
  try {
    if (typeof process.loadEnvFile === "function") {
      process.loadEnvFile(path);
    } else {
      for (const line of readFileSync(path, "utf8").split("\n")) {
        const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
        if (!match || match[1] === undefined) continue;
        if (process.env[match[1]] !== undefined) continue;
        process.env[match[1]] = (match[2] ?? "").replace(/^["']|["']$/g, "");
      }
    }
  } catch {
    // no .env — the process environment must already provide the values
  }

  for (const key of Object.keys(process.env)) {
    if (!key.endsWith("_FILE")) continue;
    const file = process.env[key];
    if (!file) continue;
    try {
      process.env[key.slice(0, -"_FILE".length)] = readFileSync(file, "utf8").trim();
    } catch (error) {
      throw new Error(`${key}: cannot read secret file "${file}"`, { cause: error });
    }
  }
}
