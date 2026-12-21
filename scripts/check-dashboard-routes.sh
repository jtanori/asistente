#!/usr/bin/env bash
# Smoke test for the dashboard middleware (apps/dashboard/middleware.ts).
#
# Asserts over HTTP against a production build (`next start`):
#   * public legal pages  -> 200 without a session cookie
#   * protected pages     -> 307 to /login without a session cookie
#   * /login with a cookie -> 307 to / (already signed in)
#
# Requires a prior `pnpm --filter @ab/dashboard build`. No network beyond
# localhost. This is the automated gate for issue #1 (public legal pages);
# without it the middleware allow-list is only verified by hand.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/apps/dashboard"

PORT="${DASHBOARD_SMOKE_PORT:-3107}"
BASE="http://127.0.0.1:$PORT"

if [ ! -d .next ]; then
  echo "!! dashboard build not found (.next). Run: pnpm --filter @ab/dashboard build" >&2
  exit 1
fi

# Start the production server in the background; always clean it up.
LOG="$(mktemp -t dashboard-smoke.XXXXXX.log)"
npx next start -p "$PORT" -H 127.0.0.1 >"$LOG" 2>&1 &
SERVER_PID=$!
cleanup() {
  kill "$SERVER_PID" 2>/dev/null || true
  wait "$SERVER_PID" 2>/dev/null || true
  rm -f "$LOG"
}
trap cleanup EXIT

# Wait for the server to accept connections (max ~15 s).
ready=0
for _ in $(seq 1 30); do
  if curl -s -o /dev/null "$BASE/login" 2>/dev/null; then
    ready=1
    break
  fi
  sleep 0.5
done
if [ "$ready" -ne 1 ]; then
  echo "!! dashboard did not start; log:" >&2
  cat "$LOG" >&2
  exit 1
fi

failures=0
check() { # path, expected_status, description, [cookie]
  local path="$1" want="$2" desc="$3" cookie="${4:-}"
  local got
  if [ -n "$cookie" ]; then
    got="$(curl -s -o /dev/null -w '%{http_code}' -H "Cookie: $cookie" "$BASE$path")"
  else
    got="$(curl -s -o /dev/null -w '%{http_code}' "$BASE$path")"
  fi
  if [ "$got" = "$want" ]; then
    printf '  ✓ %s -> %s\n' "$path" "$got"
  else
    printf '  ✗ %s -> %s (want %s) — %s\n' "$path" "$got" "$want" "$desc" >&2
    failures=$((failures + 1))
  fi
}

check /privacy-policy 200 "public legal page without session"
check /terms 200 "public legal page without session"
check /data-rights 200 "public legal page without session"
check /login 200 "login without session"
check /conversations 307 "protected page redirects to login"
check / 307 "protected root redirects to login"
# Note: the middleware only checks that the session cookie is *present*; it
# does not verify the JWT. That is deliberate (the API is the auth boundary:
# every /api/* route and the Fastify API validate the token). This assertion
# therefore documents presence-only behaviour — it is not a security check.
check /login 307 "login with session redirects to /" "ab_token=smoke-test"

if [ "$failures" -gt 0 ]; then
  echo "check-dashboard-routes: $failures failure(s)" >&2
  exit 1
fi

echo "check-dashboard-routes OK"
