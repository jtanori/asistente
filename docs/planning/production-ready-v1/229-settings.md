# Plan — #229 migrate Settings to ACME primitives and route group

## Context
`/settings` lives in `(legacy)/(app)/settings` (no shell layout of its own but inherits legacy root `globals.css`), while `/settings/legal` already lives under `(acme)/settings/legal` with its own duplicate shell layout. Settings screen uses legacy form classes and native selects. `/settings/legal` is currently outside `(acme)/(app)` shell layout.

## Scope
1. Move `/settings` and `/settings/legal` under `(acme)/(app)/settings/` so both share `(acme)/(app)/layout.tsx` shell/providers and ACME CSS only. Keep `/settings/legal` platform-role gate unchanged; delete `(acme)/settings/legal/layout.tsx` duplicate wrapper and remove legacy settings files (`(legacy)/(app)/settings/*`, `(legacy)/(app)/settings/layout.tsx`).
2. Rework `settings-screen.tsx` to ACME primitives/tokens: `PageLayout`/`SettingsLayout` (consumer composition), `FormField`, `Input`, `Textarea`, `Select` (Radix after #277), `Checkbox`, `Alert`, `Button`, `Badge`, `InlineNotice`, `ErrorState`/`LoadingState`; preserve sections/anchors/hash scroll, validation/error summary/focus, draft/save/publish, unsaved/session guards, all labels/help/fields, ES/EN copy.
3. Convert legacy class usages in `settings-screen.tsx` (and any touched settings subcomponents) to Tailwind/token utilities; no legacy classes or globals dependency. Preserve `WhatsAppSection`, `IntegrationCapabilities`, `HelpTip`, `SettingsTabsNav`.
4. Keep API/schema/tenant contracts unchanged; no new settings fields.
5. Tests: update CSS-isolation unit/E2E to assert settings/settings-legal use ACME theme without legacy accent; run existing settings E2E selector matrix (update only select interaction mechanics if #277 changed them); add route smoke unchanged; full CI.

## Acceptance mapping
- Settings and settings/legal render under ACME shell only, no `globals.css`.
- All fields, validation, save/publish, guards and E2E behavior preserved; no API changes.
