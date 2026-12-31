# Plan — #230 migrate Knowledge to ACME primitives and route group

## Context
`/knowledge` lives in `(legacy)/(app)/knowledge` and `knowledge-screen.tsx`, `knowledge-information.tsx`, `knowledge-pair-editor.tsx` rely heavily on legacy classes (`assistant-page`, `assistant-tabs`, `assistant-panel`, `stack`, `section-title`, `btn`, `input`, `select`, `table`, etc.). Behavior includes FAQ CRUD, translations pair editor, gaps, information/policies, conflict recovery, draft persistence, filters, unsaved/session guards.

## Scope
1. Move route to `(acme)/(app)/knowledge/page.tsx`; delete legacy route/files; preserve `/knowledge` URL and optionally support `?view=` contract for #274 (questions default; translations/gaps/information deep links) with unsaved-guard confirmation on view changes.
2. Replace legacy classes with ACME primitives/tokens: `PageLayout`/`PageCard`, `Tabs` or token-styled tab buttons/panels, `FormField`, `Input`, `Textarea`, `Select` (Radix after #277), `Button`, `Badge` (`*Soft` variants + rounded-md), `Alert`/`EmptyState`/`ErrorState`/`LoadingState`, `Card`/table/token utility classes. Preserve accessible tab roles/ids/aria-controls and all form ids/labels.
3. Migrate `knowledge-information.tsx` and `knowledge-pair-editor.tsx` off legacy classes similarly; keep all copy/validation/draft/conflict/archive/gap logic and API contracts.
4. Remove legacy CSS class dependencies; ensure token parity scanner covers new/changed classes.
5. Tests: preserve all existing knowledge E2E/unit coverage (conflict recovery, pairs, filters, archive, information, gaps, keyboard/mobile); update CSS-isolation route expectations; full CI.

## Acceptance mapping
- Knowledge renders under ACME shell with no `globals.css` and token-only styling.
- All knowledge behaviors/URL deep links remain; tests green; #274 can link to views.
