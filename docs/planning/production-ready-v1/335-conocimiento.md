# Plan — #335 Warm Coral Wave 2: Conocimiento visual integration

## Context / dependencies

- Frozen source: prompts **8 (05 Preguntas)**, **13 (Traducciones ES/EN)**, **14–16 (Por enseñar + Descartar/Vincular dialogs)**, **17 (Información y políticas)**, **18 (Nueva pregunta)**, **19 (Conflicto de edición)**, **20 (Preguntas archivadas)**; corresponding screenshots in `screenshots/` and `screenshots/secondary/`.
- Requires #311 sidebar-only navigation/active headings and #330 shared components/status; tokens #316; mobile #313 deferred.

## Scope

- Update `components/knowledge/{knowledge-screen,knowledge-pair-editor,knowledge-information,knowledge-state}.tsx` using Wave 1 primitives; no internal duplicate tab bar (#311).
- Preguntas view: FAQ list/filter/search, edit/create form with duplicate warning, validation/focus/error summary, answer preview, publish/unpublish/archive lifecycle; use shared badges/status/lifecycle patterns and flat/grouped layout per frozen DESIGN.md.
- Traducciones ES/EN: pair editor, filters/statuses, translation completeness badges, save/unsaved states.
- Por enseñar: gaps list/filter days, Resolver/Descartar (confirmation dialog)/Vincular (dialog with target selection) flows, loading/error/empty states.
- Información y políticas: hours/policies editor/preview, error/loading/saved states.
- Nueva pregunta create mode, edit conflict snapshot/dialog/recovery, archived/restore state; preserve deep links `?view=`, dirty/unsaved guards, conflict handling, API writes, i18n.

## Non-goals

- No API/schema/business-logic changes or new knowledge features; no new gap disposition schema (existing #239 contract); no mobile redesign; no unrelated screen edits.

## Tests / verification

- Update/extend `e2e/assistant.spec.ts` (knowledge tests live there), `i18n.spec.ts`, `ui-quality.spec.ts`, `session-guard.spec.ts`; preserve deep-link/guard/conflict/archive/gap/duplicate tests and add state/dialog/heading assertions.
- Unit tests for knowledge drafts/filters/views/FAQ remain green; token parity; dashboard typecheck/unit/ESLint/secrets/CI verify.
- Visual QA prompts 8/13–20 desktop; no raw colors/arbitrary radii.

## Risks / edge cases

- Conflict recovery/archived records and draft restore are sensitive; do not change merge semantics.
- Removing internal tabs must retain `?view=` sync and dirty guard on sidebar navigation (#311).
- Duplicate warning override must require explicit confirmation and reset on edits; test preserved.

## Acceptance mapping

- [ ] All Conocimiento views/dialogs/states match frozen prompts 8/13–20 and DESIGN.md using shared Wave 1 components.
- [ ] Deep links/guards/conflict/archive/gap/duplicate/i18n behavior preserved; tests updated; CI green.
- [ ] No API/schema changes/raw colors/arbitrary radii.
