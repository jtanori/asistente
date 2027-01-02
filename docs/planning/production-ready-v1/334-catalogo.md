# Plan — #334 Warm Coral Wave 2: Catálogo visual integration

## Context / dependencies

- Frozen source: prompts **6 (04 Catálogo · Cuadrícula)**, **7 (04b Catálogo · Lista)**, **38 (crear/editar)**, **39 (importar CSV)**, **40 (diálogos y estados)**; screenshots `04-catalogo-cuadricula.png`, `04b-catalogo-lista.png`, secondary `38-*`, `39-*`, `40-*`.
- Requires Wave 1 #311/#330 and #316 tokens. Existing catalog behavior from #241/#273; product features #303–#306 stay deferred.

## Scope

- Update `components/catalog/catalog-screen.tsx` (split helpers only if needed) using Wave 1 shared components/status patterns/tokens; preserve `lib/catalog-*.ts`.
- Grid/lista views: cards/rows, search/category/availability filters, selection/bulk action confirmation; create/edit element panel/form with validation/focus; CSV import preview/errors/duplicate policy/confirm flow; dialogs/states (empty/loading/error/retry, bulk confirm, import errors, availability/allergen states).
- Catalog semantics from DESIGN.md: separate allergen declaration (`Alérgenos declarados`, `Sin alérgenos declarados`, declaration incomplete) from review status (`Revisada`, `Pendiente de revisión`, `Requiere revisión`); never imply allergen-free; use shared badges/status tokens.
- Preserve tenant isolation/audit, optimistic/bulk behavior, existing API contracts, i18n ES/EN, keyboard/focus.

## Non-goals

- No new catalog capabilities (duplicate/reorder, multilingual catalog, seasonal archive, bulk price, share/QR/PDF, variants, Excel/Sheets/PDF/photo import) — tracked in #306/#303/#304/#305; no schema/API changes; mobile #313 deferred.

## Tests / verification

- Update/extend `e2e/catalog.spec.ts`, `i18n.spec.ts`, `ui-quality.spec.ts`, `session-guard.spec.ts` as needed; preserve import/validation/duplicate/bulk/filter/availability/allergen tests and add visual/state assertions where practical.
- Unit tests `lib/catalog-import`, filters etc remain green; token parity; dashboard typecheck/unit/ESLint/secrets/CI full verify.
- Visual QA prompts 6/7/38/39/40 desktop; no raw colors/arbitrary radii.

## Risks / edge cases

- Allergen declaration vs review status can be conflated in UI copy/badges; enforce distinct semantics/tests.
- Large catalog list/board/selection interactions must preserve optimistic updates/rollback and keyboard accessibility.
- CSV preview/error states must not auto-write; preserve confirmation and duplicate overrides.

## Acceptance mapping

- [ ] Catálogo grid/lista/form/CSV/dialogs/states match frozen prompts 6/7/38/39/40 and DESIGN.md.
- [ ] Existing catalog behavior/tests preserved; new assertions cover allergen semantics/status states; CI green.
- [ ] No new product phases/API/schema/raw colors; uses Wave 1 tokens/components.
