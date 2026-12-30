# Plan — #222 feat(home): replace stale Próximamente card with real next-step actions

## Context and evidence

- `apps/dashboard/components/home/home-screen.tsx` renders a final `<Card>` using `home.planned.*` with only one `data-disabled="true"` item (`home.planned.metrics`: “Métricas del restaurante”).
- `Summary` already exposes real fields used on Home: `openConversations`, `automatedConversations`, `activeHandoffs`, `newLeads`, `pendingReservations`, `knowledgeGaps`, `knowledgeDrafts`, `failedMessages`, `lastEventAt` (`apps/dashboard/lib/types.ts`, API `/api/dashboard/summary`).
- `AppShellProvider` exposes real `health` and `OnboardingBanner`/`HomeHealthCard` already render real status/onboarding states.
- Home currently fetches only `dashboard/summary`; no new API request is required for next-step actions.

## Scope

- In scope: `apps/dashboard/components/home/home-screen.tsx`, new/updated Home card components if helpful, ES/EN i18n keys, Home E2E/unit tests and any snapshots/selectors.
- Out of scope: new backend metrics/analytics/revenue calculations, API/schema changes, parked #51/#70 features, removing `HomeHealthCard`/summary cards or onboarding banner.

## Detailed implementation plan

1. **Remove stale planned card**:
   - Delete the `home.planned.*` card block and disabled `<li>` from Home.
   - Remove `home.planned.*` keys from ES/EN if no other use (coordinate #243; verify with grep).
2. **Add “Siguientes pasos” real-action card (inside/after real summary data)**:
   - Render only from real `summary`/`health` state, never from placeholder data.
   - Deterministic priority list of actionable links, using existing routes and real conditions:
     1. Non-operational `health` → link to `/settings#estado` (reuse existing health copy/action).
     2. `activeHandoffs > 0` → links to `/inbox?owner=handoff_requested` and `/inbox?owner=human_owned` (existing filters already used on Home cards).
     3. `pendingReservations > 0` → link to `/leads` (real pending reservation count).
     4. `knowledgeGaps > 0` or `knowledgeDrafts > 0` → link to `/knowledge` (real knowledge counts; optionally distinguish gaps vs drafts copy).
     5. `failedMessages > 0` → link to `/settings#estado` / Help status anchor (real count; no fake retry action).
     6. `newLeads > 0` → link to `/leads`.
   - If no conditions are active, show a truthful “Todo al día” message/card with real navigation shortcuts to existing screens (`/inbox`, `/leads`, `/knowledge`, `/catalog`, `/assistant`) — only if we want persistent quick actions; avoid implying capabilities/metrics that do not exist.
   - Cap displayed next steps (e.g., 3–4 most relevant) to avoid clutter; include accessible headings/links and mobile-friendly layout. Use ACME `Card`, `buttonVariants` or `GuardedLink` (existing Home pattern) for navigation.
   - Keep `HomeHealthCard`, `OnboardingBanner`, existing summary cards and `PreviewSheet` unchanged; ensure no duplicate health alert/links conflicting visually (reasonable placement after `HomeHealthCard` or before it).
3. **State handling**:
   - Respect existing `DataState` loading/error/retry states. Next-step card should render only when summary data exists (or derive conditionally with safe defaults only after success); never show “0” placeholders as real. If summary fails, show only existing error state/retry, not stale next steps.
   - Use `data-slot="home-next-steps"` and stable accessible names for tests.
4. **Tests**:
   - Update/add Home E2E in `apps/dashboard/e2e/home*.spec.ts` (locate existing Home spec) covering: no “Próximamente” text; pending reservations/knowledge/handoffs conditions render real links; all-clear state renders truthful next-step/empty copy; error/loading states do not show fake actions; mobile no overflow.
   - Add unit test for pure next-step selection helper if extracted (e.g., function takes `summary`/`health` returns keys/route targets), covering each condition boundary.
5. **i18n**:
   - Add `home.nextSteps.*` keys in ES/EN for title/description/labels/empty state; reuse existing metric/health keys where appropriate; `pnpm i18n:check`.

## Acceptance criteria mapping

- Stale “Próximamente” placeholder/disabled card removed; only real available actions/data shown.
- Every action uses existing real API data/routes; no fake metrics or new backend/data leaks; tenant scoping unchanged.
- Loading/error/empty/mobile/accessibility behavior covered; ES/EN parity; Home E2E full CI green.

## Risks / rollback

- Risk: too many actions clutter Home or duplicate existing summary cards; mitigate with priority list + cap and tests for deterministic ordering.
- Risk: mismatching `health` status when data loading; use existing health context and only show health action when real health present.
- Rollback single PR revert; no API changes.

## Adversarial review (round 1)

| # | Category | Finding | Disposition |
|---|---|---|---|
| 1 | Truthfulness | Could accidentally imply restaurant metrics/revenue still exist via leftover keys or new copy. | **Fixed in plan:** delete planned card/keys and restrict new actions to real summary/health conditions. |
| 2 | State edge | Showing next steps during summary loading/error could present stale/default zeros as real. | **Fixed in plan:** render only from successful summary/health data; test error/loading states. |
| 3 | Security/tenant | New links could expose filters/data across tenants? | **Accepted/mitigated:** all links are existing authenticated routes/filters already used on Home (`/inbox?owner=...`, `/leads`, `/knowledge`, `/settings#estado`); no API/data changes. |
| 4 | UX/duplication | Existing Home summary cards already link to some same routes; repeating everything could be noisy. | **Fixed in plan:** deterministic priority list capped to most relevant actionable conditions; all-clear uses concise shortcuts or existing empty state; tests verify ordering. |
| 5 | Accessibility | Card/heading/links must preserve heading hierarchy and focus styles; mobile layout no overflow. | **Fixed in plan:** use existing ACME Card/GuardedLink/button classes, explicit headings, E2E mobile/accessibility checks. |
| 6 | Tests/docs/i18n | Existing Home E2E may assert old card; i18n keys added/removed must stay parity. | **Fixed in plan:** update Home tests + add condition/error cases; `pnpm i18n:check`; coordinate stale-key cleanup in #243. |
