# Plan — #310 Left-align sidebar parent labels

## Context

`SidebarMenuCollapsible` renders a native `<button>` with icon + flex label + chevron. The button lacks `text-left`, so the label span inherits the button UA center alignment and parent labels are centered while flat labels are left-aligned. Fix is in shared `apps/dashboard/components/ui/sidebar.tsx` (`sidebarMenuButtonVariants`/collapsible trigger content), covering Knowledge, Assistant and Settings in expanded and collapsed/flyout/mobile states.

## Scope

- Add `text-left` (and explicit `justify-start`, overridden by existing collapsed `justify-center`) to the shared sidebar button variants / collapsible trigger so icon-left, label-left, chevron-right.
- Preserve icon order, labels, active/hover/focus, collapsed rail flyout, mobile drawer, aria-label, keyboard behavior.
- Add E2E/DOM regression assertions in `apps/dashboard/e2e/shell.spec.ts`: parent buttons have computed `text-align: left` / label starts after icon; expanded, collapsed flyout and mobile drawer remain usable; active state/aria unchanged.
- Plan/review docs only otherwise; no nav/routes/text changes.

## Verification

Local targeted: eslint changed TS/TSX files, dashboard typecheck, dashboard unit tests if touched, `pnpm secrets`, `git diff --check`; CI full `pnpm verify` authoritative (E2E test added).

## Acceptance mapping

- Parent labels left-aligned consistently with flat items; icon/chevron preserved.
- Active/focus/hover/collapsed flyout/mobile drawer/aria unchanged.
- Regression coverage added; CI green.
