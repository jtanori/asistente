# Adversarial review — #277

| # | Finding | Disposition |
|---|---|---|
| 1 | Controlled sidebar: if shell writes cookie only on state update, initial render/cookie mismatch or missing write on keyboard shortcut could break collapsed persistence. | Fixed in plan: initialize state from server `defaultOpen`; single `handleOpenChange` persists cookie; verify toggle, ⌘B, reload, cross-route reload. |
| 2 | Upstream sidebar submenu imports `collapsible`/`popover`; missing portal/theme context could lose tokens or break tooltip/flyout focus. | Fixed in plan: install unedited dependencies with Radix deps, add token-parity/CSS isolation, test flyout focus/Escape/outside close. |
| 3 | Radix Select is not a native `<select>`: existing `getByLabel().selectOption()` E2E breaks, FormField clone-injected `id`/`aria-describedby` must reach `SelectTrigger`, and keyboard/mobile behavior can regress. | Fixed in plan: wrap/propagate trigger `id`/aria/error, migrate all consumers/tests to explicit trigger+option interactions, verify keyboard/focus/mobile and validation error association. |
| 4 | Select portal could escape legacy/ACME theme or dialog layering (z-index) and portalContainer needs handling. | Fixed in plan: use upstream select/popover with theme tokens/z-tiers, check in shell/onboarding/catalog/assistant; test mobile dropdown positioning. |
| 5 | Onboarding/assistant forms depend on controlled values and dirty/unsaved guards; Radix callback conversion `onValueChange` may change string checks. | Fixed in plan: keep values in existing state, map empty values carefully, preserve dirty/discard behavior and existing E2E selectors via labels. |
| 6 | Copying upstream files could accidentally reintroduce unreviewed local edits or overwrite consumer wrappers. | Fixed in plan: fetch exact pinned files; only shell/consumer files edited; document compositions in ADOPT/DEFER/REJECT table. |
