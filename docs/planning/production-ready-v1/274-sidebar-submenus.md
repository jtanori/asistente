# Plan — #274 sidebar submenus for Knowledge, Assistant, Settings

## Context
After #277 the shell can consume upstream `SidebarMenuCollapsible`/`SidebarMenuSub*` primitives. Current sidebar is flat; Knowledge has internal views (questions/translations/gaps/information), Assistant has `?tab=personalidad|reservas|atencion-humana|si-no-sabe`, Settings has `/settings` (Sistema) and `/settings/legal` (Legal role-gated).

## Scope
1. Extend `WasistantShell` with collapsible groups using ACME `SidebarMenuCollapsible`:

   - Conocimiento parent → children corresponding to existing views with deep links (`/knowledge?view=questions|translations|gaps|information`), preserving filters/draft/dirty guard when clicking (use guarded navigation/confirmDiscard when needed).
   - Asistente parent → `/assistant?tab=personalidad|reservas|atencion-humana|si-no-sabe`.
   - Ajustes parent → `/settings` (Sistema) and `/settings/legal` (Legal), Legal only rendered for platform roles admin/legal.
   - Keep Inicio, Bandeja, Clientes, Menú, Ayuda as flat links; mobile bottom nav unchanged (primary destinations).
2. Add localized ES/EN labels/aria strings for parent/child navigation; active state rolls up parent; breadcrumb/topbar title reflects current route/child appropriately.
3. Preserve collapsed cookie persistence (#200) and #277 controlled provider; collapsed rail flyout/keyboard/Escape/outside click, mobile drawer, reduced motion, focus-visible rings, touch targets.
4. Knowledge route parses/syncs `?view=` with existing `activeView` state and unsaved guard; Assistant uses existing `?tab=`; Settings links active/role-gated.
5. Tests: E2E shell expanded/collapsed/mobile submenu interactions, role-gated Legal, active parent/child, deep links, dirty knowledge/assistant navigation guard; i18n parity; full CI.

## Acceptance mapping
- Knowledge/Assistant/Settings grouped via ACME submenu primitives; Settings exactly Sistema + Legal (role-gated).
- Collapsed flyout/keyboard/focus/mobile/persistence covered; no dead entries; docs updated.
