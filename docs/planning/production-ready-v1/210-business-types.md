# #210 — Introduce additional business types (vacation rental, tours) and pack-driven capabilities

## Plan
- Extend `verticalIdSchema` with `vacationRental` and `tours`; keep `generic`/`restaurant` unchanged.
- Extend `VerticalPack` metadata minimally and truthfully:
  - `moduleKey: "vacationRental" | "tours" | "restaurant" | null` maps each business type to its existing vertical module flag.
  - `defaultCurrency` and `capabilities { hours, catalog, realTimeAvailability }`.
  - `publishRequirements { address, reservationPolicy, hoursBlock }` so restaurant-only publish rules become pack-driven; vacation rental/tours require no extra facts in V1 and existing generic/restaurant configs stay valid.
- Add `vacationRental` and `tours` packs with ES/EN names/descriptions/vocabulary (`Solicitud/Solicitudes/Propiedades/Propiedad` and `Solicitud/Solicitudes/Tours/Tour`), currencies, hours blocks/defaults, module keys, capabilities and publish requirements.
- Update validation to read pack `publishRequirements` instead of hardcoding `verticalId === "restaurant"`; keep paths/messages compatible and ensure restaurant-only rules do not apply to other packs.
- Update config-model `applyVerticalSelection` to be pack-driven:
  - set `verticalId` + `packVersion`;
  - fill default currency and pack hours blocks only when absent (never overwrite edited values);
  - preserve restaurant policy initialization when required;
  - clear vertical module flags (`vacationRental`, `tours`, `restaurant`) and set the selected pack's `moduleKey` (generic null clears only vertical flags; no other modules touched).
- Wire Settings > Negocio and onboarding step 1 vertical labels/descriptions to pack metadata with the UI locale instead of hardcoded per-vertical maps. Keep address/currency/timezone/language/retention fields unchanged.
- Truthful limitations (documented/deferred): shell/leads/catalog/Home labels remain on existing shared copy until a config-aware vertical context exists; catalog UI stays disabled/“Próximamente” (#169); `realTimeAvailability` remains false and no fake availability/booking is introduced. Vertical modules are not exposed as user toggles (existing Assistant/onboarding behavior preserved).
- Tests:
  - `@ab/config`: new IDs validate/publish without restaurant requirements; restaurant still requires address/reservation policy/enabled hours; pack registry metadata/capabilities/module keys/hours/vocabulary ES/EN.
  - Dashboard config-model: applying vacationRental/tours sets defaults/module flag and preserves pre-existing hours/currency/policies; existing restaurant/generic behavior.
  - Settings/Onboarding E2E: new options visible with localized descriptions; selecting vacation rental/tours applies defaults, saves/publishes without restaurant validation; existing generic/restaurant flows and selectors remain green.
  - i18n parity and CI full gate.

## Acceptance mapping
- New types accepted/validated and existing configs valid -> schema + config tests.
- Settings/onboarding expose types with defaults and preserve data -> registry-driven UI + applyVerticalSelection tests/E2E.
- Pack-specific validation explicit/tested, restaurant rules isolated -> validatePublishConfig uses pack.publishRequirements.
- Vocabulary/capabilities wired where existing UI uses vertical metadata; unsupported surfaces disabled/omitted/documented -> Settings/onboarding descriptions/vocabulary metadata, module mapping, capability flags, truthful deferred list.
- ES/EN, tests, CI -> included.

## Implementation
- Extended `verticalIdSchema` with `vacationRental` and `tours`; added `moduleKey`, `defaultCurrency`, `capabilities {hours, catalog, realTimeAvailability}` and `publishRequirements {address, reservationPolicy, hoursBlock}` to `VerticalPack`.
- Added vacation rental and tours packs with ES/EN names/descriptions/vocabulary, currencies, hours blocks/defaults, module keys, capabilities (real-time availability false) and no restaurant publish requirements; generic/restaurant metadata preserved.
- Moved server and client publish validation to pack `publishRequirements`; restaurant remains the only pack requiring address, reservation policy and enabled hours blocks.
- Generalized `applyVerticalSelection` to fill pack currency/hours only when absent, preserve edited fields/policies, clear vertical module flags and set selected pack module.
- Settings/onboarding labels/descriptions now read pack name/description for the active UI locale; removed hardcoded per-vertical label maps. Updated module note copy to explain vertical modules activate with the chosen pack while catalog/real-time availability remain unavailable.
- Deferred explicitly: shell/leads/catalog/Home vocabulary labels remain on shared copy until config-aware vertical context exists; catalog UI stays disabled (#169); no real-time availability/booking.
- Added config unit tests (metadata/capabilities/isolation), dashboard config-model tests (selection defaults/preservation/publish rules) and Settings/onboarding E2E coverage.

## Verification
- Local: config tests (29), dashboard typecheck/unit tests (10 files / 57 tests), i18n check (948 keys), ESLint changed files, `git diff --check`.
- CI: full gate pending PR creation.
