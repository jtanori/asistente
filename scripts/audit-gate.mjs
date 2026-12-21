#!/usr/bin/env node
/**
 * Runs `pnpm audit --prod` and fails on anything that is not explicitly
 * accepted in docs/security/dependency-audit.md (C5).
 *
 * A documented acceptance is not the same as silence: a NEW advisory — at any
 * severity — breaks this gate and therefore CI.
 */
import { spawnSync } from "node:child_process";

/** Advisory IDs accepted in docs/security/dependency-audit.md (C5). */
const ACCEPTED = new Set([
  "GHSA-qx2v-qp2m-jg93", // postcss: </style> XSS (build-time, first-party CSS)
  "GHSA-6g55-p6wh-862q", // postcss: sourceMappingURL file read (build-time)
  "GHSA-fxqj-rqcc-2cmp", // postcss: incomplete fix of the above
  "GHSA-r28c-9q8g-f849", // postcss: source map path traversal (build-time)
  "GHSA-mrhx-c7xc-m3w5", // zod: memory exhaustion (bounded by bodyLimit 100 KiB)
]);

const result = spawnSync("pnpm", ["audit", "--prod", "--json"], {
  encoding: "utf8",
  maxBuffer: 10 * 1024 * 1024,
});

let payload;
try {
  payload = JSON.parse(result.stdout);
} catch {
  console.error("[audit-gate] could not parse `pnpm audit --prod --json` output");
  process.exit(1);
}

const advisories = Object.values(payload.advisories ?? {});
const unaccepted = advisories.filter((advisory) => {
  const id = String(advisory.url ?? "").split("/").pop();
  return !ACCEPTED.has(id);
});

const counts = payload.metadata?.vulnerabilities ?? {};
console.log(
  `[audit-gate] ${advisories.length} advisories (${counts.high ?? 0} high, ${counts.moderate ?? 0} moderate, ${counts.critical ?? 0} critical) — ${ACCEPTED.size} accepted in docs/security/dependency-audit.md`,
);

if (unaccepted.length > 0) {
  console.error("[audit-gate] FAIL — new advisories must be triaged before they reach CI:");
  for (const advisory of unaccepted) {
    const id = String(advisory.url ?? "").split("/").pop();
    console.error(`  [${advisory.severity}] ${advisory.module_name}: ${advisory.title}`);
    console.error(`           ${advisory.url}`);
  }
  process.exit(1);
}

console.log("[audit-gate] OK — every advisory is in the documented allow-list");
