# Adversarial review — #236

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Calling checklist “live status” could mislead because webhook/module values are draft config and not delivery-verified. | **Fixed in plan:** checklist labeled “según el borrador actual”; health block explicitly described as live channel/dashboard health, not webhook verification. |
| 2 | Health loading/error states could show stale/blank UI or duplicate error controls. | **Fixed in plan:** explicit loading and error alert with existing `useShellHealth().refresh` retry; tests cover both. |
| 3 | Adding status block could imply webhook test/send capability or change publish guard. | **Fixed in plan:** read-only status only, no test/send buttons, existing disabled publish/guard and links unchanged; out of scope includes endpoints. |
| 4 | Health reason/status formatting could diverge from Settings/Health card or leak raw provider errors. | **Fixed in plan:** reuse shared translated health helper/allowlisted fields; no raw payloads. |
| 5 | New content may overflow mobile or lose list/link accessibility. | **Fixed in plan:** responsive token layout, accessible labels/roles, link href tests, mobile overflow E2E. |

## Round 2

Re-checked draft-vs-live distinction, health error/retry, no-fake-control rules,
publish guard preservation and overlap with #232. No further findings.
