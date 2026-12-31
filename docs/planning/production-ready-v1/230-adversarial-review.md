# Adversarial review — #230

| # | Finding | Disposition |
|---|---|---|
| 1 | KnowledgeScreen is ~1,100 lines with many legacy classes; partial conversion leaves unstyled/misaligned controls after removing globals. | Fixed in plan: migrate screen + both child editors systematically, run token-parity scanner and CSS isolation E2E, no legacy fallback. |
| 2 | Tabs/views/unsaved guard: adding URL view state (#274 dependency) could bypass discard confirmation or lose dirty form on browser navigation. | Fixed in plan: central `changeView` keeps `confirmDiscard` semantics and syncs query state; test dirty tab switching and deep links. |
| 3 | Conflict recovery/draft restore/gap prefill rely on ids/labels and focus order; migrating controls could break E2E selectors or accessibility. | Fixed in plan: preserve ids/labels/roles/aria-controls and focus behavior; keep all existing unit/E2E tests, add regression assertions. |
| 4 | Select migration from #277 changes interaction mechanics in knowledge form/filters (language, status, locale, category, gap days). | Fixed in plan: migrate to Radix Select consistently and update tests; verify filters reset/archive loading and form dirty state. |
| 5 | Pair editor/information components may use legacy CSS classes not found in screen grep; overlooked classes would regress layout. | Fixed in plan: audit all three files for legacy classes and verify with CSS-isolation/token-parity gates. |
| 6 | Scope drift into #238/#239 new features. | Rejected/deferred: preserve behavior only; new UX/gap contract remains separate. |
