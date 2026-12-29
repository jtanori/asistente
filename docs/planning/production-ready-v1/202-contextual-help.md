# #202 — Standardized contextual help and Help page

## Plan
- Add reusable accessible `HelpTip` component (`components/help/help-tip.tsx`):
  - Trigger button with explicit `aria-label`, `aria-expanded`, `aria-controls`, and focus ring.
  - Inline disclosure panel (`role="region"`, labelled by title) rendered in normal flow so it works on mobile without overlays.
  - Escape closes and returns focus to trigger; outside pointerdown closes; optional "Más en Ayuda" guarded link; no animation, reduced-motion safe.
- Add real authenticated `/help` page (`app/(acme)/(app)/help/page.tsx` + `HelpScreen`):
  - Task-oriented ES/EN sections: setup, knowledge, assistant behavior, handoff, policies/hours, WhatsApp/health/integrations, account/legal links.
  - Local anchor nav and shared PageLayout/PageCard cards; internal links only; role-aware legal settings link; no chat/ticket/fake support/external URLs.
- Add Help navigation to authenticated shell:
  - Sidebar secondary group link `/help` (works in desktop sidebar and mobile drawer) with active state/header label.
  - Account menu `/help` item for desktop/mobile header.
  - Keep mobile bottom navigation at 5 items.
- Apply contextual help consistently:
  - Assistant tabs: Personalidad, Reservas, Atención humana (including webhook prerequisite), Si no sabe.
  - Settings sections: Negocio, WhatsApp, Avisos, Integraciones, Estado del servicio, Cuenta, Avanzado via a `help` slot on `SettingsLayoutSection` rendered in the shared card header.
  - Knowledge `Información y políticas` tab.
  - Onboarding schedule/behavior steps where guidance prevents confusion.
- Add ES/EN copy for all help content; ensure every HelpTip links to a real `/help#...` section where applicable.

## Acceptance mapping
- Standardized help components + accessible labels/Escape/focus/reduced motion -> HelpTip contract + E2E.
- `/help` renders real ES/EN guidance reachable from sidebar/account menu desktop/mobile -> shell links + mobile drawer/account menu E2E.
- Config pages expose contextual help covering options/prerequisites/next steps -> tips in Assistant, Settings, Knowledge, Onboarding.
- No dead buttons/links, fake chat/support, external URLs -> internal links checked in E2E and i18n.
- E2E covers Help navigation and contextual help accessibility; i18n parity; CI full gate.

## Out of scope
- Live support chat, ticket integrations, external documentation hosting, page content/layout redesign beyond guidance slots.

## Implementation
- Added `components/help/help-tip.tsx`: button disclosure with aria-label/expanded/controls, inline region panel, Escape close + focus return, outside pointerdown close, optional guarded `/help#...` link, reduced-motion-safe styles.
- Added authenticated `/help` page (`app/(acme)/(app)/help/page.tsx`, `components/help/help-screen.tsx`) with task sections for setup, knowledge, assistant behavior, handoff, policies, WhatsApp/health/integrations, and account/legal links; local anchor nav + shared PageLayout/PageCard; role-aware legal settings link; internal links only.
- Added Help destinations to sidebar secondary nav (desktop + mobile drawer) and account menu; mobile bottom nav remains 5 items.
- Applied HelpTip to Assistant tabs, Settings sections (via new `help` slot on SettingsLayoutSection), Knowledge Information/policies, and onboarding schedule/behavior steps; all tips link to real `/help#...` anchors.
- Added ES/EN copy (901 keys) and updated shell/i18n E2E plus new `e2e/help.spec.ts` covering navigation, mobile drawer/account menu, no overflow, external-link/button checks, and HelpTip focus/Escape/aria behavior.
- Middleware permits authenticated `/help` access while onboarding is locked so onboarding HelpTips do not dead-end; unauth `/help` still redirects to login.

## Verification
- Local: `pnpm --filter @ab/dashboard typecheck`; dashboard unit tests (10 files / 53 tests); `pnpm i18n:check` (901 keys); ESLint changed files; `git diff --check`.
- CI: full gate pending PR creation.
