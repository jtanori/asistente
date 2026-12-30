# Plan — #221 fix(onboarding): align optional policies and remove stale disabled coming-soon blocks

## Context and evidence

- `apps/dashboard/components/onboarding/onboarding-wizard.tsx` ScheduleStep renders an `UnsupportedBlock` with `onboarding.schedule.optionalPoliciesTitle` / `optionalPoliciesNote` and badge `onboarding.status.unavailable` (“Próximamente”).
- `apps/dashboard/components/knowledge/knowledge-information.tsx` already exposes editable optional policy fields via `config.policies`: `lateArrival`, `cancellation`, `pets`, `children`, `dressCode`, `takeoutDelivery`, `parking`, `accessibility`, plus `reservations`.
- Onboarding is locked behind middleware: `/knowledge` redirects to `/` while onboarding is incomplete (`apps/dashboard/middleware.ts`). A link to Knowledge from onboarding would bounce and is not acceptable.
- Stale onboarding keys with no remaining UI consumer: `onboarding.business.verticalDisabled`, `onboarding.schedule.disabledTitle`, `onboarding.schedule.disabledBody`, `onboarding.menu.disabledTitle`, `onboarding.menu.disabledBody`, `onboarding.knowledge.pairedDisabled`, `onboarding.behavior.safetyDisabled`, plus `onboarding.status.unavailable` and `UnsupportedBlock` only used by this block. Existing onboarding E2E already asserts the old disabled copy is absent on steps 1/2/3/6.

## Scope

- In scope: `apps/dashboard/components/onboarding/onboarding-wizard.tsx`, `apps/dashboard/components/onboarding/onboarding-ui.tsx` (remove `UnsupportedBlock` only if unused), new/shared policy field metadata, `apps/dashboard/components/knowledge/knowledge-information.tsx` (consume shared metadata if extracted), `apps/dashboard/lib/config-model.ts` only if shared helper needed, `apps/dashboard/lib/i18n/messages/es.json` & `en.json`, onboarding E2E/unit tests.
- Out of scope: new policy fields, backend/schema changes, relaxing middleware route gating, WhatsApp connection UI, parked items (#68/#51/#70).

## Detailed implementation plan

1. **Create shared policy metadata** (e.g. `apps/dashboard/lib/policy-fields.ts` or a component in `components/config/`):
   - Export the optional policy keys and their `MessageKey` labels currently duplicated in `KnowledgeInformation`: `lateArrival`, `cancellation`, `pets`, `children`, `dressCode`, `takeoutDelivery`, `parking`, `accessibility`.
   - Optionally export a `PolicyFields` component or helper to render labelled textareas bound to `config.policies`, with optional hint/placeholder keys. `#225` will extend this for Knowledge polish, so keep it small and reusable.
2. **Render editable optional policies inline in onboarding ScheduleStep**:
   - Keep existing hours blocks + `reservationPolicy` select.
   - Replace the `UnsupportedBlock` in the reservation policy card with a real optional-policies section (or a second `SectionCard`) using `POLICY_FIELDS` and `updateConfig((draft) => { draft.policies = { ...(draft.policies ?? {}), [key]: value }; })`.
   - Keep fields optional; do not add new required validation. Disabled while `saving`. Preserve `errorFor` mapping for any existing policy/reservation field errors.
   - Update `onboarding.schedule.optionalPoliciesTitle` / `optionalPoliciesNote` copy to say optional and editable now (no “Próximamente”), or replace keys with clear optional copy. Avoid implying fields are required to publish.
3. **Remove dead disabled UI/keys for onboarding**:
   - Confirm `UnsupportedBlock` has no other usage; remove import/export/component if dead. If kept for other future use, leave component but remove unused onboarding call; remove only onboarding keys with zero references (`business.verticalDisabled`, `schedule.disabledTitle/Body`, `menu.disabledTitle/Body`, `knowledge.pairedDisabled`, `behavior.safetyDisabled`, `onboarding.status.unavailable` if unused). Coordinate with #243 (global stale-key cleanup) so we do not remove non-onboarding keys here.
   - Keep `onboarding.status.optional` because step 3 optional catalog still uses status semantics if referenced.
4. **Tests/E2E updates**:
   - Update `apps/dashboard/e2e/onboarding.spec.ts` test “unsupported onboarding sections are visibly disabled without fake controls” to assert real behavior: step 2 shows editable optional policy fields (labels/textarea), no “Próximamente” copy, and saving the onboarding draft sends updated `policies` payload (or at least fields are not disabled unless saving).
   - Keep existing assertions for steps 1/3/4/5/6 and unsaved/validation/publish flows. Add unit coverage if shared metadata/component added.
   - Verify middleware/locked onboarding still blocks `/knowledge` and does not need changes; no link to `/knowledge` is added.
5. **Docs/i18n**:
   - Update ES/EN dictionaries in exact parity; run `pnpm i18n:check`. No README requirement changes unless onboarding copy documentation mentions disabled policies.

## Acceptance criteria mapping

- No onboarding step claims real capability “Próximamente” (except genuinely disabled/support-managed WhatsApp connection).
- Optional policies editable inline (or clearly provided), aligned with Knowledge policy fields and contract.
- Stale onboarding keys/component removed with zero references; ES/EN parity.
- Onboarding draft/save/publish, validation, unsaved guard, step completion and mobile/accessibility behavior preserved; E2E/full CI green.

## Risks / rollback

- Risk: adding many fields makes onboarding step long/cluttered; mitigate with a collapsible/section card or compact grid and helper copy; keep label/description concise.
- Risk: policy field config shape mismatch; use exact keys already accepted by `validateClient` and `KnowledgeInformation`.
- Rollback is a single PR revert; no schema/API changes.

## Adversarial review (round 1)

| # | Category | Finding | Disposition |
|---|---|---|---|
| 1 | Edge/access | A link from onboarding to `/knowledge` would be redirected to `/` by the locked-onboarding middleware. | **Fixed in plan:** render optional policy fields inline; do not add a locked route link or relax middleware. |
| 2 | Duplication | Onboarding and `KnowledgeInformation` could diverge in field list/labels/validation. | **Fixed in plan:** extract shared policy metadata/component and consume it in both. |
| 3 | Scope overlap | Removing all stale coming-soon keys overlaps #243. | **Fixed in plan:** remove only onboarding-specific keys made dead here; leave other keys to #243. |
| 4 | Behavior | Adding optional fields might accidentally make publish validation stricter or change dirty/unsaved behavior. | **Fixed in plan:** keep fields optional, reuse existing `updateConfig`/`validateClient`; add E2E assertion that draft save works and tests for unsaved guard unchanged. |
| 5 | Dead code | Removing the only `UnsupportedBlock` usage could leave unused export or stale keys; existing E2E names/assertions reference old disabled copy. | **Fixed in plan:** verify zero references, remove component only if unused, update onboarding E2E assertions. |
| 6 | Accessibility/i18n | Policy labels exist in `knowledge.information.policy.*`; raw keys must not leak; ES/EN parity required. | **Fixed in plan:** reuse localized labels and test both locales/`i18n:check`; labels linked to textareas. |
| 7 | Security/tenant | No API/schema change; policies saved only through existing tenant-scoped settings draft endpoint. | **Accepted:** no new security surface; full CI gate verifies. |
