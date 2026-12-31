# Plan — #277 reconcile sidebar/select forks with upstream ACME

## Context
- Upstream `jtanori/acme-ui` pin: `83b29a9`. Upstream `sidebar.tsx` adds `SidebarMenuSub*`/`SidebarMenuCollapsible` and depends on `collapsible` + `popover`; local `sidebar.tsx` is a fork that writes `sidebar_state` cookie directly via `lib/sidebar-state.ts` helpers.
- Local `select.tsx` is a native `<select>` fork; approved decision is to migrate to upstream Radix `Select`. Consumers: `assistant-config.tsx` (tone, fallback), `catalog-screen.tsx` (currency, service period), `onboarding-wizard.tsx` (vertical, currency, reservation policy, FAQ locale). Tests use Playwright `selectOption` on native selects and must be migrated to Radix interactions/accessible labels.
- Existing consumer compositions stay: `components/acme/page.tsx` (`PageLayout`/`PageCard`), `components/settings/settings-layout.tsx`, `components/public-pages-block.tsx` (upstream synced), Wasistant badge radius override; marketing header/footer kept.

## Scope
1. Add Radix deps (`@radix-ui/react-select`, `@radix-ui/react-collapsible`, `@radix-ui/react-popover`) to `apps/dashboard/package.json` + lockfile.
2. Fetch/install unedited upstream `83b29a9` files: `components/ui/sidebar.tsx`, `components/ui/collapsible.tsx`, `components/ui/popover.tsx`, `components/ui/select.tsx`. Keep imports/aliases compatible; verify token parity.
3. Refactor `WasistantShell`: local `open` state initialized from `defaultOpen`; pass controlled `open`/`onOpenChange` to `SidebarProvider`; persist cookie in shell handler via `sidebarCookieValue`/`SIDEBAR_STATE_COOKIE`/`SIDEBAR_STATE_MAX_AGE_SECONDS`; preserve mobile drawer, keyboard shortcut, trigger messages, collapsed behavior (#200 tests). Verify default open remains server cookie driven (no hydration flash).
4. Migrate Select consumers to upstream Radix exports (`Select`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem`, etc.) with accessible labels from existing `FormField`/`label` and stable controlled values. Preserve disabled/aria-invalid/onChange semantics; use unique accessible names. Update E2E helper interactions (open trigger, click option) across assistant/catalog/onboarding/settings/contact where needed; keep native select only where a genuinely different control is needed? None — remove `components/ui/select.tsx` fork.
5. Document ADOPT/DEFER/REJECT inventory in `docs/design/wasistant-acme-adoption-plan.md` (adopt sidebar/select/collapsible/popover; defer calendar/combobox/command/breadcrumb/etc.; reject product blocks as pages; keep #255 marketing header/footer per #258).
6. Tests: unit/typecheck/lint/token parity/CSS isolation; E2E shell persistence/mobile/flyout primitives; select interactions across migrated screens; full CI.

## Acceptance mapping
- Sidebar upstream unedited + controlled by shell; cookie persistence and #200 E2E pass.
- Select fork removed; consumers/tests pass with Radix.
- ADOPT/DEFER/REJECT docs complete.
- #274 has submenu primitives available.
