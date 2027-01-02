# Adversarial review — #338 Ajustes

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Removing SettingsTabsNav could remove legal document/locale content selectors or role guards. | **Fixed in plan:** remove only SettingsTabsNav/section shell nav; keep legal content-level document/locale Tabs and all role/draft/approval guards; update tests to assert sidebar-only settings navigation. |
| 2 | Changing settings heading could break many route/heading assertions. | **Fixed in plan:** heading reflects `Sistema` (settings root) vs `Contenido legal` (legal editor) using existing nav/legal keys; update affected E2E headings consistently. |
| 3 | Restructure could regress draft/publish/validation/diff/pack-change/unsaved/session/legal flows. | **Fixed in plan:** keep handlers/store/savebar/dialogs unchanged; only remove duplicate nav/heading and tokenize state surfaces; preserve tests. |
| 4 | Mobile/Desktop section anchors and role-gated legal sidebar must remain. | **Fixed in plan:** keep section ids/anchors/sticky savebar and shell submenu role guard untouched; keep existing mobile tests. |

## Round 2

Re-checked legal workflow/selection, role/unsaved/session guards, section anchors, draft/publish honesty, and ACME tokens. No further plan-level findings.
