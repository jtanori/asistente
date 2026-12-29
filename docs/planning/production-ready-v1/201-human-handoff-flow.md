# #201 — Human-handoff enablement flow: repair and validation guidance

## Plan
- **No contract change.** Server validation (`packages/config/src/validate.ts`)
  stays the source of truth: `handoff.enabled` requires `modules.humanHandoff`
  and `handoff.notifyWebhookUrl` at publish; `assistant.fallback
  "human_handoff"` requires `handoff.enabled`. Draft rules unchanged.
- **Fix the in-place flow in Assistant → Atención humana**
  (`apps/dashboard/components/assistant/assistant-config.tsx`): when
  `config.handoff.enabled` is on, render a live **requirements checklist**
  with the two publish prerequisites, each showing its current state and its
  validation error inline (paths `modules.humanHandoff` and
  `handoff.notifyWebhookUrl` — today the card only renders
  `errorFor("handoff.enabled")`, which never fires for these dependency
  paths, so save failures were only visible in the global error summary):
  - **Module** (`modules.humanHandoff`, "Offer handoff to a person"): the
    toggle already lives in this same Assistant page (Personalidad tab,
    `assistant-module-humanHandoff`). The checklist row links to
    `/assistant?tab=personalidad` so the operator completes it in place —
    no duplicated editor.
  - **Webhook URL** (`handoff.notifyWebhookUrl`): owned by Settings →
    Integraciones. The row links to `/settings#integraciones` (actionable
    navigation to the Settings-owned editor, not a duplicated field).
- **Dynamic helper text:** when handoff is enabled, state exactly what is
  missing and where to complete it; keep the existing generic requirement
  text for the disabled state.
- **i18n ES/EN:** new keys for the checklist (title, row labels, done/missing
  states, action links, enabled-state help). Reuse existing labels
  (`config.module.humanHandoff`, `config.field.handoff.notifyWebhookUrl`) for
  row names.
- **Tests:**
  - API integration (`apps/api/test/config-publish.integration.test.ts`):
    draft save with handoff enabled but missing webhook succeeds (draft
    rules); publish fails 422 with the `modules.humanHandoff` /
    `handoff.notifyWebhookUrl` issues; publish succeeds when both are set.
  - E2E (`apps/dashboard/e2e/assistant.spec.ts`): enable handoff → publish
    shows inline requirement errors/checklist; "Set in Integrations" navigates
    to Settings > Integraciones; after setting the webhook, publish succeeds;
    fallback `human_handoff` without handoff shows its error in Si no sabe.

## Adversarial review
- **Server contract:** no change to `validateDraftConfig`/`validatePublishConfig`
  or the API routes; draft/publish semantics, tenant isolation, and webhook
  requirements preserved. Pass.
- **No duplicated Settings editors:** the webhook remains editable only in
  Settings > Integraciones; Assistant only links to it. The module toggle is
  the existing Assistant toggle (same page, different tab) reached via
  navigation — not a copy. Pass.
- **Error visibility:** every publish-blocking handoff dependency now renders
  inline next to its requirement row (previously only in the global summary),
  and the checklist states what is missing before the save attempt. Pass.
- **Guard interaction:** actionable links use the app's `GuardedLink`, so
  unsaved handoff changes trigger the existing discard/save-draft dialog
  instead of silently losing the edit. Pass.
- **i18n parity:** ES/EN key sets stay matched (enforced by
  `apps/dashboard/lib/i18n/i18n.test.ts`). Pass.
- **Scope:** no new notification providers, no webhook signature changes.
  Pass.
- **Disposition:** proceed.

## Adversarial review log
- Reviewed server contract, editor ownership, error visibility, guard
  interaction, and i18n parity; no blocking findings; proceed.

## Implementation status (2026-12-29)
- Implemented on `arena/33d78f5d-asistente`: requirements checklist in the
  Atención humana card (state badges + inline validation errors + action
  links), dynamic helper text, ES/EN i18n keys, 5 API integration tests
  (draft-save permissiveness, publish 422s for missing module/webhook,
  fallback rule, complete-config publish) and 2 E2E tests (full
  guide-and-publish flow, fallback error in Si no sabe).
- **Verified locally:** dashboard + api typecheck, root lint, i18n parity
  check, full unit suite (`DATABASE_URL_TEST=` — 203 tests, DB-gated
  suites skipped), dashboard production build.
- **Not verified locally (CI will run):** DB-gated integration tests
  (no Postgres/Docker in this sandbox) and Playwright E2E (Chromium
  download blocked by the network allowlist).
