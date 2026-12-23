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
#
# Two failure modes this script must never have (both were observed while
# writing it):
#   * talking to a *stale* server on a fixed port and reporting the old
#     build as green — so the port is chosen free, and an already-used
#     DASHBOARD_SMOKE_PORT is a hard error;
#   * hanging when `next start` dies (e.g. EADDRINUSE) — so the readiness
#     loop aborts as soon as the child exits.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/apps/dashboard"

if [ ! -d .next ]; then
  echo "!! dashboard build not found (.next). Run: pnpm --filter @ab/dashboard build" >&2
  exit 1
fi

port_in_use() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

free_port() {
  if command -v node >/dev/null 2>&1; then
    node -e 'const s=require("net").createServer();s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>console.log(p))})'
    return
  fi
  local candidate
  for candidate in $(seq 3107 3160); do
    if ! port_in_use "$candidate"; then
      echo "$candidate"
      return
    fi
  done
  return 1
}

if [ -n "${DASHBOARD_SMOKE_PORT:-}" ]; then
  PORT="$DASHBOARD_SMOKE_PORT"
  if port_in_use "$PORT"; then
    echo "!! DASHBOARD_SMOKE_PORT=$PORT is already in use." >&2
    echo "   Refusing to test a server this script did not start (it could be a stale build)." >&2
    exit 1
  fi
else
  PORT="$(free_port)" || { echo "!! no free port for the smoke server" >&2; exit 1; }
fi
BASE="http://127.0.0.1:$PORT"

LOG="$(mktemp -t dashboard-smoke.XXXXXX.log)"
npx next start -p "$PORT" -H 127.0.0.1 >"$LOG" 2>&1 &
SERVER_PID=$!
cleanup() {
  kill "$SERVER_PID" 2>/dev/null || true
  wait "$SERVER_PID" 2>/dev/null || true
  rm -f "$LOG"
}
trap cleanup EXIT INT TERM

# Wait for the server to accept connections (max ~15 s), aborting early if it
# died (bad port, broken build, missing env).
ready=0
for _ in $(seq 1 30); do
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    echo "!! dashboard server exited during startup; log:" >&2
    cat "$LOG" >&2
    exit 1
  fi
  if curl -s -o /dev/null "$BASE/login" 2>/dev/null; then
    ready=1
    break
  fi
  sleep 0.5
done
if [ "$ready" -ne 1 ]; then
  echo "!! dashboard did not start on port $PORT; log:" >&2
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

check_trailing_slash() { # path (with trailing slash)
  local path="$1"
  local got location canonical="${1%/}"
  got="$(curl -s -o /dev/null -w '%{http_code}' "$BASE$path")"
  location="$(curl -s -o /dev/null -w '%{redirect_url}' "$BASE$path")"
  if [ "$got" = "200" ] || { [ "$got" = "308" ] && [ "${location%/}" = "$BASE$canonical" ]; }; then
    printf '  ✓ %s -> %s (not /login)\n' "$path" "$got"
  else
    printf '  ✗ %s -> %s redirect=%s (want 200 or 308 to %s, not /login)\n' "$path" "$got" "$location" "$canonical" >&2
    failures=$((failures + 1))
  fi
}

check /privacy-policy 200 "public legal page without session"
check /terms 200 "public legal page without session"
check /data-rights 200 "public legal page without session"
check_trailing_slash /privacy-policy/
check_trailing_slash /terms/
check_trailing_slash /data-rights/
check "/terms?x=1" 200 "public legal page ignores query strings"
check /login 200 "login without session"
check /conversations 307 "protected page redirects to login"
check / 307 "protected root redirects to login"
check /asistente 307 "protected assistant redirects to login"
check /knowledge 307 "protected legacy knowledge redirects to login"
check /settings 307 "protected legacy settings redirects to login"
check /Terms 307 "route allow-list is case-sensitive"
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
