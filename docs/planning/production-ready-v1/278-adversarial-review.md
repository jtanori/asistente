# Adversarial review — #278

| # | Finding | Disposition |
|---|---|---|
| 1 | Removing globals.css before all legacy routes are migrated would break styles/tests. | Fixed in plan: coordinate with #229/#230/#272; only delete legacy layout/globals after those PRs merged and grep proves no legacy classes/routes remain. |
| 2 | `LeadsScreen` shares visual/CSS patterns with inbox context/lead cards; migrating leads may need shared token components to avoid duplication. | Fixed in plan: migrate to shared tokens/ACME primitives; avoid new ad-hoc CSS; keep selector/labels stable. |
| 3 | Optimistic lead updates/list-board/detail and proposal flow depend on controls/table semantics; responsive/mobile could regress. | Fixed in plan: preserve logic and existing E2E; add CSS-isolation/mobile assertions; verify optimistic serialization tests. |
| 4 | CSS-isolation tests explicitly expect `(legacy)` layout/globals; leaving stale expectations breaks CI, blindly deleting may hide regressions. | Fixed in plan: update tests to assert legacy files absent and ACME/marketing layouts own CSS only; verify route matrix `/inbox,/leads,/knowledge,/settings`. |
| 5 | Docs/README mention legacy route group/globals. | Fixed in plan: update docs/README references and remove dead files in same PR; secret/audit gates unchanged. |
| 6 | Scope creep into #240 leads filters/search. | Rejected/deferred: no new lead features; #240 remains separate. |
