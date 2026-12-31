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


## Round 3 — CodeRabbit review fixes

| # | Finding | Disposition |
|---|---|---|
| 1 | Preview/commit currency mismatch (reviewed MXN but commit used changed USD). | **Fixed:** preview returns resolved `defaultCurrency`; commit requires it, locks/reloads tenant config inside transaction, returns 409 `import_preview_stale` on mismatch; integration test changes config currency between preview/commit. |
| 2 | Concurrent commits could create duplicate items because duplicate planning happened before transaction. | **Fixed:** commit locks tenant row `for update`, reloads items/config, revalidates/plans inside transaction; concurrency integration test sends two commits and verifies one create. |
| 3 | Reordered headers accepted but fields read by position. | **Fixed:** canonical header order enforced; unit test swaps dietary_tags/allergens and expects headers failure. |
| 4 | Two CSV rows matching an existing item both became existing duplicates under merge, allowing two updates. | **Fixed:** seenInFile tracks every first key; later occurrences are file duplicates/skipped (docs/tests updated). |
| 5 | File input kept value so reselecting same path did not trigger change. | **Fixed:** input value cleared immediately after capturing File. |
| 6 | File read not part of busy state/stale preview completions could confirm wrong CSV. | **Fixed:** `importFileReading` contributes to `importBusy`, read sequence cancels stale reads, preview source snapshot guards preview/confirm; stale preview responses ignored. |
| 7 | Commit error text claimed no changes saved even on ambiguous network outcome. | **Fixed:** ES/EN wording now says outcome could not be confirmed and instructs refreshing catalog before retry. |
| 8 | Merge help did not warn blank cells clear/reset saved values including allergens. | **Fixed:** ES/EN policy help explains full-row replacement/blank resets; preview rows show resulting availability and allergens. |
| 9 | E2E CSV fixtures had 10 fields and mock accepted short rows. | **Fixed:** fixtures use explicit 11-column helper; mock rejects mismatched column counts. |

No further findings.
