# Adversarial review — #333

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Removing `PageLayout` drops page heading/description and breaks existing tests that assert `Clientes` heading/width; may duplicate shell heading. | **Fixed in plan:** coordinate accessible heading with #341 shell/topbar or integrated heading, update tests; no duplicate h1. |
| 2 | Leads tests live in `e2e/inbox.spec.ts` shared with #332, risking conflicts. | **Fixed in plan:** sequence #332 before #333; keep/extend leads-specific assertions carefully; no parallel overlap. |
| 3 | Optimistic status updates/serialization/rollback and optimistic error announcements could regress during visual restructure. | **Fixed in plan:** preserve existing state modules/handlers; retain/extend optimistic rollback/error tests; no API/logic changes. |
| 4 | Board/list view changes could lose filters/search/selected detail consistency, mobile list→detail, or show stale detail on filtered/empty states. | **Fixed in plan:** explicit list/board/detail/filter/empty/mobile preservation and tests; clear/validate selection behavior as existing. |
| 5 | Pack-aware fields/vocabulary and reservation actions vary by vertical; generic redesign could drop them or introduce fake controls. | **Fixed in plan:** reuse existing pack-aware rendering/actions/labels; no fake actions; prompt states covered. |
| 6 | Visual changes might bypass #341/#330 primitives or use local colors/radii. | **Fixed in plan:** consume shared layout/status primitives and semantic tokens; parity gate; no raw colors. |

## Round 2

Re-checked full-height/master-detail contract, optimistic/filter/session/mobile/i18n preservation, test-file conflict ordering, pack-aware behavior and ACME/token compliance. No further findings.
