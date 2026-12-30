# #173 — Settings remaining profile fields and real integration capabilities

## Audit
- Address, map URL and currency fields are already present in `TenantConfig`, `@ab/config` validation, Settings > Negocio and onboarding after #167; existing config tests cover map URL validation and settings E2E covers saving them for restaurant carryover.
- Remaining gap: Settings > Integraciones has no explicit capability/status surface showing which integrations are real vs future placeholders. Business-field validation coverage can be strengthened (invalid map URL + currency validation paths and settings save payload).

## Plan
- Add a read-only `IntegrationCapabilities` panel inside Settings > Integraciones, using real state only:
  - **WhatsApp channel**: real `useShellHealth` status (`configured/active/inactive/none`), with loading/error states via shared components when health is unavailable, explicitly "configuración asistida por Wasistant" and no connect/OAuth button or simulated success.
  - **Webhooks**: derive configured/not-configured state from saved/draft config URLs (`handoff.notifyWebhookUrl`, `notifications.leadWebhookUrl`, `notifications.alertWebhookUrl`), showing real counts/status; no actions outside existing fields in the same card.
  - **Future capabilities**: calendar/online reservations and online payments shown as non-interactive disabled rows with "Próximamente" badge; no buttons, links, OAuth or fake connected state.
- Keep all existing webhook inputs/validation, owner alerts, health card and WhatsApp section unchanged.
- Strengthen tests:
  - Config unit test: invalid currency rejected at `business.currency`; optional business fields trimmed/preserved.
  - Settings E2E: invalid map URL blocks save/publish and shows field error; fixing map URL + currency saves them in draft payload; capabilities panel renders real WhatsApp status (active/inactive/loading/error), webhook configured/not-configured status and disabled future rows without connect/action buttons; mobile overflow check.
  - Existing settings/health/i18n tests remain green; ES/EN i18n.

## Acceptance mapping
- Approved business fields have schema/API/UI support and migration compatibility -> already implemented in #167; covered by existing + strengthened config/settings tests.
- Integration status/actions reflect real backend capability; no simulated state -> capability panel reads real health/config.
- Future providers disabled/omitted, no OAuth/dead buttons -> non-interactive disabled placeholder rows only.
- Settings E2E/tests cover validation and empty/error/success -> new validation + capability state tests, CI full gate.

## Out of scope
- Tenant export/delete UI (#174), new provider implementations/OAuth, catalog/vertical fields (#169/#210/#211), changing webhook signing/rate limits.

## Implementation
- Audited existing #167 profile fields (address/mapsUrl/currency) and kept schema/UI unchanged; added config coverage for invalid currency and trimmed address.
- Added read-only `IntegrationCapabilities` panel in Settings > Integraciones: real WhatsApp channel health status with loading/error-retry states and no connect action; webhook configured/not-configured rows derived from current config URLs; disabled "Próximamente" rows for calendar/reservations and payments with no buttons or links.
- Added ES/EN copy (948 keys) and Settings E2E coverage for capability success/inactive/health-error-retry states, configured webhooks, disabled future providers, business map URL validation and saving address/map/currency.

## Verification
- Local: config package tests (26), dashboard typecheck/unit tests (10 files / 54 tests), i18n check (948 keys), ESLint changed files, `git diff --check`.
- CI: full gate pending PR creation.
