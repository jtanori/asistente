# Adversarial review — #336 Asistente

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Removing internal tabs could break `?tab=` deep links, active headings, and unsaved-navigation guards. | **Fixed in plan:** sidebar submenu + `?tab=` deep links are sole navigation; PageLayout heading/description reflect active section; preserve guarded navigation and update tests. |
| 2 | Restructure could regress config draft/save/publish/preview/safety/handoff behavior. | **Fixed in plan:** keep all handlers/API calls/validation/session/unsaved logic; only replace tab wrapper/conditional rendering and consume shared status components; preserve existing tests. |
| 3 | Preview must never imply production/delivery; must keep truthful draft/published lessons. | **Fixed in plan:** retain existing PreviewSheet/PreviewTab behavior and copy; no fake delivery or simulated production states. |
| 4 | Module checkboxes on Personalidad are referenced by existing tests; removing them could alter module toggles. | **Fixed in plan:** keep real module controls available within existing config flow, avoid new capabilities; update navigation tests for sidebar-only sections. |
| 5 | Locked safety rules/health status must remain read-only/truthful. | **Fixed in plan:** no controls added to locked rules; health panel remains real shell health; shared status badges only. |
| 6 | Pack-aware vocabulary could regress for agency/vacation/tours. | **Fixed in plan:** retain existing pack label/vocabulary logic and tests. |

## Round 2

Re-checked sidebar-only navigation, heading hierarchy, deep links/guards, draft/save/publish/preview/safety/handoff preservation, pack vocabulary, and token/component compliance. No further plan-level findings.
