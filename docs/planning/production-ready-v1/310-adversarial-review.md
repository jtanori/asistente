# Adversarial review — #310

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Only fixing collapsible trigger could leave flat items/other sidebar buttons inconsistent or vice versa. | **Fixed in plan:** fix shared `sidebarMenuButtonVariants` (`text-left`, `justify-start` with existing collapsed override) so all sidebar buttons match. |
| 2 | Collapsed rail uses `justify-center`/sr-only; adding justify-start could regress collapsed alignment. | **Fixed in plan:** preserve `group-data-[state=collapsed]:justify-center` and verify collapsed flyout/mobile E2E. |
| 3 | Text alignment can be UA-dependent and not proven by class-only checks. | **Fixed in plan:** add Playwright computed-style/DOM regression assertion for parent button/label alignment plus existing shell tests. |
| 4 | Touch/nav behavior, aria-label, active state could regress. | **Fixed in plan:** no markup/nav changes; run existing shell/submenu/keyboard/mobile tests and check active/aria assertions. |

## Round 2

Re-checked scope (single shared class + E2E test), collapsed/mobile behavior and verification. No further findings.
