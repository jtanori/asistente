# Plan — #233 clarify owner notifications, webhooks and template requirements

## Context and evidence

- `settings-screen.tsx` `#avisos` section currently contains the owner WhatsApp
  alert checkbox/fields; `#integraciones` contains handoff/lead/alert webhooks plus
  `IntegrationCapabilities`. Server contract in `packages/config/src/validate.ts`:
  owner alerts require phone/templateName/templateLanguage only when
  `ownerAlerts.enabled` is true and mode is publish; URLs are validated when
  present; handoff webhook is required at publish only when handoff is enabled.
- `settings.spec.ts` locates owner alert fields under `#avisos` and webhook fields
  under `#integraciones`, checks publish validation and draft saves; task adds 7
  section nav links.

## Scope

- Keep section anchors/nav and field locations stable (`#avisos` owner alerts;
  `#integraciones` handoff/lead/alert webhooks) to avoid moving data/E2E breaks.
- `#avisos`: introduce clear subheading/legend for owner WhatsApp alerts distinct
  from generic webhooks; add concise relationship/requirement explanation:
  - draft save does not require owner alert fields; enabling alerts + publishing
    requires phone, templateName and templateLanguage (matching server/client
    validation); optional when disabled.
  - Show requirement status summary (e.g. phone/template/language ✓/pending
    badges or text) based on current draft; accessible and not color-only.
  - Add safe examples/placeholders and FormField hints:
    - phone: international format `+521555000000`, pattern example;
    - template name: exact approved Meta template name, max 64 chars, e.g.
      `owner_alert`;
    - template language: `es`, `en`, `es_MX`, `en_US` etc.
  - Keep all field ids/labels/errors; preserve values when toggling off/on (do
    not clear hidden data).
- `#integraciones`: split visible groups with subheadings/legends:
  - “Webhook de traspaso (atención humana)” with its publish requirement/hint
    and existing status warning when handoff enabled and URL missing;
  - “Webhooks de clientes y alertas” containing lead/alert URL fields with clear
    optional labels, placeholders/examples and purpose text that matches existing
    contract (configured URLs only; no fake send/test buttons, no invented retry
    or payload guarantees).
  - Keep IntegrationCapabilities section read-only as established by #232.
- i18n ES/EN keys for group headings, hints, examples, requirement summary and
  optional/required copy; no backend/API/schema changes.
- Tests:
  - Unit/config validation unchanged (existing config-model tests cover rules).
  - E2E `settings.spec.ts`: existing spacing/selectors preserved; owner alerts
    enabled shows pending requirements, complete three fields shows complete,
    draft save allowed with missing alert requirements but publish returns error
    summary, disabled alerts fields preserved; webhook group headings/hints and
    publish handoff rule covered; ES/EN parity; accessibility roles/labels and
    mobile layout.
  - Full CI gate.

## Out of scope

- Meta template creation/approval workflow, WhatsApp Cloud API setup, sending
  notifications, changing webhooks/notification schema or validation rules.

## Risks / dependencies

- #232 touches `#integraciones` capability copy; sequence #232 before #233 and
  keep #233 focused on form grouping/hints/requirements. #234 later uses field
  anchors and validation paths, so keep ids/paths stable.

## Acceptance criteria mapping

- [ ] Notifications UI separates owner alerts vs webhooks and explains publish
  requirements.
- [ ] Accessible labels/hints/errors; ES/EN parity; tests updated/green; no API
  or schema changes.
