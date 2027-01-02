# Adversarial review — #331

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Frozen prompt 3 mentions concrete queue rows/counts/freshness; hardcoding mock copy or fake timestamps would violate truthfulness/real data. | **Fixed in plan:** build queue/freshness from real `summary`/health/config; reuse i18n copy; do not fabricate counts/updated times; support allergy row only from real data and record data-contract gap. |
| 2 | Existing partial PR #344 only reordered/wrapped existing cards and did not implement the frozen flat grouped summary or custom attention queue. | **Fixed in plan:** explicit full scope including flat grouped summary, attention queue/empty state, health panel content, prompt-41 states; PR #344 must be superseded/rebased and not treated as complete. |
| 3 | Restructuring home could break existing E2E selectors (`home-next-steps`, `home-health-card`, headings/link/retry text) and i18n parity. | **Fixed in plan:** preserve/update selectors within issue; i18n ES/EN keys + parity; existing tests retained/extended. |
| 4 | Allergy/health/queue statuses could reuse brand coral or conflate Danger/Warning/Ownership/Health semantics. | **Fixed in plan:** use shared #330 status components/tokens; Danger allergy paired with Warning handoff, health Success/Warning/Danger/unknown separate, no coral statuses. |
| 5 | New layout could ignore Wave 1 shell/page-layout primitives or introduce local colors/radii. | **Fixed in plan:** consume #341 `PageLayout`/grid/tokens and #330 components; parity gate/no raw colors required; ACME local-ownership/upstream candidates recorded. |
| 6 | Empty/new-business/partial/error states can be lost when rewriting metrics cards. | **Fixed in plan:** explicit prompt-41 state coverage and existing loading/empty/error/retry/onboarding/health-alert preservation. |

## Round 2

Re-checked real-data truthfulness, data-contract gap handling for allergy, existing test selectors/i18n, status semantics, ACME/local ownership and mobile non-regression. No further plan findings; implementation still requires PR-level adversarial diff review.
