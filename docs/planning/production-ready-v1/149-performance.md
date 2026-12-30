# Issue #149 — Dashboard performance baseline and first safe optimization

## Scope (this PR = Phase 0 + first scoped optimization)
- Committed Phase 0 baseline and version-compatibility decision in `docs/performance/149-dashboard-baseline.md`:
  - dashboard stays on Next 15 (locked 15.5.31) for first production release; Next 16 features deferred to #150;
  - `next build` route size / First Load JS table for every dashboard route;
  - client/server boundary inventory (48 client modules, routing/server-fetch patterns);
  - source-audited request waterfall per route;
  - lab/field Web Vitals status (not collected yet) and measurement plan (Playwright PerformanceObserver + future RUM; no unmeasured claims);
  - skipped tips with evidence (Next 16-only features, images since none exist, Server Actions proxy-contract risk).
- First safe optimization (bundle size, Phase 2): render public legal markdown on the server and pass pre-rendered content slots to the client `LegalDocumentView`, removing `react-markdown` from the `/privacy-policy`, `/terms`, `/data-rights` client bundles while preserving SSR/SEO, DRAFT banner, fallback, ARCO contact, tokens and ES/EN sections.
- Add regression unit test asserting the public legal client view no longer imports `legal-body`/`react-markdown` and that server rendering still emits markdown content.
- No API, auth/session, tenant-isolation, schema, cache, or Server Action changes.

## Acceptance mapping
- [x] Phase 0 baseline + version compatibility note committed before the optimization commit.
- [x] First adopted optimization is a small scoped change with before/after `next build` route size evidence (baseline table committed; after sizes captured from CI build log of this PR).
- [x] No auth/session/tenant isolation, API contract, accessibility, or pending/error/empty state regressions; legal rendering tests/E2E cover public routes.
- [x] Public routes keep SSR content and all existing behavior; full CI gate runs.
- [x] Skipped tips documented with evidence in baseline doc.
- [x] No cross-tenant/PII caching introduced (`cache: "no-store"` public legal fetch unchanged; no `'use cache'`).
- [x] No unrelated ACME/design-system/Stitch work.

## Deferred child issues
- Streaming/Suspense server sections and request-waterfall improvements for authenticated screens (real-time polling/session headers need scoped design).
- Optional lazy-loading of legal editor markdown preview for `/settings/legal` (231 kB baseline; lower priority than public routes).
- Next 16 upgrade evaluation tracked in #150.

## Verification
- Local targeted: dashboard/API/database typecheck; dashboard unit tests; i18n check; ESLint changed files; `git diff --check`.
- CI full gate authoritative; record before/after route sizes from CI build logs in PR body.
