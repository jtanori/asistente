# #182 — Onboarding gate at `/` (plan v2)

**Date:** 2026-12-27  
**Status:** Plan approved (decisions confirmed); implementation amended on PR #183.  
**Issue:** #182 — `feat(dashboard): lock app behind onboarding at / until setup is completed`  
**Related:** `docs/planning/production-ready-v1/onboarding-flow.md` (untracked product spec), #156, #158, #159, #161/#165.

## 1. Problem and scope evaluation

### Observed behavior

After login (or sign-out/sign-in), the dashboard always lands at `/` and renders
Bandeja. Onboarding is opt-in: the only entry point is the `OnboardingBanner`
inside `/asistente?tab=resumen`, plus direct visits to `/onboarding`.

### Required behavior (from the operator)

- Onboarding must **not** be a redirect.
- If the authenticated tenant has not taken onboarding, `GET /` must serve the
  onboarding UI at URL `/`.
- Onboarding stays served at `/` until the gate is passed.
- While the gate is locked, any other auth-gated page except
  `/cambiar-password` redirects to `/`.
- `/cambiar-password` remains accessible; password changes do not restart
  onboarding.
- After the gate is passed, `/` serves the normal app and `/onboarding` remains
  available for review.

### What made the first implementation fragile

- We inferred lock state from `settings.published`. Production
  `bootstrap-tenant.ts` inserts a published v1 config immediately, so that
  cannot prove the owner took onboarding. An explicit persisted flag is needed.
- Serving onboarding at `/` required a middleware rewrite to the ACME route
  because `/` still lives under the legacy root layout while onboarding lives
  under `(acme)`. Next 15 normalizes loopback hosts (`127.0.0.1` →
  `localhost`) inside `NextURL`; running `next start -H 127.0.0.1` made the
  rewrite look cross-origin and lost the host-only session cookie. Production
  binds `-H 0.0.0.0`; the E2E server must mirror that, and middleware must use
  Next's request URL origin rather than Host/X-Forwarded-Host.
- The first implementation failed open when `/api/onboarding/status` was
  unavailable/unexpected, which could bypass the gate during an API outage or
  deployment skew.
- The first completion transition was a best-effort client call after publish,
  with a separate button for already-published bootstrap tenants. It needs a
  clear, server-authoritative transition and audit trail.
- Locked onboarding at `/` needs a logout action and must not expose a dead
  "Volver a Resumen" link.

## 2. Scope

### In scope

- Persisted tenant gate state: `tenants.onboarding_completed_at` (nullable
  timestamp) with Drizzle migration/snapshot.
- Authenticated API endpoints:
  - `GET /api/onboarding/status` → `{ complete: boolean }`.
  - `POST /api/onboarding/complete` → sets `onboarding_completed_at` only when
    the tenant has a published config; idempotent; returns `{ ok, complete }`
    or `409 { error: "onboarding_incomplete" }`; writes an audit entry.
- Middleware gate (Node runtime) with a routing matrix (table below).
- Focused onboarding served at `/` via internal rewrite:
  - root-surface step navigation keeps URL on `/?step=N`;
  - step 7 completion action / automatic completion after onboarding publish;
  - logout on the focused shell when served at `/`;
  - full-document navigation after completion/publish so the gate is
    re-evaluated and the root layout switches cleanly.
- Tests: middleware unit tests, API integration tests, onboarding rendering
  tests, Playwright gate E2E with a mock status API server, plus updates to
  existing onboarding/auth/legal/route-smoke tests.
- Docs: dashboard README, issue/deploy notes for the migration and lock impact.

### Out of scope / explicitly deferred

- Role/owner permission enforcement for onboarding (staff/operator read-only
  behavior remains a follow-up; see open decisions).
- Locking Fastify API endpoints for locked tenants. This is a UI routing gate;
  API endpoints remain token-authenticated and are the security boundary.
- Persisting the simulator/preview completion (`onboarding.try.*` is
  `sessionStorage` today) or server-enforcing every onboarding readiness check.
- Replacing the middleware rewrite with route-level conditional rendering;
  revisit after #158/#159 move `/` into the ACME root layout.
- Online ARCO/owner export/delete or other deferred product gaps.
- Production deployment (separate operator step).

## 3. Gate contract

### Gate state

`tenants.onboarding_completed_at` is the single source of truth:

- `NULL` → locked.
- non-`NULL` → unlocked; never automatically reset by login/logout or password
  reset.

### What lifts the lock

Gate passes only through `POST /api/onboarding/complete`, which requires an
existing published config for the tenant:

1. **New tenant / onboarding publish:** after `POST /api/settings/publish`
   succeeds in the onboarding wizard, the wizard calls
   `POST /api/onboarding/complete`. If that call fails, the published config is
   preserved and the wizard shows the step-7 **Completar puesta en marcha**
   action so the owner can retry.
2. **Existing published config (e.g. bootstrap tenants):** step 7 shows
   **Completar puesta en marcha** when the tenant is not complete and has no
   draft to publish. Clicking it calls `POST /api/onboarding/complete`.

Completion does **not** require WhatsApp to be connected/active. A completed
tenant with an inactive/disconnected channel lands on `/` (Bandeja today, Home
after #158), matching the product entry-flow table.

### Explicit limitation

The gate does not server-verify the preview smoke test (`tryDone` is
sessionStorage) or future gap fields. It records an explicit owner completion
transition after a published config exists. If the product later requires
stricter readiness, persist the missing state server-side and extend
`/complete` validation.

## 4. Data model and API

### Migration

```sql
ALTER TABLE "tenants" ADD COLUMN "onboarding_completed_at" timestamp;
```

- Existing tenants (including bootstrapped published tenants) start `NULL` and
  are therefore locked until they pass the gate. This is intentional so the
  operator's current tenant sees onboarding after deploy.
- Rollback is safe: the nullable column is ignored by older code.

### Endpoints

- `GET /api/onboarding/status` (authenticated):
  - returns `{ "complete": boolean }` based on the tenant's timestamp;
  - `Cache-Control: no-store`.
- `POST /api/onboarding/complete` (authenticated):
  - single atomic conditional update requiring a published config; preserves the
    first timestamp if already set;
  - if no published config exists, `409 { "error": "onboarding_incomplete" }`;
  - writes audit action `onboarding.completed` (tenant, actor user id, no PII);
  - idempotent response `{ "ok": true, "complete": true }`.
- No changes to `/api/settings/publish` semantics; onboarding orchestration calls
  `/complete` explicitly.

## 5. Middleware routing matrix

Runtime: Node.js middleware (`config.runtime = "nodejs"`) so runtime
`API_BASE_URL` is available in the container. Matcher stays:
`/((?!api|_next/static|_next/image|favicon.ico).*)`.

Status probe: `GET ${API_BASE_URL}/api/onboarding/status` with
`Authorization: Bearer <ab_token>`, `cache: "no-store"`, timeout ~1.5–2 s.
**Failure policy: fail closed** (unknown/unavailable status is treated as
locked; API-first deploy order is required).

| Request | Middleware action |
|---|---|
| No token, public path (`/login`, `/privacy-policy`, `/terms`, `/data-rights`) | Next (public) |
| No token, any other path | Redirect `/login` with safe `next` (existing behavior) |
| Token, `/login` | Resolve safe `next` else `/` (existing redirect; next request applies gate) |
| Token, `/cambiar-password` | Next — always allowed |
| Token, public legal path | Next — public, even when locked |
| Token, `/` unlocked | Next — normal app (`/` Bandeja today) |
| Token, `/` locked | Internal rewrite to `/onboarding${search}` at origin from `request.url`, with internal request header `x-wasistant-onboarding-root: 1`; browser URL stays `/` |
| Token, any other auth-gated path locked | Redirect to `/` (query not preserved; path normalized for trailing slash checks) |
| Token, any other auth-gated path unlocked | Next |

Implementation notes:

- **Origin:** use `request.url` / `request.nextUrl` origin, never
  Host/X-Forwarded-Host, to avoid host header injection and cross-host redirect
  drift. Document Next 15's loopback normalization and run E2E `next start` with
  `-H 0.0.0.0` (matching production Dockerfile).
- **Internal header:** strip any client-supplied
  `x-wasistant-onboarding-root` before setting it on rewrites; never expose
  data through it.
- **RSC/prefetch requests:** middleware runs for them too; preserve Next's
  internal headers when rewriting. Step navigation is client `router.replace`
  to `/?step=N` and must be verified in E2E.
- **Status probe errors:** fail closed with a short timeout; `/` becomes
  onboarding and other pages redirect `/`. Password change/public legal remain
  accessible.
- **`/login` chain:** an authenticated `/login?next=/asistente` may redirect to
  `/asistente`, then redirect to `/` while locked; acceptable, covered by
  middleware tests.

## 6. Onboarding root-surface behavior

- `app/(acme)/onboarding/page.tsx` reads the internal header and passes
  `rootSurface` to `OnboardingWizard`.
- `rootSurface === true`:
  - step navigation updates `/?step=N`, not `/onboarding?step=N`;
  - "Volver a Resumen" is hidden; the focused header shows **Salir** (logout,
    through the unsaved-changes guard);
  - after publish/completion, `Ir a la Bandeja` uses full-document navigation
    to `/` so middleware re-evaluates the gate and the app root layout loads.
- `rootSurface === false` (`/onboarding` unlocked review):
  - existing behavior and `/onboarding?step=...` navigation remain.
- Onboarding page fetches `onboarding/status` with the existing bootstrap
  requests; status failure leaves the gate enforced (middleware fail-closed) and
  does not fabricate completion. Step 7 shows Finish only when a published
  config exists and completion is not yet recorded.
- Logout uses `/api/logout`, clears knowledge drafts, and hard-navigates to
  `/login`; unsaved edits prompt the existing save/discard dialog.

## 7. Tests and evidence

### Unit

- Middleware (mock `fetch`):
  - locked `/` rewrite includes search and internal header; other auth-gated
    paths redirect `/`; query/trailing slash normalization; unknown routes
    while locked redirect `/`;
  - `/cambiar-password`, public legal routes, and `/login` token paths;
  - unlocked passthrough;
  - status probe 500/timeout → fail closed;
  - status request carries Bearer token/no-store and does not run for public
    paths/password change.
- API integration (`DATABASE_URL_TEST`):
  - status initially false; `/complete` without published config returns 409;
  - after publishing or restoring published config, `/complete` sets timestamp
    and returns complete; repeated call idempotent; status true;
  - unauthenticated status/complete 401; tenant isolation; audit row written.
- Onboarding wizard root-surface/unit/static tests where practical.

### E2E (Playwright + mock status API)

- Mock API server at `API_BASE_URL` for status (`token` containing `locked` →
  `complete: false`, control endpoint to unlock) and readiness; browser API
  calls continue to use `page.route` mocks. Playwright `next start` uses
  `-H 0.0.0.0` so internal rewrites match production host behavior.
- Locked tenant:
  - `/` shows onboarding at `/` (no redirect), step 1; no app shell;
  - `/?step=4` shows step 4; step navigation updates `/?step=N`;
  - `/asistente`, `/settings/legal`, `/onboarding?step=4` redirect `/`;
  - `/cambiar-password` and public legal routes remain reachable;
  - logout button visible.
- Completion:
  - already-published bootstrap state shows **Completar puesta en marcha**;
    clicking it unlocks `/` → Bandeja and leaves `/onboarding` available;
  - onboarding publish flow calls `/complete` and unlocks `/`.
- Password-change/reset: completion flag is untouched; locked tenant changing
  password still lands onboarding at `/`; completed tenant remains unlocked.
- Existing onboarding/auth/legal/session-guard/ui-quality/i18n E2E updated for
  status/complete mocks; route smoke still verifies unauthenticated public and
  login redirects.

### Local/CI gate policy

- Local per `.agent-local.md`: targeted typecheck/lint/unit tests only; full
  `pnpm verify`, build, route smoke, API integration, and Playwright E2E stay in
  CI (authoritative).
- PR must list exact local checks and CI result; never claim skipped checks
  passed.

## 8. Rollout / deployment notes

- Migration runs in API pre-deploy (`pnpm --filter @ab/database db:migrate`).
- CI deploys API before dashboard; fail-closed middleware requires the status
  endpoint to exist before new dashboard traffic.
- Existing tenants start locked and see onboarding at `/`; completing step 7
  (or publishing from onboarding) unlocks without changing their config data.
- Update `apps/dashboard/README.md` and issue #182 with the final behavior and
  fail-closed policy.
- Current PR #183 / branch `feat/onboarding-gate-182` is paused pending plan
  approval; CI was green on `0f1f3bb` for the prior fail-open plan, not for the
  amended fail-closed/atomic-completion plan.

## 9. Decisions (confirmed 2026-12-27)

1. **Gate pass criteria:** published config + explicit completion is sufficient
   for now; server-enforcing knowledge/preview readiness is deferred.
2. **Existing tenants:** all existing tenants start locked after migration (no
   backfill); they unlock by completing onboarding.
3. **Staff/operators:** the same lock applies to all authenticated tenant users
   for now; role-specific onboarding permissions remain a follow-up.
4. **Probe failure policy:** fail closed on non-OK, malformed, or unreachable
   status responses; API must deploy before dashboard (CI order already does).
