# #211 — Adversarial review: Agency business type pack

## Plan reviewed
- See `docs/planning/production-ready-v1/211-agency-pack.md`.

## Findings and dispositions
- **No schema invention:** Agency reuses existing business/lead/hours/modules/FAQ/handoff contracts; only pack metadata/default fields are added. No new lead schema/database migration. **Pass.**
- **Preservation:** Default required fields apply only when current fields equal previous pack defaults; customized fields are preserved. Hours/currency/policies preserve existing edited values. Existing generic/restaurant/rental/tours configs remain valid. **Pass.**
- **Validation:** Agency publishRequirements all false; restaurant rules stay restaurant-only; client/server validation stay aligned. **Pass.**
- **No misleading CRM/catalog claims:** catalog capability marks readiness only; catalog UI remains disabled (#169); no portfolio/project/invoice/payment fake features. `realTimeAvailability` false. Tab/vocabulary labels are presentation only; URL tab ids unchanged. **Pass.**
- **UI/regression:** Settings/onboarding labels come from registry; added vocabulary line uses pack metadata; Assistant tab label only changes for non-generic/restaurant packs so existing selector tests stay stable. Option-count E2E assertions updated for Agency. **Pass.**
- **Deferred surfaces:** Shell/leads/catalog/Home vocabulary labels remain on shared copy until config-aware vertical context exists; explicitly documented rather than partially wired. **Pass.**
- **Tests:** Config/dashboard unit tests + Settings/onboarding E2E cover Agency selection/publish/default fields/vocabulary/preservation; CI authoritative. **Pass.**
- **Disposition:** Proceed to implementation.

## Implementation log
- Implemented Agency pack, docs/default-field preservation, vocabulary surface and tab label as planned; no fake catalog/availability/project features.
