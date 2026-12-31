# Plan — #272 modernize inbox + migrate route to ACME

## Context
`/inbox` lives in `(legacy)/(app)/inbox` and renders custom `PageLayout` + `inbox-page/inbox-grid` classes with `ConversationList`, `ConversationThread`, `ContextPanel`. Upstream pin `83b29a9` has `master-detail` and `three-column` blocks (three-column composes master-detail + resources rail) requiring `data-state`, `skeleton`, `empty`, etc. Existing behavior: `?c=`, `?owner=`, polling 15s/5s with visibility pause, takeover/composer/handoff, optimistic lead updates, mobile list→thread + context dialog focus return, session guard, legacy `/conversations` redirects.

## Scope
1. Move `/inbox` to `(acme)/(app)/inbox/page.tsx`; delete legacy route; preserve `/conversations` redirects; ensure inheritance from `(acme)/(app)` shell/providers/CSS only.
2. Fetch upstream `three-column` and `master-detail` blocks (+ required registry deps `data-state`, `skeleton`, `empty` etc as needed) from `83b29a9`, keep them unedited under consumer components, and compose `InboxScreen` around `ThreeColumnBlock`/`MasterDetailBlock` for list/thread/context where they fit: conversation list as items/custom row adapter, selected thread as detail, context/resource rail for desktop with mobile dialog/sheet fallback. If a block limitation requires custom layout, document adapter rationale in adoption plan and still use ACME structural primitives/contracts.
3. Replace legacy `inbox-*`/`clients-*` classes in inbox components with Tailwind/token utilities + ACME primitives; preserve all existing behavior and responsive layout. Keep ConversationList/Thread/ContextPanel product behavior, URL state, polling, optimistic updates, focus management.
4. Tests: preserve existing `inbox.spec.ts`, `conversation-thread.spec.ts`, `ui-quality.spec.ts`, `shell.spec.ts`; add CSS-isolation/E2E for `/inbox` ACME theme (no legacy accent/globals), mobile 360/390 no overflow, context focus return, deep links/back-forward; full CI.

## Acceptance mapping
- Inbox uses ACME structural composition/primitives; documented mapping/adapters.
- All behaviors preserved; `/inbox` under `(acme)` without globals; tests/E2E green.
