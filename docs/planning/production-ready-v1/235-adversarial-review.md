# Adversarial review — #235

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Pack-aware renaming of `Servicio` could break existing generic/agency E2E selectors and accessible names. | **Fixed in plan:** generic/restaurant/agency keep label `Servicio`; only vacationRental (`Propiedad`) and tours (`Tour`) derive label from existing `catalogItem` vocabulary; tests cover each pack. |
| 2 | Copy could imply automatic field extraction/availability/confirmation not supported. | **Fixed in plan:** copy only states the assistant asks for marked required fields and unmarked fields are not required; explicitly no extraction/availability claim. |
| 3 | Adding descriptions could clutter mobile or detach them from checkboxes for screen readers. | **Fixed in plan:** responsive card/list layout with `aria-describedby`, preserved checkbox ids, mobile overflow E2E, accessible labels. |
| 4 | Recommended defaults could conflict with user-customized `lead.requiredFields`. | **Fixed in plan:** badge/summary derived from static `pack.defaultLeadFields` only; never mutate saved fields or auto-check; toggles preserve existing validation/contract. |
| 5 | Pack vocabulary lacks per-field translations; plan must not require schema changes. | **Fixed in plan:** dashboard-local guidance helper composes existing vocabulary + new i18n strings; no `@ab/config` pack schema changes. |

## Round 2

Re-checked label compatibility, truthfulness, accessibility/mobile, pack coverage
and config contract. No further findings.
