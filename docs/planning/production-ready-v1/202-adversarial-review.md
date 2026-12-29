# #202 — Adversarial review: contextual help and Help page

## Plan reviewed
- See `docs/planning/production-ready-v1/202-contextual-help.md`.

## Findings and dispositions
- **Accessibility/keyboard:** HelpTip uses a real button disclosure with aria-label/expanded/controls; Escape closes panel and returns focus; outside pointerdown closes; no modal trap; reduced motion via no animation/transition-none. **Pass.**
- **Mobile/overflow:** HelpTip panel renders in normal flow with max-w-xl and min-w-0; Help page cards and horizontal local anchor nav fit 360/390; mobile bottom nav unchanged (5 items); Help reachable from mobile drawer and account menu. **Pass.**
- **Navigation honesty:** `/help` is internal authenticated route; links point to real routes (`/onboarding`, `/knowledge`, `/assistant`, `/settings#...`, legal public pages) and legal settings only shown for admin/legal roles. No chat/ticket buttons or external URLs. **Pass.**
- **i18n parity:** All new content added to both `es.json` and `en.json`; `pnpm i18n:check` enforced. **Pass.**
- **Existing shell/E2E compatibility:** Adding Help to sidebar secondary group must not alter PRIMARY/MOBILE destinations (mobile grid stays valid). Update existing shell assertion that previously expected no Ayuda link; add Help page/contextual E2E specs and keep existing selectors. **Pass.**
- **Testability:** HelpTip slots include stable data-slot attributes; Help page sections have ids matching `moreHref` links; E2E covers navigation, Escape/focus, account menu, mobile drawer, reduced motion/no overflow. **Pass; CI authoritative.**
- **Disposition:** Proceed to implementation.

## Implementation log
- All planned surfaces implemented; no external URLs, chat/ticket controls, or fake support added.
- Shell test updated from "no Ayuda link" expectation to real nav/account/drawer Help links.

## Round 1 review fixes
- Allowed authenticated `/help` during locked onboarding alongside `/settings` (unauthenticated still redirects to login; other auth pages remain locked). Added middleware unit and onboarding-gate E2E coverage. **Fixed.**
- Updated HelpTip E2E to focus the panel link before pressing Escape, proving focus returns to the trigger. **Fixed.**
- Adjusted existing E2E strict selectors/counts for new Help navigation and settings help tips (account button exact match, sidebar link count 7). **Fixed.**
