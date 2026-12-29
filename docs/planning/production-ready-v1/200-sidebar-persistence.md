# #200 — Preserve collapsed sidebar state across navigation

## Plan
- Centralize the sidebar preference cookie in a small shared module (`lib/sidebar-state.ts`): cookie name, max-age and parser (`only explicit "false" collapses`). Use it from the provider write effect and server layouts.
- Read `sidebar_state` in every authenticated shell layout and pass `defaultOpen` to `WasistantShell`:
  - `app/(acme)/(app)/layout.tsx`
  - `app/(acme)/settings/legal/layout.tsx`
  - `app/(legacy)/(app)/layout.tsx` (currently missing cookie read, so it always mounts expanded and its effect overwrites the cookie as `true`, resetting the preference when entering legacy routes such as `/inbox`, `/leads`, `/knowledge`, `/settings`).
- Keep the provider's best-effort cookie write semantics and SSR-first initialization (no client read -> no hydration flicker). Do not add client state hydration or visual redesign.
- Preserve desktop toggle, mobile drawer, keyboard shortcut and tooltip behavior. Ensure collapsed sidebar links/buttons keep accessible names (`aria-label` from `SidebarMenuButton` tooltip) when visible labels are hidden.
- Tests: unit tests for sidebar-state cookie parsing; E2E coverage for collapse -> in-content link -> sidebar navigation across route groups (acme home <-> legacy inbox/settings) -> reload -> expand/reload; existing mobile drawer test remains.

## Acceptance mapping
- Collapsing then navigating via sidebar links preserves collapsed state -> E2E.
- Collapsing then clicking another in-page link preserves collapsed state -> E2E via home content link.
- Reload preserves collapsed state; toggle remains only state change -> E2E + cookie assertion.
- Mobile drawer unchanged/accessibility -> existing E2E plus accessible-name check.
- CI build/E2E pass.

## Out of scope
- Visual redesign or new navigation items; server-side user preference storage beyond the existing cookie.

## Implementation
- Added `apps/dashboard/lib/sidebar-state.ts` with cookie name/max-age helpers and strict parser (`"false"` collapses; missing/invalid expands).
- `SidebarProvider` now writes via shared helpers and `SidebarMenuButton` emits `aria-label` from its tooltip/label so collapsed navigation keeps accessible names.
- Updated `app/(acme)/(app)/layout.tsx`, `app/(acme)/settings/legal/layout.tsx` and `app/(legacy)/(app)/layout.tsx` to read the cookie server-side and pass `defaultOpen`; legacy layout previously defaulted open and overwrote the cookie.
- Added `lib/sidebar-state.test.ts` and Playwright coverage in `e2e/shell.spec.ts` for collapse, in-content link, sidebar links across acme/legacy routes, reload, accessible labels and expand persistence.
