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

## Implementation notes (pre-merge)

- **Frozen surfaces/behavior landed:** full-height master-detail Clientes without `PageLayout`, shell `h1` on `/leads`, list rail (~28rem) with title/count/`Lista`/`Tablero` tabs and integrated filters, operational list rows with separate completeness/lifecycle/request/attention indicators, board columns with real counts and clickable cards opening the selected detail, reservation-first detail panel with status banner/action hierarchy/history/captured fields, and compact conversation summary with real `Abrir conversación` action.
- **Preserved behavior:** existing row inline lifecycle selects (optimistic serialization/rollback), conversation matching/open-in-Bandeja links, filters/search/board/list semantics, mobile stacked list→detail behavior, session guard/shell, i18n ES/EN, and no API/schema changes.
- **Truthfulness:** request-status derivation uses real `payload.intent`/`status`; reservation actions render only for booking-intent leads in pending states; non-booking leads show captured payload details; missing fields remain visible via `reservationFieldsForLead`/`formatLeadPayload`. Board columns remain lifecycle statuses to preserve existing board contract/tests.
- **Deferred:** mobile redesign (#313) remains out of scope.
