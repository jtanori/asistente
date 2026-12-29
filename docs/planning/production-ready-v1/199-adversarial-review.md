# #199 — Adversarial review: page layout standardization

## Plan reviewed
- See `docs/planning/production-ready-v1/199-layout-standardization.md`.

## Findings and dispositions
- **Route-group CSS compatibility:** Legal lives under `(acme)` (no legacy `globals.css`); Settings root lives under `(legacy)` (imports `acme.css` + `globals.css`). Shared `SettingsLayout`/`PageLayout` must therefore use ACME/Tailwind tokens and slots, not legacy `.settings-*` classes only. Refactor uses Tailwind utilities + shared components in both. **Pass.**
- **Existing selectors/accessibility:** Keep heading roles/names, legal top nav aria-label `Navegación de ajustes` with Ajustes/Contenido legal links, root section nav `Secciones de ajustes` with 7 links, legal tab/label/button names, `data-slot="legal-preview"`, and section ids/anchors. New legal local nav gets its own label. **Pass.**
- **Save/approval semantics:** Legal Save/Approve remain wired to existing `save`/`approve`, session guard, disabled/title rules, and AlertDialog. Moving actions to shared header must not duplicate button names. Root savebar only renders on dirty; legal keeps persistent header Save so existing/EN tests and first-run saves work. **Pass.**
- **Guards/unsaved changes:** `useUnsavedChangesGuard` in Settings/Legal unchanged; route layouts only remove visual wrappers, providers stay intact. Top nav links remain `GuardedLink` so legal unsaved-changes guard still intercepts `/settings`. **Pass.**
- **Mobile/overflow:** Shared container uses responsive padding/max width; header actions wrap; settings grid collapses to single column with horizontally scrollable local nav; legal added to mobile overflow test at 360/390. Shell mobile bottom nav untouched. **Pass.**
- **Removing legacy wrapper:** Legacy pages no longer rely on `.container.page.app-main`; each page must render a shared `PageLayout`. Audit all legacy pages (`/inbox`, `/leads`, `/knowledge`, `/settings`) covered; `/` and `/assistant` already acme; `/settings/legal` acme. **Pass.**
- **Tests:** Add E2E checks comparing Settings/Legal layout width, top nav active states, legal local section nav and cards; legal mobile overflow test; rerun existing E2E specs. **Pass; CI authoritative.**
- **Disposition:** Proceed to implementation.
