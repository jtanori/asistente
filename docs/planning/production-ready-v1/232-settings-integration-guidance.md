# Plan — #232 WhatsApp and integration capability guidance

## Context and evidence

- `settings-screen.tsx` `WhatsAppSection` shows a status badge, help text and a
  link to `#estado`; on missing health it uses token local loading/error states.
- `components/settings/integration-capabilities.tsx` shows a WhatsApp status badge,
  webhook configured badges (handoff/lead/alert) and disabled future Calendar/
  Payments cards (`aria-disabled`, “Próximamente”). Existing `settings.spec.ts`
  asserts there are no connect controls and currently no buttons/links inside the
  capabilities region.
- `useShellHealth()` exposes real `health` data (`status`, `reasons`,
  `whatsapp`, `lastSuccessAt`, `lastFailureAt`, `lastAlert`, pending counts),
  `loading`, `error`, `refresh`; connection is support-managed and must never be
  simulated.

## Scope

Files/areas:
- `apps/dashboard/components/settings/settings-screen.tsx` `WhatsAppSection`:
  - Keep loading/error/retry behavior and real status badge.
  - Add a concise status explanation + next step that is conditional on
    `health.whatsapp.active/configured` (active, configured-inactive, not
    configured), plus real health reason(s) and last success/failure/alert
    summary when present (using a shared, translated health-format helper; no raw
    error payloads or secrets). Never render connect/test buttons.
  - Add links to `#estado` and `/help#whatsapp` (anchors already exist; #242 may
    expand help copy).
- `components/settings/integration-capabilities.tsx`:
  - Keep the capability surface read-only (no buttons/links inside the region) to
    preserve the existing guarantee/tests. Make each capability description
    explain its real status/meaning: WhatsApp support-managed channel status;
    webhooks reflect saved URL presence (optional vs required at publish for
    handoff); future Calendar/Payments cards remain non-interactive,
    `aria-disabled="true"`, with explicit “Próximamente” badge and no fake state.
  - Accept shared health formatting helpers for consistent reason/alert copy.
- Create/reuse a small shared helper (`apps/dashboard/lib/health.ts` or inside an
  existing health module) + unit tests for status label/tone, next-step key and
  reason/last-alert formatting so `HealthSummaryCard` and Settings stay
  consistent and translated. If extraction would risk broad churn, limit helper
  to settings and test it; do not alter health API/types.
- Settings Integrations section wrapper: add a discreet Help link outside the
  capabilities region to `/help#whatsapp` (or `/help#integrations` if introduced
  by #242) and keep existing HelpTip.
- i18n ES/EN keys for conditional guidance/next-step/reason descriptions;
  placeholders/examples remain truthful.

## Behavior and tests

- Status combinations: configured+active, configured+inactive, missing/not
  configured; loading; health error with retry; lastAlert/reasons present;
  no health → no contradictory labels.
- Future providers remain non-interactive (`aria-disabled`, no buttons/links,
  no connect text/action); capabilities region still has `.getByRole("button")`
  and `.getByRole("link")` count 0 (existing E2E preserved).
- E2E update `settings.spec.ts`: active/inactive/not-configured states, health
  error recovery, guidance/Help/status links outside capabilities, ES/EN
  assertions; unit test health helper if extracted; full CI gate.

## Out of scope

- Real WhatsApp/Calendar/Payments integrations, provider connection UI, backend
  changes, sending test requests. Connecting providers from the UI.

## Risks / dependencies

- #242 may adjust Help anchor names; use existing `/help#whatsapp` and `#estado`
  for this PR so links never break.
- Overlaps #233 in Integrations copy; keep #232 focused on capability guidance,
  #233 on notification/webhook/template fields.

## Acceptance criteria mapping

- [ ] Sections explain real status and next step for each capability with
  Help/status links where useful; loading/error/active/inactive covered.
- [ ] Future providers remain disabled/non-interactive; no fake connect actions.
- [ ] ES/EN parity; tests/CI green.
