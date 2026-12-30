# #210 — Adversarial review: additional business types and pack capabilities

## Plan reviewed
- See `docs/planning/production-ready-v1/210-business-types.md`.

## Findings and dispositions
- **No fake capabilities:** `catalog` metadata marks intent only; catalog UI remains disabled (#169), `realTimeAvailability` is false for every pack, and no availability/booking behavior is added. New types select existing generic capture/FAQ/handoff flows only. **Pass.**
- **Validation isolation:** Restaurant address/reservation/enabled-hours rules move to pack `publishRequirements`; vacation rental/tours publish without restaurant requirements; existing restaurant tests and error paths preserved. **Pass.**
- **Data preservation:** `applyVerticalSelection` initializes currency/hours only when absent and preserves existing hours/policies/edited business fields; existing configs remain valid. Module mapping only clears/sets vertical module flags, leaving FAQ/leadCapture/handoff untouched. **Pass.**
- **UI/i18n:** Settings/onboarding use pack ES/EN metadata with current UI locale; no hardcoded label maps that break when adding future packs. New descriptions are truthful; unsupported shell/catalog vocabulary changes are explicitly deferred rather than half-wired. **Pass.**
- **Tests/regression:** Unit tests cover new IDs, metadata/capabilities, validation isolation and selection defaults; E2E covers Settings/onboarding options/defaults/publish and existing flows. Existing generic/restaurant labels match pack metadata so selectors remain stable. **Pass; CI authoritative.**
- **Disposition:** Proceed to implementation.

## Implementation log
- Implemented pack registry/validation/selection/UI changes as planned; no fake catalog/availability behavior.
