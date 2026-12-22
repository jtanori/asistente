import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { loadScriptEnv } from "./load-env.ts";

loadScriptEnv();

/**
 * Restore + verify (B7): restores a dump into a TARGET database and compares
 * row counts against the source database.
 *
 *   pnpm --filter @ab/api exec tsx scripts/restore.ts <dump-file> <target-url>
 *
 * The target must already exist. Nothing here touches the source database.
 */

const COUNTED_TABLES = [
  "tenants",
  "users",
  "contacts",
  "conversations",
  "messages",
  "leads",
  "knowledge_items",
  "config_versions",
  "tenant_channels",
];

function redactTargetUrl(raw: string): string {
  try {
    const parsed = new URL(raw);
    if (parsed.password) parsed.password = "***";
    return parsed.toString();
  } catch {
    return "[redacted]";
  }
}

function countRows(url: string, table: string): number {
  const out = execFileSync("psql", [url, "-tAc", `select count(*) from ${table}`], {
    encoding: "utf8",
  }).trim();
  return Number(out);
}

const [dumpFile, targetUrl] = process.argv.slice(2);

if (!dumpFile || !targetUrl) {
  console.error("usage: tsx scripts/restore.ts <dump-file> <target-database-url>");
  process.exit(1);
}
if (!existsSync(dumpFile)) {
  console.error(`[restore] dump not found: ${dumpFile}`);
  process.exit(1);
}

const sourceUrl = process.env.DATABASE_URL;
if (!sourceUrl) {
  console.error("[restore] DATABASE_URL is required to compare row counts");
  process.exit(1);
}

console.log(`[restore] restoring ${dumpFile} → ${redactTargetUrl(targetUrl)}`);
const restore = spawnSync(
  "pg_restore",
  ["--no-owner", "--clean", "--if-exists", `--dbname=${targetUrl}`, dumpFile],
  { encoding: "utf8" },
);

if (restore.status !== 0) {
  // pg_restore exits 1 when it printed errors for individual objects; the row
  // count comparison below is the real verdict.
  console.warn(`[restore] pg_restore exit=${restore.status}`);
  if (restore.stderr) console.warn(restore.stderr.trim());
  if ((restore.status ?? 0) >= 2 || restore.status === null) {
    console.error("[restore] FAIL — pg_restore could not run");
    process.exit(1);
  }
}

let failed = false;
console.log("[restore] row count comparison (source vs restored):");

for (const table of COUNTED_TABLES) {
  const source = countRows(sourceUrl, table);
  const restored = countRows(targetUrl, table);
  const ok = source === restored;
  if (!ok) failed = true;
  console.log(`  ${ok ? "OK  " : "FAIL"} ${table.padEnd(20)} source=${source} restored=${restored}`);
}

if (failed) {
  console.error("[restore] FAIL — row counts do not match");
  process.exit(1);
}
console.log("[restore] PASS — all row counts match");
