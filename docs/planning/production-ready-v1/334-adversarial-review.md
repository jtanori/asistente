# Adversarial review — #334 Catálogo

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Allergen declaration vs review status could be conflated or imply allergen-free safety. | **Fixed in plan:** separate declaration line/badge (`Sin alérgenos declarados` / `Alérgenos declarados` / `Declaración incompleta`) from review status (`Revisada` / `Pendiente de revisión` / `Requiere revisión`); update tests to forbid bare `Sin alérgenos` safety claim. |
| 2 | Adding grid/list switch could break existing card selectors, filters, bulk selection, and mobile behavior. | **Fixed in plan:** default stays grid with `data-slot="catalog-item"` cards; list view is a dense table with same selection/actions/filter state preserved in component; no API/business changes. |
| 3 | Form/import/dialog states could become fake or drop validation/allergen distinction. | **Fixed in plan:** keep real create/edit/import/bulk/delete handlers unchanged; add allergen distinction helper copy only; preserve preview-before-commit and bulk confirmation. |
| 4 | Denser grid/table could overflow mobile. | **Fixed in plan:** grid stays responsive; list table is inside horizontal scroll container; preserve existing mobile E2E no-overflow assertions. |

## Round 2

Re-checked existing CRUD/filter/bulk/import/delete contracts, allergen semantics, responsive containment, and ACME tokens/components. No further plan-level findings.
