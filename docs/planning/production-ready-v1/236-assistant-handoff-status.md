# Plan — #236 live handoff prerequisites/status inline

## Context and evidence

- `assistant-config.tsx` `atencion-humana` tab shows handoff enabled/hours
  checkboxes, a requirement checklist when enabled (module + webhook configured
  badges, Settings links, missing-webhook warning) and `LockedSafetyRules`.
- `useShellHealth()` from `app-shell-provider` provides real channel/dashboard
  `health`, `loading`, `error`, `refresh`; health exposes status/reasons,
  WhatsApp configured/active, last success/failure/alert, pending counts.
- Existing publish guard (`validateClient(..., "publish")` + server) requires
  handoff module + webhook when enabled; Settings manages webhook URL.

## Scope

- In `assistant-config.tsx` `atencion-humana`:
  - Keep existing toggles, checklist, links, warnings and publish behavior; mark
    checklist values clearly as “según el borrador actual” when draft/unsaved
    config is shown (labels reflect editor state, not published runtime).
  - Add a read-only inline “Estado del traspaso” block using `useShellHealth`:
    - loading status text; error alert with existing retry (`refresh`) only (real
      action, no fake test);
    - when health present: real channel status/WhatsApp configured/active,
      overall health status (operational/attention/disconnected) with translated
      reasons using shared health helper (reuse from #232 if available),
      pending handoff/human-owned counts and last success/failure/alert summary
      where available;
    - explicit note: webhook URL is configured in Settings › Integraciones and
      health reflects the live channel/dashboard, not a webhook test; no test/send
      button.
  - Ensure requirement checklist links remain direct (`/assistant?tab=personalidad`,
    `/settings#integraciones`) via guarded links preserving unsaved guard.
  - Add data-slot hooks for tests; responsive accessible list/status roles (no
    layout overflow).
- i18n ES/EN keys for labels/copy/status; reuse `health.card.*` keys where
  possible.
- Tests:
  - E2E `assistant.spec.ts`: handoff disabled/enabled; missing module/webhook;
    complete config; health loading/error with retry; active/inactive WhatsApp
    statuses; pending counts/last failure shown; no fake test/send controls;
    links/hrefs and publish disabled guard preserved; ES/EN, mobile no overflow.
  - Unit health helper if new formatting added; full CI gate.

## Out of scope

- Sending test webhooks, new endpoints, changing handoff API/schema, changing
  health service or publish rules.

## Risks / dependencies

- Health context is separate from config draft; never label draft webhook presence
  as live verified delivery.
- #232/#234 may add shared health/issue map helpers; sequence coordinate.

## Acceptance criteria mapping

- [ ] Handoff tab shows each requirement’s current status and direct action link.
- [ ] No fake webhook test/connection controls; loading/error health honest.
- [ ] Tests cover missing/complete/error states; ES/EN parity; CI green.
