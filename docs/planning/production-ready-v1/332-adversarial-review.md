# Adversarial review — #332

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Removing `PageLayout` removes the page `h1` used by existing E2E (`Bandeja`) and could create duplicate headings with shell topbar. | **Fixed in plan:** coordinate accessible heading contract with #341 shell topbar (or integrated heading), no duplicate h1, update tests in issue. |
| 2 | Auto-selecting first conversation could overwrite `?c=` deep links, ignore `?owner=` filters, or loop with polling/filter changes. | **Fixed in plan:** only select on successful load when `?c=` absent/invalid; respect filtered list; `replace`; guard repeated navigation; add deep-link/owner tests. |
| 3 | Scroll-to-last-message could yank user out of older messages on every refresh/poll. | **Fixed in plan:** scope scroll to conversation id/selection/initial load (and explicit own-send), keep independent column scroll/no page scroll tests. |
| 4 | Severe allergy/handoff visual requires data not guaranteed by current `ConversationListItem`; hardcoding mock data/fake labels would be untruthful. | **Fixed in plan:** audit real message/lead data; render allergy only from real data; support presentation and record data-contract gap rather than invent backend fields in this issue. |
| 5 | Visual changes could conflict with #341 shared layout primitives or duplicate status/ownership logic. | **Fixed in plan:** consume #330 status components and #341 primitives; only screen-level composition; parity gate/no raw colors. |
| 6 | Mobile list→thread→context sheet, focus return, polling, optimistic sends, takeover/release/session guard could regress. | **Fixed in plan:** explicitly preserve and test these existing behaviors; no mobile redesign. |
| 7 | Context rail shows lifecycle/relation/actions; could introduce fake `Abrir conversación`/dead links or nested cards. | **Fixed in plan:** use real existing links/actions/statuses only; flat grouped sections with dividers; no fake controls. |

## Round 2

Re-checked full-height/scroll contract, selection/deep-link loop safety, truthful allergy data handling, existing test/i18n/mobile preservation, ACME primitives/status composition, and no API/schema changes. No further findings.

## Implementation notes (pre-merge)

- **Frozen surfaces/behavior landed:** full-height Bandeja without `PageLayout`, shell `h1`, desktop default selection with explicit deep links/owner filters preserved, independent list/thread/context scroll with scroll-to-latest on conversation/message changes, collapsed-context handle, flat context sections with real intent/reservation data, ownership banner, captured-request block, disabled read-only composer, warning attention row accent, loading skeletons, and filtered-empty state with clear-filter action.
- **Data-contract gaps (not fabricated):** `ConversationListItem` has no structured severe-allergy metadata, so the `Alergia grave` Danger badge remains deferred until the API exposes real data; the attention row still renders truthful Warning `Espera atención` from `owner`. Historical failed messages show `No se entregó`; retrying a failed delivery needs a real API endpoint (not added in #332). Existing send errors preserve the draft and allow retrying by submitting again.
- **Deferred:** mobile redesign (#313) and new API/schema fields remain out of scope.
