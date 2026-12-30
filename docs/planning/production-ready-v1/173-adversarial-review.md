# #173 — Adversarial review: Settings profile fields and integration capabilities

## Plan reviewed
- See `docs/planning/production-ready-v1/173-settings-profile-integrations.md`.

## Findings and dispositions
- **Avoid duplicate fields:** Address/map/currency already shipped in #167; do not add duplicate schema/UI or migrate data. Audit and add focused validation tests instead. **Pass.**
- **Honest capabilities:** WhatsApp status comes from real health query; webhook status derives from actual config URLs; future calendar/payments rows are non-interactive text with disabled badge, no buttons/links/OAuth, so no fake connected state or dead ends. **Pass.**
- **Error/loading/empty states:** Integration panel handles health loading/error via existing LoadingState/ErrorState without hiding existing form; no webhooks shows "Sin webhooks configurados"; webhook rows show configured/not configured. **Pass.**
- **Tenant/security:** No new API surface or secret exposure; webhook URLs remain in tenant config with existing validation; health is already tenant-scoped. **Pass.**
- **Existing settings flows:** Keep all field names/section ids, savebar, unsaved guard and webhook fields unchanged; only append capability panel inside #integraciones and add tests/i18n. **Pass.**
- **Tests:** Config invalid currency/maps coverage, Settings E2E real health states/configured webhooks/future disabled/no buttons/validation save payload/mobile overflow; existing CI gate. **Pass; CI authoritative.**
- **Disposition:** Proceed to implementation.

## Implementation log
- Implemented capability panel and validation coverage as planned; no new provider actions or simulated states.
