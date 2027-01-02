# Adversarial review — #335 Conocimiento

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Removing internal section tabs could break deep links, guards, or sidebar-only navigation contract from #311/#341. | **Fixed in plan:** remove internal tablist/tabpanels; keep `?view=` deep links and sidebar submenu as sole section nav; active heading reflects current view; update tests to navigate via sidebar/URLs. |
| 2 | Master-detail rewrite could hide or break existing draft/conflict/archived/gap/duplicate workflows and many E2E row/button assertions. | **Fixed in plan:** keep all existing state/handlers/API calls untouched; maintain accessible row elements and existing labels/buttons; extend/adjust tests for new layout and headings. |
| 3 | Dynamic PageLayout title can duplicate inner view headings (`Información y políticas`, `Traducciones ES/EN`). | **Fixed in plan:** only PageLayout h1 carries the view title; inner headings become editor/subsection labels (e.g. `Editar par ES/EN`), avoiding duplicate accessible headings. |
| 4 | Removing internal tabs changes dirty-navigation behavior in tests that switch views with an unsaved draft. | **Fixed in plan:** preserve GuardedLink/sidebar guard behavior; update tests to expect discard dialog on sidebar navigation and keep gap-prefill replacement coverage. |
| 5 | Visual restyle could introduce fake controls or change allergen/conflict semantics. | **Fixed in plan:** use real existing controls/states only, shared status primitives/tokens, no API/schema changes. |
| 6 | Sidebar/help/i18n tests assert old `Conocimiento` heading and internal tabs. | **Fixed in plan:** update affected assertions to active view headings and sidebar links within #335 scope; preserve contextual help anchors. |

## Round 2

Re-checked sidebar-only navigation/heading contract, `?view=` deep links, dirty/session guards, conflict/draft/archive/gap behavior, master-detail accessibility, and ACME token usage. No further plan-level findings.
