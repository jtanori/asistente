# Adversarial review — #237

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Linking to `/help#safety` before #242 creates a broken anchor in wave 2. | **Fixed in plan:** link to existing `/help#assistant` now; #242 later adds `#safety` and updates link when shipped. |
| 2 | Duplicating safety rule names/descriptions in dashboard i18n could drift from `@ab/config` server rules. | **Fixed in plan:** render names/descriptions directly from `LOCKED_SAFETY_RULES`; only generic explanation/link keys are dashboard i18n. |
| 3 | Shared component is used in onboarding; copy claiming Settings-only context could confuse onboarding. | **Fixed in plan:** explanation is screen-agnostic (server-enforced, not disableable anywhere); tests cover both placements. |
| 4 | Deleting only safety stale keys while `assistant.unsupported.restaurantFields*` remain could violate zero-stale expectation. | **Fixed in plan:** #237 removes only safety keys (grep verified); `restaurantFields*` explicitly deferred to #243 cleanup to keep one-issue scope. |
| 5 | Could accidentally add toggle or change safety logic. | **Fixed in plan:** read-only markup only; out of scope includes config/API/safety logic; E2E asserts no input/toggle in region. |

## Round 2

Re-checked anchor validity, source-of-truth rule rendering, shared usage,
key-removal scope and accessibility. No further findings.
