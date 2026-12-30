# Issue #150 — Next.js 16.5 / React patterns exploration plan

## Scope
Exploration/decision report only; no production config or route migration.

- Produce `docs/performance/150-nextjs-patterns-decision.md` covering:
  - compatibility gate against installed dashboard Next 15.5.31 / React 19.3.1, root Next 16.4.6 (legacy V1 only), and registry latest Next 16.5.3 / React 19.3.1 / `babel-plugin-react-compiler` 1.0.0;
  - PPR / `cacheComponents` + `partialPrefetching` fit assessment across dashboard routes, blockers, candidate routes and tenant/PII caching constraints;
  - React Compiler assessment (memoization inventory, build/runtime benchmark plan, annotation mode);
  - View Transitions fit assessment (React 19.3 exports, Next integration, route/in-page transition candidates, reduced-motion/accessibility);
  - optimistic mutations assessment for a concrete reservation lead mutation (`useOptimistic` vs `useActionState`/Server Actions, rollback, races, pending/error states, auth/session boundary);
  - Turbopack 16.5 filesystem cache / GitHub Actions feasibility and measurement plan;
  - Next 16 upgrade-path notes/blockers discovered during the audit.
- Record decisions as adopt/defer/reject with evidence, required Next/React version, affected routes/areas and security constraints.
- Cite official Next.js docs (cacheComponents, partialPrefetching, reactCompiler, view-transitions, upgrading/version-16, turbopackFileSystemCache) and local code/package evidence.

## Files
- `docs/performance/150-nextjs-patterns-decision.md`
- `docs/planning/production-ready-v1/150-nextjs-patterns.md`
- `docs/planning/production-ready-v1/150-adversarial-review.md`

## Acceptance mapping
- [x] Decision report documents each pattern as adopt/defer/reject with evidence, required versions, affected routes and security/tenant constraints.
- [x] Prototype gate: no production route/config migration; prototypes/benchmarks are explicitly deferred to a future Next 16 upgrade decision because #149 locked dashboard to Next 15 for V1, and enabling experimental flags on production would violate scope. Local React exports and installed Next 15 config schema are verified as evidence.
- [x] PPR/caching design explicitly prevents cross-tenant/PII caching and preserves session/auth redirects and guard headers.
- [x] React Compiler/View Transitions/optimistic UI assessment includes benchmark/prototype plans and accessibility/reduced-motion checks; no unmeasured claims.
- [x] Turbopack 16.5 CI cache recommendation states GitHub Actions feasibility and measurement prerequisites; no unverified speedup claims.
- [x] No production feature flags/config (`cacheComponents`, `reactCompiler`, `viewTransition`, etc.) enabled; any adoption requires a scoped follow-up issue/PR.
- [x] No legacy root `src/` changes and no unrelated ACME/design-system/Stitch work.

## Out of scope
- Production rollout or combined Next 16.5 upgrade/refactor.
- Replacing `/api/backend`/session/auth architecture without security review.
- New product features or route redesign.
- Implementing performance phases already tracked in #149.
