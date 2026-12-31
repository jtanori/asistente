# Adversarial review — #243

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Issue-listed keys are already mostly absent; blindly scripting deletions could fail or miss actual current stale keys. | **Fixed in plan:** first audit actual dictionaries/references; remove only proven stale keys currently present (`assistant.unsupported.restaurantFields*` after #237) and document absent prefixes. |
| 2 | Dynamic key construction/tests could make a static grep falsely report unused keys. | **Fixed in plan:** conservative audit including dynamic prefix/template matches and tests; any uncertain key retained and documented. |
| 3 | Deleting `settings.capabilities.comingSoon` or future-provider keys would break active disabled UI in #232. | **Fixed in plan:** explicitly preserve intentionally used disabled-feature keys; only stale/disabled copy from named list removed. |
| 4 | Removing keys after #242 copy changes could leave stale/help keys or race. | **Fixed in plan:** implement last in wave 3 after #237/#242; re-run references and i18n parity. |
| 5 | No guard against stale keys resurfacing. | **Fixed in plan:** add/update i18n unit test asserting stale prefixes absent + ES/EN key parity. |

## Round 2

Re-checked audit method, dynamic-reference safety, preserved active keys, test
guard and ordering dependencies. No further findings.
