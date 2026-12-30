# Adversarial review — #150 Next.js 16.5 / React patterns exploration

- Scope: documentation-only decision report + plan/adversarial docs; no `next.config`, route, middleware/proxy, API, schema, i18n, or dependency changes.
- Security/tenant isolation: PPR/caching guidance forbids shared `use cache` on tenant/PII data; any future cached hole must key/tag by tenant/user/session and invalidate explicitly; public legal content is platform-wide. `useActionState`/Server Actions are deferred/rejected for current `/api/backend` + httpOnly cookie + expected-session-header boundary without security review; middleware/proxy auth/onboarding-gate behavior must remain intact.
- Version/claims discipline: version requirements verified against npm registry metadata, official Next.js docs pages, installed `next@15.5.31` config schema, and installed `react@19.3.1` exports; no upgrade or speedup is claimed without measurement. Next 16 build-output metric removal is recorded so #149 baseline measurements are not misapplied.
- Prototype discipline: no experimental production flags enabled; benchmarks/prototypes are explicitly gated on a future Next 16 upgrade decision per #149's Next 15 V1 decision.
- Accessibility/UX: View Transitions guidance requires reduced-motion handling, focus/scroll checks and pointer-events pass-through before any future prototype; no UI changes in this PR.
- Tests/verification: docs-only change; CI full gate still required; no runtime behavior changed.
- Disposition: no findings; follow-up implementation candidates are listed in the report and remain separate scoped issues/PRs.
