# #199 — Standardize authenticated page layout and Settings/Legal distribution

## Plan
- Extend the shared ACME page contract in `apps/dashboard/components/acme/page.tsx`:
  - `PageContainer` uses one responsive width/padding contract (`max-w-6xl`, `px-4 py-6 sm:p-6`).
  - Add `PageLayout` (title, optional description, optional header actions, optional sub-navigation, consistent content stack) and `PageCard` (shared bordered card surface for pages/sections).
- Make Settings root and Settings > Legal use the same layout/distribution:
  - Add `SettingsTabsNav` (Ajustes / Contenido legal) shared by both routes; remove the divergent route-level `SettingsShell`/`AcmeSettingsShell` wrappers.
  - Refactor `SettingsLayout` to render through `PageLayout` + `PageCard`, with Tailwind/ACME tokens (so it works identically under both route groups), preserving its section scrollspy nav, header aside, feedback, and sticky savebar.
  - Refactor `LegalEditor` to render through `SettingsLayout` with the same title hierarchy, max width, cards, header actions (status badge + Save/Approve), local section nav (Datos legales / Documentos legales), feedback alerts, and the existing approval dialog/flow. Early loading/forbidden/error states use `PageLayout` with the same settings nav.
  - Add legal page description/section-nav i18n keys (ES/EN).
- Align other authenticated pages on the shared `PageLayout` contract:
  - Home and Assistant switch from hand-built PageContainer/Header/Title/Description/Actions to `PageLayout`.
  - Inbox, Leads and Knowledge wrap content in `PageLayout` with title/description and page actions where present (Leads view tabs), removing duplicated page headings; add an Inbox description key (ES/EN).
  - Remove the legacy layout's outer `.container.page.app-main` wrapper so pages own their shared container consistently.
- Preserve existing content, controls, E2E accessible names, shell/sidebar/mobile navigation, unsaved-change guards, and legal approval/save semantics.

## Acceptance mapping
- Shared wrapper used by Settings root and Legal -> `SettingsLayout` uses `PageLayout`; LegalEditor uses `SettingsLayout`; Home/Assistant/Inbox/Leads/Knowledge use `PageLayout`.
- Legal keeps Settings navigation (Settings + Legal content) active state and same width/spacing/cards/action placement as Settings root -> shared `SettingsTabsNav`, `PageLayout`, `PageCard`, header actions; E2E compares layout width and nav/card behavior.
- Other pages adopt shared header/content distribution -> Home/Assistant/Inbox/Leads/Knowledge migrated.
- Desktop/mobile/a11y/reduced motion/no overflow -> existing E2E selectors preserved, legal mobile overflow coverage added, CI authoritative.
- Tests cover shared layout and legal settings nav/distribution -> settings/legal E2E assertions added.

## Out of scope
- New features or page content rewrites; Settings ownership/section data or legal approval workflow changes; visual redesign of shell/sidebar.

## Implementation
- Extended `components/acme/page.tsx` with `PageLayout` (single responsive container/header/actions/sub-nav/content contract) and `PageCard`, and normalized `PageContainer` padding/width.
- Added `SettingsTabsNav` shared by Settings root and Legal (`Ajustes` / `Contenido legal`, role-aware legal link, active `aria-current`).
- Refactored `SettingsLayout` onto `PageLayout` + `PageCard` with Tailwind/ACME tokens, preserving section scrollspy nav, header actions, feedback, and `settings-layout-savebar` sticky bar.
- Refactored `LegalEditor` onto `SettingsLayout`: shared heading/description, status badge + Save/Approve header actions, local legal section nav (`Datos legales` / `Documentos legales`), shared feedback alerts/cards, and existing approval dialog/session/unsaved guards. Early loading/forbidden/error states use `PageLayout` with shared settings nav.
- Removed route-level `AcmeSettingsShell`/`SettingsShell` wrappers; legal layout renders `WasistantShell` directly; legacy app layout no longer adds `.container.page.app-main`.
- Migrated Home, Assistant, Inbox, Leads and Knowledge to `PageLayout` with shared headers/actions/descriptions; added Inbox description and legal description/section-nav ES/EN keys.
- Added E2E coverage comparing Settings/Legal layout width, shared section nav active states, legal local section nav/cards, and 360/390 px legal overflow.

## Verification
- Local: `pnpm --filter @ab/dashboard typecheck`; dashboard unit tests (10 files / 53 tests); `pnpm i18n:check` (824 keys); ESLint changed files; `git diff --check`.
- CI: full gate pending at PR creation.
