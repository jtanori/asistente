# ADR-003: Deferred optimization sections

- **Status:** accepted (deferred)
- **Date:** 2026-12-21
- **Context:** the optimization pass could not complete every section without
  either a rewrite (componentization, repositories) or risk to a green,
  audited codebase. Each item below is deferred with its trigger — none is
  silently skipped.

## Deferred

| Item | Why deferred | Trigger to do it | Evidence it is safe today |
|---|---|---|---|
| §2 Componentization (`app/tokens.css`, atoms/molecules/organisms, `/ui-preview`) | A full dashboard rewrite; every screen is verified working and the hard-ban grep is clean. Moving 7 screens into ~25 components in the same pass as the API remediation doubles review surface for zero user value. | Any second consumer of the markup, or the next styling pass | §2.5 hard-ban grep = 0 violations (pasted in the report); design tokens live in one place (`app/globals.css`) |
| §2.5 before/after screenshots | No visual change is proposed while §2 is deferred — screenshots would be identical | With §2 | Dashboard `next build` green; screens verified by keyboard walk |
| §3.2 Indexes + `EXPLAIN` on a 10k-message seed | Current volume (dozens of messages) cannot show a seq-scan problem worth an index; the two expected composite indexes would be speculative | >10k messages or a slow list response | `EXPLAIN` of the summary: Index Cond on `tenant_id`, 0.131 ms |
| §3.3 Cursor pagination | Hard limits (100/200) never truncate at pilot volume; changing the contract on both sides for no observed need is churn | A list visibly truncating | Limits documented in the route handlers |
| §4.1 `packages/contracts` | Would touch every route return and the dashboard's types in one commit while the API was being restructured — too much simultaneous contract churn | When a third consumer appears (mobile? webhook docs?) | Route responses are validated by the isolation/contract tests that do exist |
| §5.2 Repositories (SQL out of routes) | The remaining route SQL is all tenant-scoped and covered by `tenant-scope.convention.test.ts`; extracting ~15 queries into repository classes adds a layer without removing a current pain | When a second read path needs the same query (rule of three) | Convention test fails on any unscoped query in `src/routes/` |
| §8.3 `e2e-scenarios.ts` | The simulator +6 named integration tests already cover T-06/T-08/T-10/T-12 and the B6 recovery paths | Before onboarding customer #2 | `pnpm --filter @ab/api test` → 26 passing |
| §11.1 Prettier | Formatting-only dependency; ESLint already runs (`pnpm lint`, 0 errors) | When a second contributor arrives | `pnpm lint` clean of errors |
| M1 per-tenant access token | Needs a secret-resolver design (env / file / manager) and a second tenant to prove it; one global token is correct for the pilot | Second tenant or second WhatsApp number | `tenant_channels.accessToken_ref` is written and documented; single-token path is explicit in `app.ts` |
| M7 Legacy root Next.js app | The platform build still runs it (`npm run build` → root app); deleting it breaks the preview pipeline | When the dashboard is the only app the platform builds | Documented in the root README; port collisions noted in the audit (M7) |
| §7.4 Metrics / tracing SDK | Explicitly out of scope for a solo-maintainer MVP; structured logs + `[ALERT]` lines + audit rows cover the pilot | >1 audit finding that logs cannot answer | `docs/operations/useful-queries.md` |

## Not deferred (done in this pass)

Inbox durability (ADR-002), login hardening, credential hygiene, retention,
export/delete, backups, PII-free logs, readiness, secure cookie, tenant isolation
suite, layering/convention gates, config cache, single-statement summary,
graceful shutdown, correlation ids, accessibility fixes, README + CI, privacy
docs (ADR-001 for RLS).
