# Adversarial review — #231

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Duplicating preview rules in the UI could drift from `applyVerticalSelection` and report the wrong preserved/updated fields. | **Fixed in plan:** preview helper owns `{next, impacts}` and `applyVerticalSelection` delegates to it; unit tests assert equality for every vertical. |
| 2 | Radix Select is controlled by `config`; mutating only on confirm needs explicit pending state or cancel/Escape can leave stale selection/hydration issues. | **Fixed in plan:** select stores `pendingVerticalId` only for the dialog; config remains untouched until confirm; same-pack no-op and disabled/JSON-error behavior explicitly preserved. |
| 3 | “No data loss” claims could be misleading because `applyVerticalSelection` resets vertical module flags and creates defaults. | **Fixed in plan:** impacts explicitly list module-flag changes and whether currency/lead fields/hours/policy are created vs preserved; dialog states catalog/knowledge/leads data is untouched. |
| 4 | Opening a preview must not dirty the form or bypass unsaved guards/JSON editor sync. | **Fixed in plan:** cancel/preview only clear dialog state; confirm uses existing `updateConfig`; E2E covers no dirty on cancel and JSON/draft behavior. |
| 5 | Dialog interaction/accessibility and existing E2E immediate-switch expectations. | **Fixed in plan:** uses existing accessible `AlertDialog`, keyboard Escape/Cancel/focus return; existing settings E2E updated to confirm/cancel paths. |

## Round 2

Re-checked preview/apply coupling, preservation semantics, dirty guards, JSON sync,
dialog accessibility and wave-1 overlap with #232–#234. No further findings.
