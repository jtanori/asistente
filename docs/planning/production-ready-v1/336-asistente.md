# Plan — #336 Warm Coral Wave 2: Asistente visual integration

## Context / dependencies

- Frozen source: prompts **9 (Personalidad)**, **21 (Reservas)**, **22 (Atención humana)**, **23 (Si no sabe)**, **24 (Probar borrador v4)**; screenshots `06-asistente-personalidad.png` and secondary `21-*`–`24-*`.
- Requires #311 sidebar-only section navigation/active headings and #330 shared components/status; tokens #316; mobile #313 deferred.

## Scope

- Update `components/assistant/{assistant-screen,assistant-config,preview-tab,preview-sheet,health-summary-card,locked-safety-rules,onboarding-banner}.tsx` using Wave 1 primitives; remove internal duplicate `TabsList` (#311), preserve `?tab=` deep links/dirty guards.
- Personalidad: tone/fallback/reply length/capabilities/required lead fields/pack-aware guidance, version/status badges (Producción/Borrador/Cambios sin guardar), save/publish/draft states and validation; no fake capabilities.
- Reservas: requested data fields + package recommendations/guidance, pack vocabulary, edit/save/validation states.
- Atención humana: live handoff health/status, webhook prerequisites/guidance, locked safety rules explaining enforcement with no controls.
- Si no sabe: fallback configuration and truthful behavior preview.
- Probar borrador v4: simulation sheet/tab showing saved draft scope (`Probando borrador guardado v4`, not published v3), safety/allergy behavior, real preview API errors/retry, capture fields; no fake WhatsApp delivery.
- Preserve config draft/save/publish/unsaved guards/session guard/preview semantics, loading/error/empty/saving states, i18n.

## Non-goals

- No API/schema/business-logic changes or new assistant capabilities; no mobile redesign; no duplicate tab navigation.

## Tests / verification

- Update/extend `e2e/assistant.spec.ts`, `e2e/preview.spec.ts`, `i18n.spec.ts`, `ui-quality.spec.ts`, `session-guard.spec.ts`, `shell.spec.ts`; preserve safety/locked rules/preview/draft/pack-aware tests and add heading/state assertions.
- Unit tests config-model/preview/lead guidance remain green; token parity; dashboard typecheck/unit/ESLint/secrets/CI verify.
- Visual QA prompts 9/21–24 desktop; verify no fake delivery/fake capabilities; no raw colors/arbitrary radii.

## Risks / edge cases

- Locked safety rules must remain non-interactive and truthful; allergy/food safety must escalate; preview must never claim production/delivery.
- Pack vocabulary (reservas label) must stay consistent between sidebar/heading/config content.
- Preserve dirty discard confirmation when opening preview or navigating sections.

## Acceptance mapping

- [ ] All Asistente sections/dialogs/states match frozen prompts 9/21–24 and DESIGN.md using shared Wave 1 components.
- [ ] Existing config/preview/safety/handoff/i18n behavior preserved; tests updated; CI green.
- [ ] No API/schema changes/raw colors/arbitrary radii.
