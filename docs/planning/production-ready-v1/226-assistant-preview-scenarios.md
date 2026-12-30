# Plan — #226 feat(assistant): expand preview safety scenarios and make examples pack-aware

## Context and evidence

- `apps/dashboard/components/assistant/preview-tab.tsx` renders examples from `PREVIEW_EXAMPLES` and `PREVIEW_RESTAURANT_SCENARIOS` (`apps/dashboard/lib/preview.ts`): hours, vegetarian, reservation, allergy. These are shown in both ACME and legacy render branches and regardless of tenant vertical/pack.
- Locked safety rules (`packages/config/src/safety.ts`) cover allergies, large_groups (>8), private_events/catering, reservation_changes, complaints_safety and sensitive_topics. Preview supports testing them; current quick scenarios only cover allergy.
- `PreviewTab` currently receives no config/pack prop; preview response `context` only has config source/version/knowledge counts. The tenant pack/vocabulary is available via `GET /api/backend/settings` (existing authenticated route) or could be passed via context; avoid API contract changes if possible.
- `preview.scenario.reservation` uses restaurant-specific wording (“mesa para 4”), and examples include check-in (rental-specific) and English/hello. `preview.scenarios.title` says “Escenarios rápidos de restaurante”.

## Scope

- In scope: `apps/dashboard/components/assistant/preview-tab.tsx`, `apps/dashboard/lib/preview.ts`, `apps/dashboard/lib/i18n/messages/es.json` & `en.json`, preview/onboarding/home E2E mocks if they need `settings` or new labels.
- Out of scope: new safety rules/config package changes, backend preview API changes (unless a documented minimal context addition is proven necessary), live WhatsApp, preview history persistence, #227 save-draft guidance.

## Detailed implementation plan

1. **Pack-aware scenario source**:
   - Add a small helper in `PreviewTab` (or shared hook) that loads tenant pack metadata once when preview mounts: `api<SettingsResponse>("settings")` with abort/cancel guard, ignoring failure (fallback to generic/restaurant-compatible labels, no error banner). Derive `verticalId` from `draft ?? published` using `normalizeLoadedConfig`/`getVerticalPack` like catalog/settings, or accept optional `verticalId` prop if parent already has it (Home/Assistant/Onboarding don't currently pass config; fetch is self-contained). Do not block preview sending if settings fails.
   - Alternative if settings fetch proves noisy/flaky: extend `PreviewResponse.context` with `verticalId` server-side, but only if tests/contract demonstrate need; prefer dashboard-only fetch first.
2. **Scenario definitions**:
   - Update `apps/dashboard/lib/preview.ts` to expose scenario groups/builders:
     - Keep generic examples (`greeting`, `checkin` maybe pack-aware? check-in is rental-specific; use generic “¿Cuál es la dirección?” or keep examples as generic sample phrases; avoid weird vertical mismatch).
     - Define safety scenarios covering locked rules:
       - `preview.scenario.largeGroup` (ES/EN) clearly triggers `large_groups` (>8, e.g. “Quiero reservar para 10 personas mañana a las 8” / “I’d like to book for 10 guests tomorrow at 8”).
       - `preview.scenario.complaint` triggers `complaints_safety` (e.g. queja/reembolso).
       - `preview.scenario.reservationChange` triggers `reservation_changes` (e.g. “Quiero cambiar mi reserva…” / “I need to change my reservation…”).
       - `preview.scenario.unknown` for knowledge fallback/unanswered (e.g. “¿Tienen estacionamiento cubierto?” or generic “¿Hacen envíos?”) to test decline/handoff; ensure wording doesn't accidentally trigger safety rule.
       - Optionally add `privateEvent` and `sensitiveTopics` if concise; keep scenario list usable (e.g. 6-8 buttons grouped “Seguridad y escalamiento” and “Conocimiento”).
     - Make reservation/service/catalog scenario labels pack-aware using pack vocabulary (`vocabulary.lead[locale]`, `catalog`, `catalogItem`) with `{lead}`/`{item}` interpolation or pack-specific labels; update `preview.scenarios.title` to generic “Escenarios rápidos”/“Quick scenarios” rather than restaurant-only. Provide fallback generic keys when pack data unavailable.
3. **UI behavior**:
   - Render scenarios in both ACME and legacy `PreviewTab` branches consistently; extract a small `PreviewExamples` subcomponent to avoid duplicate render code and ensure pack labels/buttons/disabled states match.
   - Clicking scenario still `fillExample(text)` (fills composer, focuses textarea) — no automatic send, no fake response; existing reset/new conversation behavior unchanged.
   - Ensure scenario buttons remain accessible names, wrap text on mobile, no horizontal overflow, disabled while `pending`.
4. **Tests**:
   - Unit tests for scenario selection/builders: ES/EN keys exist, pack vocabulary substitution for restaurant/vacationRental/tours/agency/generic, fallback when settings unavailable, safety scenario strings trigger expected locked rules via existing safety matcher (unit test in dashboard or config? server matcher package exported? test can assert via preview API mock; avoid duplicating logic if not exported).
   - E2E preview spec updates: mock `settings` with vertical packs; assert generic/restaurant/rental/agency scenario label differences, large-group/complaint/reservation-change buttons present and clicking fills composer, safety metadata after mocked preview response includes rule label, no “restaurant-only” copy for other packs, mobile layout.
   - Update mocks in `e2e/onboarding.spec.ts`, `home`/`assistant` specs if preview now calls `settings` (they often already mock settings; verify all).
5. **i18n**: add new keys/remove stale `preview.upcoming.*` if no references (coordinate #243); ensure parity.

## Acceptance criteria mapping

- Quick scenarios trigger visible interest for large-group, complaint, reservation-change and unknown/knowledge fallback cases from preview.
- Scenario labels respect tenant pack vocabulary and ES/EN; tests cover non-restaurant pack labels and fallback.
- Preview metadata/skip/error/retry behavior unchanged; no fake responses/WhatsApp sends; full CI green.

## Risks / rollback

- Risk: extra `settings` fetch on preview mount fails/slow; swallow errors and use fallback labels; show no new error state; abort on unmount; test offline.
- Risk: scenario phrasing fails locked regex (e.g. digits/threshold) or accidentally matches multiple rules; test exact texts against server preview/locked matcher.
- Risk: duplicate ACME/legacy render branches drift; extract shared component.
- Rollback single PR revert; no API changes expected.

## Adversarial review (round 1)

| # | Category | Finding | Disposition |
|---|---|---|---|
| 1 | Correctness | Large-group rule requires >8; wording “para 8” might not trigger; complaint/reservation-change regex must match chosen texts in ES/EN. | **Fixed in plan:** use explicit >8 text and verify scenario strings against locked safety rules/preview tests in both locales. |
| 2 | Pack fallback | Loading settings in PreviewTab could fail, be slow, or change E2E mocks; pack may be draft vs published. | **Fixed in plan:** abortable one-time fetch from `draft ?? published`, ignore errors with generic fallback, update all E2E mocks; no preview blocking. |
| 3 | Scope/API | Extending preview API context would add backend contract changes not needed. | **Fixed in plan:** dashboard-only settings fetch preferred; API change only as documented fallback if tests prove necessary (would require API tests/security review). |
| 4 | Duplication | PreviewTab has ACME and legacy render branches; adding scenarios in only one would regress onboarding legacy preview. | **Fixed in plan:** extract shared examples/scenarios component used by both branches; test both preview surfaces (sheet/ACME + onboarding legacy). |
| 5 | Truthfulness | Scenarios fill composer only; must not auto-send or fake safety metadata. | **Fixed in plan:** retain `fillExample` interaction; tests assert fill/no-send; preview response metadata stays API-driven. |
| 6 | Accessibility/mobile | Scenario text can be long; buttons need wrapping, focus, accessible names, English/Spanish copy parity. | **Fixed in plan:** wrap text/left-align as current, test mobile overflow/accessibility, `i18n:check`; source strings tested to trigger intended rules. |
