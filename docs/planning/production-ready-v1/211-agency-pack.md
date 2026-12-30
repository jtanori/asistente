# #211 — Add Agency business type pack (design, development, creative services)

## Plan
- Add `agency` to `verticalIdSchema` and a first-class `VerticalPack` in `@ab/config`:
  - name ES "Agencia" / EN "Agency"; description ES "Responde preguntas sobre tus servicios y captura solicitudes de proyectos." / EN "Answers questions about your services and captures project inquiries.";
  - vocabulary: lead `Prospecto`/`Lead`, leads `Prospectos`/`Leads`, catalog `Servicios`/`Services`, catalogItem `Servicio`/`Service`;
  - currencies (MXN/USD/EUR/COP/CRC/DOP), weekly office-hours block (`09:00`–`18:00`), defaultCurrency MXN, moduleKey null (no vertical module flag; uses core FAQ/leadCapture/handoff), capabilities `{hours:true, catalog:true, realTimeAvailability:false}`, no publish requirements.
- Extend `VerticalPack` with `defaultLeadFields` so packs can declare sensible default required lead fields without inventing schema:
  - existing generic/restaurant/vacationRental/tours keep `["name","service","date","partySize"]`;
  - agency uses `["name","service","date"]` (contact name, service/project type, timeline/date; no restaurant party-size default).
- Update `applyVerticalSelection` to apply the new pack's `defaultLeadFields` only when current required fields still match the previous pack's defaults; preserve custom edited fields/policies/hours/currency as before. Clear vertical module flags; agency has no vertical module key.
- Surface pack vocabulary in Settings > Negocio and onboarding step 1 under the vertical picker (e.g. “Vocabulario del paquete: Prospectos · Servicios”) so Agency terminology is visible in existing vertical-aware UI without duplicating editors.
- Make Assistant Reservas tab label pack-aware for non-generic/non-restaurant packs (Agency shows Prospectos/Leads; vacation rental/tours Solicitudes/Requests; generic/restaurant keep existing Reservas/Reservations labels/tests).
- Truthful limitations: catalog/portfolio remains disabled/“Próximamente” (#169); no project management/invoicing/payments/real-time availability; shell/leads/Home labels stay on shared copy until config-aware vertical context is added (documented deferral from #210).
- Tests:
  - config: Agency metadata/vocabulary/capabilities/default fields; Agency validates/publishes without restaurant requirements; existing packs unchanged.
  - dashboard config-model: Agency selection applies default fields/hours/currency and clears vertical modules; customized required fields are preserved; publish validation passes.
  - Settings/onboarding E2E: Agency appears with description/vocabulary; selecting Agency/publishing saves expected defaults; existing generic/restaurant/vacation rental/tours flows updated for new option order.
  - i18n ES/EN and CI full gate.

## Acceptance mapping
- Agency pack registered/selectable ES/EN -> schema/registry/Settings/onboarding.
- Existing configs unaffected; preservation verified -> applyVerticalSelection tests.
- Publish validation not restaurant-restricted -> pack requirements tests/E2E.
- Agency inquiry capture/preview fields generic/truthful without party-size default/restaurant labels -> defaultLeadFields + vocabulary/tab labels + existing #171 capture/preview fields; no fake catalog/availability.
- Pack-aware surfaces show Agency terminology where supported; unsupported future features disabled/omitted -> vocabulary line + tab label; documented deferred surfaces.
- Tests/i18n/CI -> included.

## Implementation
- Added `agency` to `verticalIdSchema` and registry with ES/EN name/description, Prospecto/Prospectos/Lead(s) and Servicios/Services vocabulary, office-hours block, currencies/defaultCurrency, moduleKey null, truthful capabilities (catalog readiness only, realTimeAvailability false), no restaurant publish requirements and `defaultLeadFields ["name","service","date"]`.
- Extended `VerticalPack` with `defaultLeadFields`; existing four packs keep their prior defaults. `applyVerticalSelection` now applies the new pack's default lead fields only when current fields equal the previous pack's defaults, preserving customized fields, and continues preserving hours/currency/policies while clearing vertical module flags.
- Settings/onboarding vertical help now displays pack vocabulary via `settings.business.packVocabulary`; Assistant Reservas tab label uses pack lead vocabulary for non-generic/non-restaurant packs (agency Prospectos/Leads; rental/tours Solicitudes/Requests).
- Added config/dashboard unit tests and Settings/onboarding/Assistant E2E coverage for Agency selection, vocabulary, publish, default fields, preservation, and existing pack options.
- Deferred explicitly: catalog/portfolio UI remains disabled (#169), no project/invoice/payment integrations, shell/leads/Home labels wait for config-aware vertical context.

## Verification
- Local: config tests (29), dashboard typecheck/unit tests (10 files / 58 tests), i18n check (949 keys), ESLint changed files, `git diff --check`.
- CI: full gate pending PR creation.

## Post-CI fix
- Normalization previously accepted only generic/restaurant vertical IDs; updated `normalizeLoadedConfig` to use `verticalIdSchema` so saved agency/vacationRental/tours configs are preserved on reload. Added unit coverage for all registered pack IDs; CI verify passed on 1be2dbf.
