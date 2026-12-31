#!/usr/bin/env bash
# Smoke test for the dashboard middleware (apps/dashboard/middleware.ts).
#
# Asserts over HTTP against a production build (`next start`):
#   * public legal pages  -> 200 without a session cookie
#   * protected pages     -> 307 to /login (with safe internal next) without cookie
#   * /login with cookie  -> 307 to safe next or / (already signed in)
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
# Middleware redirects use Next request.url host (localhost in next start).
REDIRECT_BASE="http://localhost:$PORT"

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

check_redirect() { # path, expected_status, expected_location, description, [cookie]
  local path="$1" want_status="$2" want="$3" desc="$4" cookie="${5:-}"
  local got location
  if [ -n "$cookie" ]; then
    got="$(curl -s -o /dev/null -w '%{http_code}' -H "Cookie: $cookie" "$BASE$path")"
    location="$(curl -s -o /dev/null -w '%{redirect_url}' -H "Cookie: $cookie" "$BASE$path")"
  else
    got="$(curl -s -o /dev/null -w '%{http_code}' "$BASE$path")"
    location="$(curl -s -o /dev/null -w '%{redirect_url}' "$BASE$path")"
  fi
  if [ "$got" = "$want_status" ] && [ "$location" = "$want" ]; then
    printf '  ✓ %s -> %s %s\n' "$path" "$got" "$location"
  else
    printf '  ✗ %s -> %s redirect=%s (want %s to %s) — %s\n' "$path" "$got" "$location" "$want_status" "$want" "$desc" >&2
    failures=$((failures + 1))
  fi
}

check_header() { # path, header, expected pattern, description
  local path="$1" header="$2" expected="$3" desc="$4"
  local value
  value="$(curl -s -D - -o /dev/null "$BASE$path" | tr -d '\r' | grep -i "^${header}:" | head -n 1 | sed 's/^[^:]*:[[:space:]]*//;s/[[:space:]]*$//')"
  local ok=0
  if [ "$(printf '%s' "$header" | tr '[:upper:]' '[:lower:]')" = "referrer-policy" ]; then
    if [ "$(printf '%s' "$value" | tr '[:upper:]' '[:lower:]')" = "$(printf '%s' "$expected" | tr '[:upper:]' '[:lower:]')" ]; then
      ok=1
    fi
  elif printf '%s' "$value" | grep -qi -- "$expected"; then
    ok=1
  fi
  if [ "$ok" -eq 1 ]; then
    printf '  ✓ %s header %s %s\n' "$path" "$header" "$expected"
  else
    printf '  ✗ %s header %s (got=%s want=%s) — %s\n' "$path" "$header" "$value" "$expected" "$desc" >&2
    failures=$((failures + 1))
  fi
}

check_header /login Cache-Control no-store "login response must not be cached"
check_header /login Referrer-Policy no-referrer "login page must not leak query referrers"
check_header /cambiar-password Cache-Control no-store "password page response must not be cached"
check_header /cambiar-password Referrer-Policy no-referrer "password page must not leak email query referrers"
check /privacy-policy 200 "public legal page without session"
check /terms 200 "public legal page without session"
check /data-rights 200 "public legal page without session"
check_trailing_slash /privacy-policy/
check_trailing_slash /terms/
check_trailing_slash /data-rights/
check "/terms?x=1" 200 "public legal page ignores query strings"
check /login 200 "login without session"
check / 200 "public marketing landing at / without session"
check "/?c=conv-1" 200 "landing at / ignores protected deep-link query without session"
check /marketing/restaurant-hero.jpg 200 "public marketing asset without session"
check_redirect /landing 307 "$REDIRECT_BASE/" "direct landing canonicalizes to root"
check_redirect /landing/ 307 "$REDIRECT_BASE/" "trailing-slash landing canonicalizes to root"

landing_body="$(curl -s "$BASE/")"
if printf '%s' "$landing_body" | grep -q "Tu WhatsApp atiende"; then
  printf '  ✓ / renders landing hero copy\n'
else
  printf '  ✗ / did not render landing hero copy\n' >&2
  failures=$((failures + 1))
fi
if printf '%s' "$landing_body" | grep -q "admin@demo.local\|Casa Pelícano"; then
  printf '  ✗ / leaked operator shell/tenant data\n' >&2
  failures=$((failures + 1))
else
  printf '  ✓ / contains no operator shell/tenant data\n'
fi
check_redirect /inbox 307 "$REDIRECT_BASE/login?next=%2Finbox" "protected final inbox redirects to login"
check_redirect "/inbox?c=conv-1" 307 "$REDIRECT_BASE/login?next=%2Finbox%3Fc%3Dconv-1" "inbox deep link query is preserved"
check_trailing_slash /inbox/
check_redirect /leads 307 "$REDIRECT_BASE/login?next=%2Fleads" "protected final leads redirects to login"
check_redirect /catalog 307 "$REDIRECT_BASE/login?next=%2Fcatalog" "protected final catalog redirects to login"
check_redirect /knowledge 307 "$REDIRECT_BASE/login?next=%2Fknowledge" "protected final knowledge redirects to login"
check_redirect /assistant 307 "$REDIRECT_BASE/login?next=%2Fassistant" "protected final assistant redirects to login"
check_redirect /settings 307 "$REDIRECT_BASE/login?next=%2Fsettings" "protected final settings redirects to login"
check_redirect /settings/legal 307 "$REDIRECT_BASE/login?next=%2Fsettings%2Flegal" "protected legal editor redirects to login"
check_redirect /onboarding 307 "$REDIRECT_BASE/login?next=%2Fonboarding" "protected onboarding redirects to login"
check_redirect /conversations 307 "$REDIRECT_BASE/login?next=%2Fconversations" "protected existing conversation route redirects to login"
check_redirect /asistente 307 "$REDIRECT_BASE/login?next=%2Fasistente" "protected existing assistant route redirects to login"
check_redirect /Terms 307 "$REDIRECT_BASE/login?next=%2FTerms" "route allow-list is case-sensitive"
# Note: the middleware only checks that the session cookie is *present*; it
# does not verify the JWT. That is deliberate (the API is the auth boundary:
# every /api/* route and the Fastify API validate the token). These assertions
# therefore document presence-only behaviour — they are not security checks.
check_redirect /login 307 "$REDIRECT_BASE/" "login with session redirects to /" "ab_token=smoke-test"
check_redirect "/login?next=%2Fprivacy-policy" 307 "$REDIRECT_BASE/privacy-policy" "login with session follows safe next" "ab_token=smoke-test"
check_redirect "/login?next=https%3A%2F%2Fevil.example" 307 "$REDIRECT_BASE/" "login with session rejects external next" "ab_token=smoke-test"
check_redirect "/login?next=%2F%2Fevil.example" 307 "$REDIRECT_BASE/" "login with session rejects protocol-relative next" "ab_token=smoke-test"

if [ "$failures" -gt 0 ]; then
  echo "check-dashboard-routes: $failures failure(s)" >&2
  exit 1
fi

echo "check-dashboard-routes OK"
