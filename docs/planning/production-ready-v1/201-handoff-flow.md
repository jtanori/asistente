# #201 — Repair human-handoff enablement flow and validation guidance

## Plan
- Keep server contract intact: `handoff.enabled` requires `modules.humanHandoff` and `handoff.notifyWebhookUrl`; `assistant.fallback === "human_handoff"` requires `handoff.enabled`.
- Remove dead-end/glitch behavior in the UI:
  - Toggling handoff enabled in Assistant automatically enables `modules.humanHandoff`; selecting `human_handoff` fallback likewise enables handoff + module (both Assistant and onboarding).
  - Normalize legacy inconsistent configs (`handoff.enabled`/`human_handoff` fallback implies module enabled) in dashboard config normalization so loaded drafts are coherent.
  - Keep webhook URL owned by Settings > Integraciones; when handoff is enabled without a webhook, show a clear inline prerequisite alert with actionable link to `/settings#integraciones`, disable Publish (Save draft remains available), and explain that the draft can be saved and publishing completes after configuring the URL. Publish errors remain server-authoritative.
  - In Settings > Integraciones make the handoff webhook requirement/context explicit when handoff is enabled.
- Preserve draft/publish semantics, session guard, i18n ES/EN, no duplicated Settings-owned editor in Assistant.

## Implementation
- Added shared config coherence helpers (`setHandoffEnabled`, `setAssistantFallback`, `setModuleEnabled`, `isHandoffWebhookMissing`) and legacy normalization in `apps/dashboard/lib/config-model.ts`.
- Assistant > Atención humana and Si no sabe now auto-enable the dependency graph, show a warning alert with link to `/settings#integraciones`, and disable Publish while the webhook is missing; Save draft remains enabled.
- Onboarding step 5 uses the same handlers; step 7 shows the prerequisite warning with Settings link and disables Publish until the webhook exists.
- Settings > Integraciones explains when the active handoff webhook is required.
- Middleware allows authenticated `/settings` access during locked onboarding so the prerequisite link is not a dead end; other auth-gated routes remain locked.
- ES/EN copy updated; no duplicated webhook editor added to Assistant.

## Verification
- Local: `pnpm --filter @ab/dashboard typecheck`, dashboard unit tests (9 files / 51 tests), `pnpm i18n:check` (821 keys), ESLint on changed files, `git diff --check`.
- CI: full gate pending at PR creation (build, integration, E2E).
