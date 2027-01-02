# Adversarial review — #337 Ayuda

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Frozen 18-guide set may exceed existing published sections; inventing guides/content would be untruthful. | **Fixed in plan:** implement real client-side search/article pattern over existing HELP_SECTIONS; map templates to existing guides; no fabricated content. |
| 2 | Search/no-results could add fake controls or break existing no-button/no-external-link help tests. | **Fixed in plan:** real client-side filtering/suggestions over existing content; clear search button only in active/no-results state; existing default help content/anchors preserved. |
| 3 | Changing help layout could break `help-nav` 19 anchors/contextual HelpTip deep links. | **Fixed in plan:** keep section ids/nav/anchors and HelpTip links unchanged; default query keeps full guide list visible; tests extended. |
| 4 | Article hierarchy/copy must stay localized and accessible. | **Fixed in plan:** use PageLayout/card hierarchy, ES/EN keys, semantic buttons/inputs, no raw colors or mobile redesign. |

## Round 2

Re-checked anchors/contextual links, existing tests, real-content-only search, localization and token usage. No further plan-level findings.
