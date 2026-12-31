# Adversarial review — #272

| # | Finding | Disposition |
|---|---|---|
| 1 | Upstream master-detail/three-column block may not support chat-specific list/thread composition, controlled URL selection, or mobile dialog; forcing blocks could regress inbox UX. | Fixed in plan: evaluate exact contracts; use block composition where it fits and keep documented consumer adapters (search can be disabled/custom row; mobile dialog/context remains consumer). |
| 2 | Block registry deps (`data-state`/`skeleton`/`empty`) differ from local `components/acme/*` copies and may conflict/import missing files. | Fixed in plan: install pinned upstream deps under unique consumer paths, verify typecheck/token parity/CSS isolation; avoid duplicate `components/ui` collisions. |
| 3 | Moving `/inbox` off legacy CSS could break dense grid/composer/context styling and mobile list→thread behavior. | Fixed in plan: convert all inbox component classes to tokens/Tailwind, E2E 360/390 no overflow, list/thread/context flows and composer/takeover tests. |
| 4 | Polling/visibility/optimistic lead updates/back-forward URL state are easy to break under new structure; `?c=`/`?owner=` and legacy redirects must remain. | Fixed in plan: preserve existing state/effects/hooks; test deep links, back/forward, polling pause, optimistic updates via existing E2E. |
| 5 | Context dialog focus return (`data-context-toggle`), `inert`/focus trap, reduced motion, and ARIA landmarks could regress. | Fixed in plan: keep dialog/ref logic, add focus-return/landmark/mobile E2E checks; no dead demo content. |
| 6 | Scope creep into #68 unread/filters/notes. | Rejected/deferred: no new inbox features; #68 remains parked/follow-up. |
