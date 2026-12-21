import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadScriptEnv } from "./load-env.ts";

loadScriptEnv();

/**
 * Backup (B7): pg_dump of the whole database to a timestamped custom-format
 * file. Set BACKUP_DIR to also copy the dump to an off-host location.
 *
 *   pnpm --filter @ab/api exec tsx scripts/backup.ts
 */

function envOrThrow(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is not set`);
  return value;
}

const databaseUrl = envOrThrow("DATABASE_URL");
const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));
const backupDir = process.env.BACKUP_DIR ?? join(repoRoot, "backups");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const dumpPath = join(backupDir, `automation-${stamp}.dump`);

mkdirSync(backupDir, { recursive: true });

console.log(`[backup] dumping ${new URL(databaseUrl).pathname} → ${dumpPath}`);

// Connection details travel via the environment, never via argv.
const source = new URL(databaseUrl);
const pgEnv = {
  ...process.env,
  PGHOST: source.hostname,
  PGPORT: source.port || "5432",
  PGUSER: decodeURIComponent(source.username),
  PGPASSWORD: decodeURIComponent(source.password),
  PGDATABASE: source.pathname.replace(/^\//, ""),
};

execFileSync("pg_dump", ["--format=custom", "--no-owner", "--file", dumpPath], {
  env: pgEnv,
  stdio: ["ignore", "inherit", "inherit"],
});

const size = statSync(dumpPath).size;
console.log(`[backup] ok: ${dumpPath} (${size} bytes)`);

const remote = process.env.BACKUP_REMOTE_DIR;
if (remote && existsSync(remote)) {
  execFileSync("cp", [dumpPath, remote]);
  console.log(`[backup] copied to ${remote}`);
} else if (remote) {
  console.warn(`[backup] BACKUP_REMOTE_DIR=${remote} does not exist — dump stays local.`);
  console.warn("[backup] Set it to a mounted/off-host path, or copy manually:");
  console.warn(`[backup]   cp ${dumpPath} <off-host-location>`);
} else {
  console.log("[backup] no BACKUP_REMOTE_DIR configured — keep this file off the host:");
  console.log(`[backup]   cp ${dumpPath} <off-host-location>`);
}
