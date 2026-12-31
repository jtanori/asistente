# Adversarial review — #229

| # | Finding | Disposition |
|---|---|---|
| 1 | Route conflict: `/settings` and `/settings/legal` under different route groups/layouts could duplicate shell/providers or conflict in Next route tree. | Fixed in plan: place both under `(acme)/(app)/settings/`, delete duplicate legal layout, verify build route manifest and CSS isolation. |
| 2 | Moving route to ACME removes legacy CSS: any remaining `input/select/field/fieldset/checkbox-list/meta/stack` classes would be unstyled and break layout/accessibility. | Fixed in plan: migrate every Settings screen class/control to ACME primitives/Tailwind tokens, audit with CSS-isolation tests; no `globals.css` fallback. |
| 3 | Legacy E2E tests rely on labels, ids, hashes (`#cuenta`, sections), and selectOption mechanics; form behavior/unsaved guard could regress. | Fixed in plan: keep ids/labels/section anchors and guard semantics; update only select interaction tests where #277 Radix changes; run full settings E2E. |
| 4 | Error summary/focus, dirty savebar, section scrollspy and mobile savebar could change under new primitives. | Fixed in plan: preserve `SettingsLayout` API/anchors, focus summary on issues, test mobile and keyboard; add/keep CSS isolation assertions. |
| 5 | `SettingsTabsNav` currently rendered by SettingsLayout only; moving legal route might lose tabs/active state or role gating. | Fixed in plan: share shell + tabs nav for both routes; preserve admin/legal role gate and active `aria-current`. |
| 6 | Scope creep into #231–#234 settings features. | Rejected/deferred: only migration/visual parity; feature issues remain separate. |
