#!/usr/bin/env bash
# The full acceptance gate. Run before opening a PR.
#   pnpm verify
#
# This is the single definition of the gate: CI (.github/workflows/ci.yml)
# runs the same steps (see docs/workflow-plan.md §3). Never let local and CI
# diverge — if you add a gate, add it to both. Modeled on jtanori/rust-admin
# scripts/verify.sh.
#
# Honesty rule: a skipped check is reported as SKIPPED, never as passed. The
# script exits non-zero if any required check could not run.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# --- deterministic test environment ----------------------------------------
# apps/api/src/env.ts validates the environment at import time, and
# test/shutdown.test.ts spawns the real server. CI supplies these values in
# the workflow env block; locally we must supply the same defaults or the
# suite fails for reasons unrelated to the change (local↔CI divergence).
# None of these are secrets: they are the throwaway values from ci.yml.
: "${DATABASE_URL:=postgresql://postgres:postgres@127.0.0.1:55432/automation}"
: "${DATABASE_URL_TEST:=postgresql://postgres:postgres@127.0.0.1:55432/automation_test}"
: "${META_APP_SECRET:=ci-meta-app-secret-0123456789}"
: "${META_VERIFY_TOKEN:=ci-verify-token}"
: "${WHATSAPP_ACCESS_TOKEN:=ci-token-not-a-real-token}"
: "${WHATSAPP_API_VERSION:=v21.0}"
: "${LLM_MODE:=offline}"
: "${LLM_MODEL:=gpt-4o-mini}"
: "${JWT_SECRET:=ci-jwt-secret-0123456789-abcdefghijklmnop}"
: "${MAKE_WEBHOOK_SIGNING_SECRET:=ci-make-signing-secret}"
export DATABASE_URL DATABASE_URL_TEST META_APP_SECRET META_VERIFY_TOKEN \
  WHATSAPP_ACCESS_TOKEN WHATSAPP_API_VERSION LLM_MODE LLM_MODEL JWT_SECRET \
  MAKE_WEBHOOK_SIGNING_SECRET

SKIP_DB_TESTS="${SKIP_DB_TESTS:-0}"

db_reachable() {
  local url="$1" hostport host port
  hostport="${url##*@}"          # strip credentials
  hostport="${hostport%%/*}"     # strip database name
  host="${hostport%%:*}"
  port="${hostport##*:}"
  [ "$port" = "$hostport" ] && port=5432
  if command -v pg_isready >/dev/null 2>&1; then
    pg_isready -h "$host" -p "$port" -q
  else
    (exec 3<>"/dev/tcp/$host/$port") 2>/dev/null
  fi
}

step() { printf '\n\033[1m▶ %s\033[0m\n' "$1"; }

# --- static gate -------------------------------------------------------------
step "typecheck"
pnpm typecheck

step "lint"
pnpm lint

step "i18n dictionaries (ES/EN parity)"
pnpm i18n:check

step "design token parity (@ab/ui)"
pnpm --filter @ab/ui check:parity

step "design preview script tests"
pnpm design:test

step "workflow checks (DoD, templates, shell syntax)"
./scripts/check-workflow.sh

# --- tests -------------------------------------------------------------------
# 1) unit suites only: DATABASE_URL_TEST empty makes the DB-gated suites skip.
step "unit tests"
DATABASE_URL_TEST= pnpm test

# 2) the same suites with a real Postgres so integration tests actually run.
if [ "$SKIP_DB_TESTS" = "1" ]; then
  step "integration tests"
  echo "!! SKIPPED (SKIP_DB_TESTS=1): integration tests did NOT run." >&2
  echo "!! Do not claim the gate passed in the PR until CI runs them." >&2
elif db_reachable "$DATABASE_URL_TEST"; then
  step "tests with real Postgres (integration included)"
  pnpm --filter @ab/api test
else
  step "integration tests"
  echo "!! test database is not reachable: $DATABASE_URL_TEST" >&2
  echo "   start it with: pnpm db:up   (see docs/deployment/)" >&2
  echo "   in a sandbox without Docker, run: SKIP_DB_TESTS=1 pnpm verify" >&2
  echo "   and state in the PR that integration tests only ran in CI." >&2
  exit 1
fi

# --- build and runtime smoke -------------------------------------------------
step "dashboard build"
pnpm --filter @ab/dashboard build

step "dashboard routes smoke (middleware public/protected)"
./scripts/check-dashboard-routes.sh

step "dashboard conversation E2E (assistant vs staff)"
pnpm --filter @ab/dashboard test:e2e

# --- supply chain ------------------------------------------------------------
step "production dependency audit (accepted findings in docs/security/dependency-audit.md)"
pnpm audit:gate

step "secret scan"
pnpm secrets

echo ""
if [ "$SKIP_DB_TESTS" = "1" ]; then
  echo "⚠ all checks passed EXCEPT integration tests (skipped: no database)."
else
  echo "✓ all checks passed"
fi
