# Adversarial review — #273

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Trusting client preview state or storing preview server-side can allow tampered commits/race; two-step stateless needs revalidation. | **Fixed in plan:** preview has no writes; commit re-parses/revalidates same CSV server-side and writes in one transaction all-or-nothing; UI blocks confirm while invalid/edited. |
| 2 | CSV parser edge cases (quotes, newlines, BOM, CRLF, malformed, wrong columns) and denial-of-service limits. | **Fixed in plan:** dedicated RFC4180 parser with strict errors, BOM/CRLF handling, documented byte/row/column/field limits, route bodyLimit and rate limit; parser unit tests. |
| 3 | Bulk import duplicate policies ambiguous (existing vs within-file, merge last-wins/data loss). | **Fixed in plan:** explicit normalized `(name,category)` key, existing vs within-file duplicate matrix, skip/merge/append semantics documented; no last-wins hidden; tests preview/commit. |
| 4 | Allergen safety: blank allergens must not become “sin alérgenos”/reviewed. | **Fixed in plan:** blank → `[]`, `allergensReviewed` default false unless explicitly true; UI keeps Desconocido/Unknown; tests/assertions/template guidance. |
| 5 | JSON body limit 100KB would reject legit files; unbounded CSV could exhaust memory/DB; rate limiting/tenant isolation. | **Fixed in plan:** route bodyLimit 512KB + parser caps (200KB/300 rows/11 cols), per-tenant/user limiter, tenant-scoped queries/writes, no PII logging; tests limits/isolation. |
| 6 | Audit needs both row actions and summary without leaking CSV content; roadmap follow-ups required before ship. | **Fixed in plan:** per-item existing audit actions with source marker + summary audit counts only; explicit follow-up issue split/titles required before implementation and ops doc. |

## Round 2

Re-checked stateless preview/commit consistency, parser/limits, duplicate matrix,
allergen safety, tenant/audit/rate-limit, UI error/mobile states and roadmap
deliverables. No further findings.
