#!/usr/bin/env bash
# Runs exactly the steps in .github/workflows/ci.yml, locally.
#   pnpm ci:local
set -euo pipefail
cd "$(dirname "$0")/.."

# Integration tests need a real Postgres; default to the local dev database.
export DATABASE_URL_TEST="${DATABASE_URL_TEST:-postgresql://postgres:postgres@127.0.0.1:55432/automation_test}"

if command -v psql >/dev/null 2>&1; then
  if ! psql "$DATABASE_URL_TEST" -tAc "select 1" >/dev/null 2>&1; then
    echo "!! test database is not reachable: $DATABASE_URL_TEST" >&2
    echo "   start it with: pnpm db:up   (or set DATABASE_URL_TEST)" >&2
    exit 1
  fi
fi

echo "==> typecheck"
pnpm typecheck

echo "==> lint"
pnpm lint

echo "==> unit tests"
# Clear the integration database URL so the DB-gated suites skip here; the
# next step runs them for real.
DATABASE_URL_TEST= pnpm test

echo "==> integration tests (real Postgres: $DATABASE_URL_TEST)"
DATABASE_URL_TEST="$DATABASE_URL_TEST" pnpm --filter @ab/api test

echo "==> dashboard build"
pnpm --filter @ab/dashboard build

echo "==> production dependency audit (accepted findings allow-listed in C5)"
pnpm audit:gate

echo "==> secret scan"
pnpm secrets

echo ""
echo "ci:local OK"
