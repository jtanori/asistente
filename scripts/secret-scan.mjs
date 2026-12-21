#!/usr/bin/env node
/**
 * Local equivalent of `gitleaks detect` (CI runs the real gitleaks action).
 * Scans tracked files for committed secrets; exits non-zero on any hit.
 *
 *   pnpm secrets
 */
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";

const PATTERNS = [
  ["private key block", /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/],
  ["AWS access key id", /\bAKIA[0-9A-Z]{16}\b/],
  ["GitHub token", /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ["Slack token", /\bxox[baprs]-[A-Za-z0-9-]{10,}/],
  ["JWT", /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ["hex secret (64+)", /\b[a-f0-9]{64,}\b/i],
  ["quoted secret assignment", /(password|secret|api[_-]?key|token)\s*[:=]\s*["'][^"']{16,}["']/i],
];

/** Test fixtures intentionally contain fake credentials. */
const ALLOW = [
  /(^|\/)test\//,
  /\.test\./,
  /eval-questions\.json$/,
  /lock.*\.ya?ml$/,
  /package-lock\.json$/,
];

function trackedFiles() {
  return execFileSync("git", ["ls-files"], { encoding: "utf8" })
    .split("\n")
    .filter(Boolean);
}

const violations = [];

// A tracked .env is itself the failure (C5/secret hygiene).
for (const file of trackedFiles()) {
  if (file === ".env" || file.endsWith("/.env")) {
    violations.push({ file, rule: "tracked .env", line: 0, sample: "" });
  }
}

for (const file of trackedFiles()) {
  if (ALLOW.some((pattern) => pattern.test(file))) continue;

  let source;
  try {
    if (statSync(file).size > 1_000_000) continue;
    source = readFileSync(file, "utf8");
  } catch {
    continue;
  }

  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    for (const [rule, pattern] of PATTERNS) {
      if (pattern.test(line)) {
        violations.push({ file, rule, line: i + 1, sample: line.trim().slice(0, 80) });
        break;
      }
    }
  }
}

if (violations.length > 0) {
  console.error(`[secrets] FAIL — ${violations.length} potential secret(s) in tracked files:`);
  for (const violation of violations) {
    console.error(`  ${violation.file}:${violation.line} [${violation.rule}] ${violation.sample}`);
  }
  process.exit(1);
}

console.log("[secrets] OK — no committed secrets found in tracked files");
