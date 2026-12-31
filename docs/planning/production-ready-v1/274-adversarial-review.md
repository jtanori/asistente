# Adversarial review — #274

| # | Finding | Disposition |
|---|---|---|
| 1 | Deep-link children for Knowledge require URL-driven view; current state is local only, so sidebar links could reset form/dirty state or not highlight active view. | Fixed in plan: read/write `?view=` alongside `activeView`, route through `confirmDiscard` guard before navigating away, default questions. |
| 2 | Settings Legal must be hidden from non-admin/legal roles; role data loads async and may briefly render dead item. | Fixed in plan: derive from `useAppShell` user/platformRole like SettingsTabsNav; hide until authorized; add E2E role tests. |
| 3 | Collapsed rail flyout focus/Escape/outside-close and active parent state can conflict with tooltip/toolbar; mobile drawer submenu initial state can trap. | Fixed in plan: use upstream `SidebarMenuCollapsible`, verify keyboard/focus/Escape/mobile with Playwright; default collapsed groups closed except active branch. |
| 4 | Navigation with dirty forms (Knowledge pair editor/Assistant config/preview) could lose edits. | Fixed in plan: guarded navigation via existing unsaved guard/confirmDiscard; keep preview target behavior; test dirty submenu click. |
| 5 | Added child links could duplicate current settings tabs nav or create confusing active breadcrumb; unknown paths/active parent mismatch. | Fixed in plan: active roll-up helper; preserve SettingsTabsNav; topbar shows localized current route; no dead items. |
| 6 | #277 dependency not merged: shell file differs. | Fixed in plan: branch after #277 merge; consume only synced primitives/exports. |
