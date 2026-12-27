# #182 — Adversarial review of onboarding gate plan

**Scope:** review of `docs/planning/production-ready-v1/182-onboarding-gate.md`
(plan v2), not code acceptance.

**Post-review update:** operator confirmed decisions 1–4 (explicit completion
with published config, all existing tenants locked, same lock for all users,
fail closed). PR #183 was amended accordingly (fail-closed middleware, sanitized
root-surface header, atomic transactional completion with single audit event).

## Pass 1 — failure-mode and scope review

| # | Finding | Disposition in plan v2 |
|---|---|---|
| 1 | Inferring the gate from `settings.published` is wrong: bootstrap inserts published config v1, so a never-onboarded tenant looks complete. | Fixed: explicit `tenants.onboarding_completed_at` is the single source of truth. |
| 2 | If the gate is only checked after login, direct visits/refresh/deep links bypass it. | Fixed: middleware checks every auth-gated request; locked `/` rewrites to onboarding, other auth pages redirect `/`. |
| 3 | Rewriting `/` to `/onboarding` via Host/X-Forwarded-Host breaks on localhost/127 and opens host-header abuse. | Fixed: use Next's request URL origin; document Next 15 loopback normalization; E2E server binds `-H 0.0.0.0` like production. |
| 4 | Step navigation hardcoded to `/onboarding?step=N` would redirect/loop when onboarding is served at `/`. | Fixed: middleware passes an internal root-surface header; wizard uses `/?step=N` when served at `/`. |
| 5 | After completion, a same-URL soft link might not re-evaluate the gate/root layout. | Fixed: full-document navigation after completion/publish; E2E asserts `/` and `/onboarding` after unlock. |
| 6 | Locked onboarding shell had no logout and kept a dead "Volver a Resumen" link, trapping users. | Fixed: logout action on root surface through unsaved guard; hide summary link; test logout visibility. |
| 7 | Fail-open status probe allows bypass during API outage/skew (violates "no matter what"). | Amended: fail closed on probe failure; document API-first deploy requirement and add timeout tests. |
| 8 | Completion call after publish is best-effort; failure could leave tenant published but locked with no recovery path. | Fixed: publish preserves config, error shown, step 7 Finish button remains retry path; complete endpoint idempotent and atomic. |
| 9 | Two concurrent completion requests could create inconsistent state or overwrite timestamp. | Fixed: single conditional SQL update requiring published config and preserving first timestamp; idempotent test. |
| 10 | No audit trail for who/when lifted onboarding lock. | Fixed: write audit entry `onboarding.completed` with actor/tenant. |
| 11 | Any authenticated user can call `/complete`; product doc says operators should not edit/activate setup. | Deferred: role permissions are explicitly out of scope for #182 (open decision #3); endpoint remains consistent with current API auth model. |
| 12 | Gate is UI routing only; locked user could call Fastify APIs directly with token. | Accepted and documented: API token auth remains security boundary; issue #182 is a page-routing onboarding gate, not API authorization. |
| 13 | Completion flag does not prove preview/knowledge steps; `tryDone` is sessionStorage. | Accepted limitation documented; open decision #1 asks whether to tighten server readiness later. |
| 14 | Existing tenants have `NULL` flag after migration and all become locked. | Intentional per operator observation; documented deploy impact and rollback safety; open decision #2 to confirm. |
| 15 | Middleware status call on every protected/RSC request adds latency and an availability dependency. | Accepted for V1; short timeout, only auth-gated paths, public/password excluded; fail-closed documented; future optimization/caching noted. |
| 16 | Browser/Playwright gate test was brittle because mock API only lives server-side while browser uses page.route. | Fixed: dedicated mock API server for status/complete readiness plus unique tokens and unlock control; existing browser mocks unchanged. |
| 17 | Changing E2E server host binding can mask production divergence. | Amended: bind `-H 0.0.0.0` to match production Docker; keep route-smoke redirect tests unchanged; document the Next loopback quirk. |
| 18 | Internal root-surface header could be spoofed by a client request. | Fixed: strip incoming header before setting it on rewrite; header carries no data and is not an auth boundary. |
| 19 | Polyfill/non-Next origin redirect could produce absolute URLs to internal host in production. | Fixed: always use request URL origin (internal `0.0.0.0`/domain view) and avoid absolute location drift; E2E covers browser URL/cookies. |
| 20 | `/onboarding?step=4` while locked redirects to `/` and loses `step`. | Accepted per operator requirement ("any other page redirects to /"); `/` onboarding resumes default/incomplete step; locked root `/?step=` retains query. |

## Pass 2 — residual risk check

- **Deployment skew:** fail-closed means new dashboard must never roll before
  new API. CI already deploys `api` then `dashboard`; plan records this as a
  release precondition.
- **Status probe timeout:** timeout ~1.5–2 s; if API is slow, authenticated
  pages go to onboarding/error. This is the deliberate fail-closed tradeoff;
  open decision #4 allows the operator to choose fail-open if availability is
  prioritized over strictness.
- **Open product decisions:** #1–#4 are explicitly listed in the plan; they do
  not block plan review but must be confirmed before amended implementation.
- **Future cleanup:** once #158/#159 move `/` into the ACME root layout,
  middleware rewrite can be replaced by route-level conditional rendering or a
  shared gate component; plan keeps gate logic/endpoints isolated so cleanup is
  contained. No new abstraction is needed now.

## State-of-the-art comparison

| Area | Current/standard practice | Plan v2 position |
|---|---|---|
| Gate source of truth | Explicit server-side tenant state, not inferred UI/config data | `tenants.onboarding_completed_at` on tenant; API status endpoint |
| Enforcement point | Central middleware/route guard + server-authorized mutations | Node middleware gate for all auth-gated pages + authenticated completion endpoint |
| Failure mode | Auth/routing gates generally fail closed; public auth routes remain open | Fail closed on status probe failure; `/cambiar-password` and public legal remain available |
| State transition | Atomic, idempotent, auditable server transition | Conditional SQL update requiring published config + audit event + idempotence |
| UI routing | Prefer route-level conditional rendering in App Router; avoid rewrites when layouts permit | Middleware rewrite is accepted as a scoped bridge because `/` is legacy root layout while onboarding is `(acme)`; documented cleanup after #158/#159 |
| Host/proxy correctness | Never trust Host/X-Forwarded-Host for internal routing; use framework-normalized origin | Uses `request.url` origin; documents Next 15 loopback normalization; E2E mirrors production bind |
| Session/auth boundaries | Page gate is UX; API remains authorization boundary | Explicitly documented; no fake security claim; role/permission gap deferred |
| Testing | Unit middleware/probe, API integration with real DB migration, browser E2E for redirects/rewrite/completion | Planned at each layer; mock API only for middleware server-side probe; full CI gate authoritative |
| Observability/audit | Audit security/lifecycle transitions | Audit entry for onboarding completion; docs include deployment order/lock impact |

### Directions confirmed

- The plan matches modern server-authoritative gating practice after amendments
  (explicit flag, fail-closed, atomic/auditable transition, layered tests).
- The middleware rewrite is a justified temporary adaptation to the repository's
  current dual-root-layout migration state; it is not the end-state design.
- Open product choices (#1–#4) are the only items requiring operator
  confirmation before amending implementation.
