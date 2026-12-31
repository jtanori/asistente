# #150 — Next.js 16.5 / React pattern exploration decision report

Date: 2026-12-29
Status: exploration/decision report only — **no production config or route changes**.

## 1. Decisions at a glance

| Pattern | Decision | Required version / current fit | Affected dashboard areas |
|---|---|---|---|
| PPR / `cacheComponents` + `partialPrefetching` ("holes") | **Defer** — future candidate is public legal pages (static shell + uncached legal-body Suspense hole); no production config now | `cacheComponents` stable in Next 16.0; `partialPrefetching` introduced 16.3 and requires `cacheComponents`; current dashboard is Next 15.5.31 | All routes analyzed; public legal `/privacy-policy`, `/terms`, `/data-rights` best future candidate; authenticated app routes blocked |
| React Compiler | **Defer** until Next 16 upgrade is approved; benchmark in isolated branch, evaluate annotation mode first | Stable top-level `reactCompiler` in Next 16.0 + `babel-plugin-react-compiler` 1.0.0; current Next 15 has experimental flag only | Global dashboard components (72 `useMemo`/`useCallback`/`React.memo` occurrences) |
| View Transitions | **Defer** — no meaningful route-level shared-element use case in current single-route list/board/detail flows; prototype only after upgrade | React 19.3 includes `<ViewTransition>`/`addTransitionType`; Next App Router supports with no config; `experimental.viewTransition` removed in 16.3; current Next 15 flag off | Shell nav, `/leads` list/board, `/inbox` selection, `/catalog` edit |
| Optimistic UI — `useOptimistic` (client-only) | **Adopt as a scoped follow-up candidate**, not implemented in #150 | Already available in installed React 19.3.1; no Server Actions needed | Reservation lead status/staff actions: `LeadsScreen` and `Inbox ContextPanel` |
| Optimistic UI — `useActionState` + Server Actions | **Defer/reject for current architecture** without a security-reviewed scoped issue | Available in React 19.3.1, but would replace the `/api/backend` proxy/session-header boundary | All mutations; not needed for first release |
| Turbopack 16.5 / CI build cache | **Defer** until Next 16 upgrade; no unverified speedup claim | Turbopack default in Next 16; build FS cache default in 16.3 (`.next/cache/turbopack`); current Next 15 build uses webpack | CI `Dashboard build`; ~10s current build, ephemeral GitHub Actions runner |

Overall recommendation: **keep the dashboard on Next 15.5.31 for first production release** (per #149) and do not enable any Next 16/experimental flags. The only code-level follow-up worth scheduling before an upgrade is a small client-only `useOptimistic` refinement for lead status actions; everything else waits for a scoped Next 16 upgrade decision.

## 2. Compatibility gate (evidence)

### Installed / registry versions

| Item | Version | Evidence |
|---|---|---|
| `apps/dashboard` `next` | **15.5.31** (declared `^15.1.6`) | `pnpm --filter @ab/dashboard list next --depth 0` |
| `apps/dashboard` `react` / `react-dom` | **19.3.1** | same |
| Root `next` (legacy V1 app, out of scope) | 16.4.6 | root `package.json` / `pnpm list next --depth 0` |
| npm latest `next` | **16.5.3** (`canary` 16.6.0-canary.40) | `npm view next dist-tags` (registry checked 2026-12-29) |
| npm `babel-plugin-react-compiler` / `react-compiler-runtime` | **1.0.0** | `npm view` |
| Next 16.5.3 runtime requirements | Node `>=20.9.0`, React peer `^18.2.0 || ^19.0.0`, TypeScript ≥5.1 per docs | `npm view next@16.5.3 engines/peerDependencies`, official upgrade guide |
| Repo baseline | Node ≥24, TypeScript 5.9.3, ESLint 10.17.0, `eslint-config-next` 16.5.3 | root/package manifests |

All requested Next 16.5 features exist on/after Next 16.x, but the dashboard is intentionally on Next 15 for V1 per #149. Local inspection of `next@15.5.31`'s config schema/shared defaults shows `ppr`, `cacheComponents`, `viewTransition`, `reactCompiler` only under `experimental` and all disabled/unset; no production flag is enabled in `apps/dashboard/next.config.ts`.

### Pattern requirements summary (official docs checked 2026-12-29)

| Pattern | Minimum / behavior |
|---|---|
| `cacheComponents` / PPR | Stable top-level option in **Next 16.0**; requires Node runtime (no `runtime` route segment config/edge); implements PPR by default; replace experimental `ppr` config. **16.5 docs also require explicit `partialPrefetching`** with `cacheComponents` (16.3+; unset logs a warning). |
| `partialPrefetching` | Introduced **16.3**, requires `cacheComponents`; prefetches static App Shells per route; routes reading `cookies()`/`headers()` produce session-specific shells cached per session on client. |
| React Compiler | Stable top-level `reactCompiler` in **Next 16.0**; requires `babel-plugin-react-compiler`; Next uses SWC optimization to apply compiler to relevant JSX/hook files; annotation mode `compilationMode: 'annotation'` + `'use memo'`; builds can be slower due Babel. |
| View Transitions | React **19.3** includes `<ViewTransition>` and `addTransitionType`; Next App Router supports without config; browser support needs newer View Transition APIs (Chromium 125+, recent Safari/Firefox); reduced-motion and pointer-events handling required. |
| Turbopack FS cache | Next 16 uses Turbopack by default for dev/build; build cache default **16.3** under `.next/cache/turbopack`; only helps if `.next/cache` survives between runs; CI must configure caching; containerized clean layers do not carry it unless mounted/cached. |
| Next 16 upgrade notes | `middleware.ts`/`middleware` → `proxy.ts`/`proxy` (edge not supported in proxy); `revalidateTag` requires second `cacheLife` arg; `next lint` removed; **`next build` removes `size`/`First Load JS` metrics**; async request APIs are mandatory (already compliant). |

## 3. PPR / holes fit assessment

### Route classification (from #149 baseline build output)

- **Already static (no PPR gain):** `/login`, `/cambiar-password`, `/open-source` (`○` static; `/open-source` has no API request; login/change-password are client forms).
- **Public dynamic with server data fetch:** `/privacy-policy`, `/terms`, `/data-rights` (`ƒ`, each has `export const dynamic = "force-dynamic"` and server-fetches `/api/public/legal` with `cache: "no-store"` + 1.5s timeout). This is the **best future PPR candidate**: move the legal document body into a `<Suspense>` hole while keeping the public shell/nav static; keep the fetch uncached (no shared cache) or use an explicit global cache tag invalidated on **any** legal content change — draft saves and approval/save transitions both change the public response and reset status to `draft` (`apps/api/src/routes/legal.ts`). Legal content is platform-wide, not tenant/PII; DRAFT status/ARCO contact/fallback must remain request-fresh.
- **Authenticated app screens (`ƒ`):** `/`, `/inbox`, `/leads`, `/catalog`, `/knowledge`, `/assistant`, `/settings`, `/settings/legal`, `/onboarding`.
  - **Layout blockers:** `app/(acme)/(app)/layout.tsx` (which owns all authenticated screens, including `/settings`, `/settings/legal`, `/knowledge`, `/inbox` and `/leads`) awaits `cookies()` at the top of the layout for sidebar state; `onboarding/page.tsx` awaits `headers()` for root-surface detection. With Cache Components, runtime API access must be cached or inside Suspense; a top-level layout read blocks a static shell for the whole subtree unless moved behind Suspense/handled differently.
  - **Explicit dynamic blockers:** `/settings/legal` exports `dynamic = "force-dynamic"`; public legal pages do too; `onboarding` awaits `headers()`.
  - **Client-boundary blocker:** all screen components are `"use client"` (48 client modules) and fetch via client `api()` → `/api/backend/[...path]` with httpOnly cookie + expected-session headers; PPR holes require server components handling dynamic data, not Client Components inside Suspense. Existing Suspense wrappers (`assistant`, `onboarding`, `inbox`, `cambiar-password`) are loading/useSearchParams boundaries, not server data holes.
  - **Middleware/onboarding gate:** middleware calls `GET /api/onboarding/status` with `cache: "no-store"` per authenticated request and redirects/rewrites locked tenants to `/`; auth redirects and guard headers must be preserved in any future PPR/proxy design.
- **Polling/realtime:** `/inbox` thread polls every 5s and `/leads` conversations every 15s; these are client-owned and unsuitable for server-cached holes until a scoped architecture decision.

### Caching/tenant security constraints

1. Never apply shared `use cache` to tenant/PII/API-response data without explicit tenant/user/session identifiers in the cache key and invalidation tags; keep session/auth headers authoritative.
2. Prefer uncached streaming holes behind `<Suspense>` first (static shell + request-time fetch); only cache platform-wide content with explicit tags (e.g. public legal content) and invalidation when legal content changes.
3. `use cache: private` is browser-scoped only; do not use it as a server security boundary.
4. Keep middleware/proxy auth redirects, onboarding fail-closed behavior, trailing-slash normalization and `PUBLIC_PATHS` unchanged.

**Decision: defer PPR.** If Next 16 upgrade is approved, prototype first on public legal pages (static public shell + Suspense legal-body hole without shared caching), measure direct-nav and client-nav behavior, then reconsider authenticated routes only after server-component/session migration is designed.

## 4. React Compiler assessment

- Current dashboard has **72** occurrences of `useMemo`/`useCallback`/`React.memo` across components/app; most are manual memoization for context values, data loaders and callbacks.
- Next 16 supports top-level `reactCompiler: true` or annotation mode `{ compilationMode: "annotation" }` with `'use memo'` directives; requires `babel-plugin-react-compiler` 1.0.0; docs note possible build slowdown because of Babel, mitigated by Next's SWC relevance filter.
- Current Next 15.5.31 exposes only experimental config; enabling it in production is out of scope and would violate the #149 Next 15 decision.
- **Decision: defer.** After an approved Next 16 upgrade, run an isolated benchmark branch comparing:
  1. baseline Next 16 build time/memory and output;
  2. annotation mode on selected high-rerender components (`inbox` thread/list, `assistant` preview, `onboarding` wizard, `settings` forms) with `'use memo'`;
  3. global `reactCompiler: true`;
  4. interaction timing + bundle output + existing E2E/unit tests.
  Adopt only if measurable wins exceed build-time and behavior risk; avoid blind global opt-in. No production flag in #150.

## 5. View Transitions assessment

- Installed React 19.3.1 exposes `ViewTransition` and `addTransitionType` (`node -e` check); Next 16 App Router supports them with no config; Next 15 has `experimental.viewTransition` disabled.
- Current UX has **no route-level shared element** to morph: `/leads` list/board and lead detail, `/inbox` conversation selection/thread, `/catalog` create/edit are in-route state changes (`selectedLeadId`, `selectedConversationId`, `formOpen`); shell/sidebar/bottom-nav persist across route changes; `/open-source` and legal pages have no image/gallery hero. Regular React state changes do not trigger `<ViewTransition>` (requires Transition/Suspense/navigation).
- Potential low-value candidates: crossfade `/leads` list↔board or `/inbox` conversation switch by wrapping state updates in `startTransition`; not worth adding now without a route-level continuity use case.
- Any future prototype must include: `prefers-reduced-motion: reduce` zero-duration CSS, keyboard/focus and scroll restoration checks, `::view-transition { pointer-events: none; }` interactivity check, Safari/Firefox fallback verification, and browser support validation.
- **Decision: defer** (not rejected forever); revisit only with a meaningful route/shared-element UX and after Next 16 upgrade / accessibility prototype.

## 6. Optimistic mutations assessment

### Concrete target: reservation lead status/staff actions

- `apps/dashboard/components/leads/leads-screen.tsx`:
  - `changeStatus(leadId, status)` sets `pendingLeadId`, clears notice/error, `PATCH /api/backend/leads/:id` with `{ status }`, then `await loadLeads()`, shows success notice; errors map via `ApiError`/`messageFromBody`, finally clears `pendingLeadId`.
  - `performAction(leadId, action, time?)` does the same for `confirm | propose_time | decline` with optional `proposedTime`, then refetches and clears propose form.
  - Controls are disabled per `pendingLeadId`; `loadLeads` has sequence guard `leadsSeq`; conversations poll every 15s (visibility-aware).
- `apps/dashboard/components/inbox/context-panel.tsx`: `changeLeadStatus` runs `PATCH leads/:id`, calls `onLeadUpdated()` refetch, shows notice/error; select disabled while pending.
- `api()` attaches `x-ab-expected-tenant`/`x-ab-expected-user` expected-session headers; a 409 `session_changed` dispatches the session guard event; 401 redirects to login. Any optimistic path must preserve these.

### `useOptimistic` (client-only)

- Available in React 19.3.1; does not require Server Actions or replacing the proxy.
- Design for scoped follow-up: optimistic lead status/action overlay keyed by lead id while PATCH is in flight; run update inside a Transition, keep server-authoritative `loadLeads()` reconciliation, rollback automatic when the async action throws `ApiError` (returned errors that are not thrown would not auto-rollback — current `api()` throws on non-OK, so preserve throw semantics); keep success notice only after server confirmation; do not rely on the current single `pendingLeadId` for concurrency safety — it lets a write for lead B re-enable lead A while A is still running; use independent pending tracking per lead (set/map) or serialize writes, and prevent overlapping writes across both `LeadsScreen` and `ContextPanel`; preserve visibility/sequence guards and session_changed handling.
- Tests needed: success with delayed PATCH shows optimistic state then reconciled state; 422/500 rolls back and shows error; 409 session_changed blocks/notifies; overlapping writes for the same and different leads are prevented; existing E2E pending/notice assertions stay valid.
- **Decision: adopt as a scoped follow-up candidate** (not in #150; small bundle/behavior change, no API/auth changes). Not required for first release.

### `useActionState` / Server Actions

- No `"use server"` directives exist; all mutations go through client `api()` → proxy route with httpOnly cookie, Bearer forwarding, expected-session headers, and client-side session guard. Server Actions would introduce a new server mutation boundary requiring: origin/CSRF validation, cookie/Bearer handling, tenant/session guard header forwarding, session_changed 409 propagation, error/optimistic rollback parity, revalidation/caching policy, and tests.
- Progressive enhancement would require forms/actions that work without JS, but current screens are fully client interactive with polling/unsaved guards; no proven need.
- **Decision: defer/reject for current architecture**; revisit only in a security-reviewed scoped issue after Next 16 upgrade if server-rendered forms become a goal.

## 7. Turbopack 16.5 / CI build cache assessment

- Current CI (`.github/workflows/ci.yml`) runs `Dashboard build: pnpm --filter @ab/dashboard build` on ephemeral `ubuntu-latest`; dashboard scripts use `next build` (Next 15 webpack default) and there is no `.next/cache` actions/cache step. Baseline build is ~9–12s (see #149).
- Next 16 defaults to Turbopack for dev/build and enables build filesystem cache by default in 16.3 under `.next/cache/turbopack` (`experimental.turbopackFileSystemCacheForBuild: true`); docs state builds only speed up if `.next/cache` is restored before build, CI must configure caching, and container/Docker clean layers do not carry it unless mounted/cached.
- Feasibility in GitHub Actions: yes in principle — add `actions/cache` (or `setup-node` cache only covers pnpm store, not `.next/cache`) keyed by OS + Next version/lockfile + source hash and path `apps/dashboard/.next/cache`; fork PR caches are isolated/read-only; cache size/poisoning and eviction need monitoring. It cannot help current Next 15 build and gives no unverified speedup claim; build is currently short, so ROI is low until upgrade/route growth.
- Also note: Next 16 removes `size`/`First Load JS` from `next build` output; #149's table is a Next 15 metric and must not be compared after upgrade. Future measurement should use Lighthouse/Playwright resource/PerformanceObserver + analyzer as planned in #149.
- **Decision: defer.** Revisit only as part of a scoped Next 16 upgrade issue; then measure cold vs warm build time with and without cache, and disable `turbopackFileSystemCacheForBuild` if CI cannot restore the cache.

## 8. Next 16 upgrade-path notes (for a future scoped issue, not #150 work)

Observed through docs/code audit (no changes made):
- `middleware.ts` → `proxy.ts` rename (`middleware` export deprecated); our middleware already uses Node runtime and no edge config, so rename is likely mechanical but must preserve auth/onboarding/trailing-slash tests.
- `revalidateTag` will require a `cacheLife` second argument if/when added; no current usage.
- Async `cookies()`/`headers()`/route `params` already awaited (`app/api/backend`, layouts, `onboarding/page.tsx`), so request API migration is largely ready.
- Next 16 uses Turbopack by default; no custom webpack config in `apps/dashboard/next.config.ts`.
- Next 16 `eslint-config-next` 16 requires ESLint 9+ (repo uses ESLint 10.17 and `eslint-config-next` 16.5.3 already); `next lint` is removed and not used.
- Next 16 build output no longer prints route sizes/First Load JS; update #149 measurement plan accordingly.
- Any upgrade remains a separate scoped PR/decision after first release per #149.

## 9. Evidence and verification

- npm registry version/peer/engine checks (`next@15.5.31`, `next@16.5.3`, `babel-plugin-react-compiler` 1.0.0, React 19.3.1).
- Installed `next@15.5.31` config schema/shared defaults inspected for experimental flags; `apps/dashboard/next.config.ts` has no flags enabled.
- Installed React 19.3.1 exports verified (`ViewTransition`, `addTransitionType`, `useOptimistic`, `useActionState`, `Activity`).
- Route/build baseline referenced from `docs/performance/149-dashboard-baseline.md`; code audit of layouts, pages, middleware, `lib/api.ts`, `AppShellProvider`, `SessionGuardProvider`, `LeadsScreen`, `ContextPanel`.
- No prototypes or production configuration changes in this issue; benchmarks/prototypes stay isolated and require an approved Next 16 upgrade decision.
- Official docs references (checked 2026-12-29): Next.js `cacheComponents`, `partialPrefetching`, `reactCompiler`, View Transitions guide, version-16 upgrade guide, and `turbopackFileSystemCache`.
