# Adversarial review — #242

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Adding anchors that screens don’t link to (or changing existing anchors) could break existing HelpTips/tests. | **Fixed in plan:** preserve all existing section ids/hrefs; add new ids; grep/audit and update HelpTip `moreHref` + tests together; no dead anchors. |
| 2 | Help copy could claim features not shipped (e.g. gap disposition before #239 approval). | **Fixed in plan:** #242 runs after waves; conditional gap copy depends on #239 shipped/approved; verify actual shipped copy; no coming-soon claims. |
| 3 | Link targets could point to nonexistent routes/queries (`?view=`/`?tab=`/`?preview=1`). | **Fixed in plan:** each section maps to verified supported routes/query contracts (`/knowledge?view=...`, `/assistant?tab=...`, `/assistant?preview=1`, `/settings#...`); E2E follows links. |
| 4 | Help nav growth could overflow/mobile regress or lose accessibility. | **Fixed in plan:** responsive/scrollable nav, unique anchors/headings, mobile no-overflow E2E, accessible link labels. |
| 5 | Overlap with #237 safety link and #243 stale keys. | **Fixed in plan:** #237 links existing `/help#assistant`; #242 adds `#safety` then updates #237 link; #243 removes stale keys after #242 copy is final. |

## Round 2

Re-checked anchor preservation, truthful copy dependency, link targets,
accessibility/mobile and key cleanup order. No further findings.
