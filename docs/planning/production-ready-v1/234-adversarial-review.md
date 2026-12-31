# Adversarial review — #234

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Several validation paths (`hours.*`, `policies.*`, `assistant.*`, `modules.*`) have no fields on Settings; local-only jump would dead-click. | **Fixed in plan:** explicit path→route mapping to Knowledge/Assistant with `GuardedLink` and unsaved-guard handling; only unknown paths stay plain text. |
| 2 | `FormField` generates internal ids; relying on label text or paths could fail to focus, and focusing a non-interactive wrapper hides the real control target. | **Fixed in plan:** stable `data-field-path` wrapper attributes + explicit focus target query/fallback; keep generated field ids/error associations unchanged. |
| 3 | Naive JSON diff could flag normalized defaults, empty optional fields, or key order as changes, and expose values/PII. | **Fixed in plan:** compare canonical `buildPayload` outputs after `normalizeLoadedConfig`; group only top-level section labels; never render field values in summary; tests cover normalization/unknown keys. |
| 4 | Existing error summary must remain an alert and auto-focus when issues appear, while clicking an issue moves focus to field; interactive items inside alert need keyboard/accessible semantics. | **Fixed in plan:** keep `role="alert"` + initial focus, render buttons/links with existing issue labels and focus-visible styles, preserve text formatting for unknown paths. |
| 5 | No-published-config and saved-draft-without-changes states can produce confusing or false “changed” summaries. | **Fixed in plan:** explicit no-published state and equality state; compare current editor config vs published normalized config; tests cover first publish/discard/publish transitions. |

## Round 2

Re-checked off-page paths, anchor/focus mechanics, canonical diff/PII, alert
semantics, interaction with #231 pack dialog and #233 field anchors. No further
findings.
