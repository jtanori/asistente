# Adversarial review — #233

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Moving webhook fields into `#avisos` would break existing section anchors/E2E and duplicate content. | **Fixed in plan:** keep field locations `#avisos` vs `#integraciones`; add explicit subheadings/groups and cross-reference copy instead of moving fields. |
| 2 | Requirement copy could imply draft save is blocked when owner alerts are enabled; only publish is blocked by server validation. | **Fixed in plan:** explicitly states draft save allowed, publish requires phone/template name/language; tests cover draft save vs publish error. |
| 3 | Toggling owner alerts off might clear/disable fields and cause data loss or stale values. | **Fixed in plan:** keep fields editable/values preserved; requirement summary reflects draft; no data reset on toggle. |
| 4 | Webhook purpose copy could invent delivery/retry behavior not in the API. | **Fixed in plan:** describe only configured URL presence/purpose and existing publish rule; no fake test/send controls; examples clearly illustrative. |
| 5 | Requirement summary must not rely on color only and must remain accessible. | **Fixed in plan:** translated text/badges with explicit done/pending labels; labels/hints via FormField; E2E accessibility checks. |

## Round 2

Re-checked anchor preservation, draft vs publish validation alignment, field-value
preservation, webhook truthfulness and merge overlap with #232/#234. No further
findings.
