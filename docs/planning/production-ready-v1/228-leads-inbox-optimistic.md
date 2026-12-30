# Plan — #228 feat(leads,inbox): add optimistic lead status/staff actions with safe concurrency

## Context and evidence

- `LeadsScreen` (`apps/dashboard/components/leads/leads-screen.tsx`):
  - `changeStatus(leadId, status)` sets single `pendingLeadId`, calls `PATCH /api/backend/leads/:id {status}`, awaits `loadLeads()` then success notice; errors map via `ApiError`/`messageFromBody`; finally clears pending.
  - `performAction(leadId, action, time?)` calls PATCH `{action, proposedTime?}`; server maps `confirm→converted`, `decline→lost`, `propose_time→contacted` and appends `statusHistory`, updates reservation/status; then refetch/notice.
  - Controls disabled only when `pendingLeadId === lead.id`; starting lead B write replaces `pendingLeadId`, re-enabling lead A while request A is in flight.
- `ContextPanel` (`apps/dashboard/components/inbox/context-panel.tsx`) has `changeLeadStatus` with same single `pendingLeadId` and `onLeadUpdated()` refetch.
- `api()` attaches `x-ab-expected-tenant`/`x-ab-expected-user` via active session expectation; 409 `session_changed` dispatches event; 401 redirects; tenant auth enforced server-side.
- React 19.3.1 has `useOptimistic` and async `startTransition` support (`@types/react` TransitionFunction accepts Promise). #150 decision report recommends client-only `useOptimistic`, no Server Actions/proxy changes, and warns single pending id overlap.

## Scope

- In scope: `apps/dashboard/components/leads/leads-screen.tsx`, `apps/dashboard/components/inbox/context-panel.tsx`, optional shared hook/helper for lead optimistic mutation, ES/EN keys if needed, unit/E2E tests and route mocks (`e2e/inbox.spec.ts`, `e2e/leads*` existing).
- Out of scope: `useActionState`/Server Actions, auth/proxy/session boundary changes, new lead fields/statuses, #68 unread/internal notes/server search/filters, #224 knowledge, realtime SSE (#52).

## Detailed implementation plan

1. **Choose concurrency model: serialize writes per screen**:
   - Requirement from #150/review: per-lead tracking or serialization; avoid concurrent `useOptimistic` transitions reverting each other.
   - Implement a small per-screen mutation lock using both state and ref (`pendingLeadId` state + `pendingLeadIdRef` ref or `pendingMutationRef`) so only one write can be in flight at a time per component; guard at top of `changeStatus`, `performAction`, `changeLeadStatus`: `if (pendingRef.current) return;`.
   - Disable **all** mutation controls while any write is pending (not just `pendingLeadId === lead.id`): status selects, confirm/propose/decline buttons, propose-time send; keep read-only interactions/back navigation allowed. Use `aria-busy`/disabled naturally; keep `pendingLeadId === lead.id` / `pendingLeadId !== null` logic clear to preserve accessible pending feedback.
   - This prevents overlapping writes for same and different leads in both Leads and Inbox context (they are separate components; each serializes its own writes).
2. **Optimistic state with React 19 `useOptimistic`**:
   - In `LeadsScreen`: `const [optimisticLeads, addOptimisticLead] = useOptimistic(leads ?? [], reducer)` where reducer applies optimistic lead patch (`status` and for action `confirm` → `converted`, `decline` → `lost`, `propose_time` → `contacted`, optionally `reservation.proposedTime`, and statusHistory placeholder? Do not fabricate history entries or timestamps—only overlay status/proposedTime visible fields; preserve payload/name/phone). Use `optimisticLeads` for list/board/detail rendering and selected lead lookup, while `leads` remains server base.
   - In `ContextPanel`: it receives `leads` prop from parent (`InboxScreen`); optimistic status should reflect in both context select and parent list when `onLeadUpdated` later refreshes. Options: implement optimistic overlay in ContextPanel for its local select via `useOptimistic` on matched leads, or lift optimistic update to `InboxScreen`/shared helper; choose minimal safe approach: in `ContextPanel`, maintain `useOptimistic` over `matchedLeads` or local status patch while parent `onLeadUpdated` refreshes; ensure context select displays optimistic status immediately and rolls back on error. Coordinate with `InboxScreen` parent `leads` refresh (`onLeadUpdated` likely reloads leads) — inspect to avoid stale base overriding optimistic during transition.
   - Action flow:
     ```
     async function mutateLead(...) {
       if (pendingLeadIdRef.current) return;
       pendingLeadIdRef.current = leadId; setPendingLeadId(leadId); clear feedback;
       try {
         await startTransitionAsync? // use startTransition(() => { addOptimistic(patch); return (async () => { ... })(); })
       }
     }
     ```
     Specifically use React async transition:
     ```
     startTransition(async () => {
       addOptimisticLead(patch);
       try {
         await api(...);
         await loadLeads(); // server-authoritative refetch inside transition
         setNotice(...);
       } catch (cause) {
         // optimistic state rolls back when transition ends + leads base unchanged
         setActionError(...);
       } finally {
         pendingLeadIdRef.current = null;
         setPendingLeadId(null);
       }
     });
     ```
     Ensure `api()` errors are caught **inside** the transition (never unhandled rejection), rollback happens because base `leads` is not mutated until refetch succeeds; preserve `ApiError` status handling/fallback messages and 409 session_changed/401 behavior via `api()`.
   - `performAction`: optimistic patch status mapping same as server; for propose_time include `proposedTime` optimistic overlay if rendered in reservation details; on success clear propose form like today; on error keep form/input so user can retry (preserve current behavior). For action success do not fabricate statusHistory; server refetch returns authoritative history; existing `history.count` updates after refetch.
   - `ContextPanel`: same lock/optimistic pattern; `onLeadUpdated()` may be async; await inside transition before finishing so optimistic state persists until server data reconciles; catch errors inside transition; disabled all lead selects while pending.
3. **Preserve existing behavior/tests**:
   - Keep notice/error strings, status options, list/board views, detail panel, propose-time flow, conversation matching, polling (15s leads conversations) and sequence guards.
   - Check `loadLeads` sequence guard interacting with transition/refetch; ensure a stale poll/refetch cannot overwrite newer optimistic state or server state incorrectly; use existing seq guard and await await.
4. **Tests**:
   - Unit tests for pure optimistic reducer/action mapping (status/action/proposeTime, no mutation of other leads, no fabricated history).
   - E2E with route-intercepted delayed PATCH:
     - Leads: change status for lead A; before PATCH resolves, select shows optimistic value and controls disabled; lead B attempt blocked (no second PATCH); resolve PATCH → refetch shows server state + success notice; reject 422/500 → rolls back to server value + error shown; 409 session_changed dispatches guard behavior; confirm/propose/decline actions optimistic statuses and propose form semantics; existing leads tests updated.
     - Inbox context: same status optimistic/rollback/overlap test; parent list/context reconcile after `onLeadUpdated`.
     - Verify only one PATCH request in flight at a time, all relevant controls disabled during pending, accessibility labels/aria-busy, mobile layout.
   - Existing `inbox.spec.ts`/leads E2E selectors and mock counts checked; full CI gate.

## Acceptance criteria mapping

- Optimistic lead status/staff action shows immediately, reconciles from server refetch, and preserves success notice/error behavior.
- 4xx/5xx rollback + error; 409 session_changed/401 paths preserved; no overlapping writes in LeadsScreen or ContextPanel (serialized with ref/state lock; all controls disabled while pending).
- Existing polling/sequence guards/list/board/propose flows preserved; tests cover success/rollback/overlap/both screens; ES/EN i18n parity; full CI green.

## Risks / rollback

- Risk: async transition/unhandled errors or `useOptimistic` reverting before refetch reconciliation causes flicker; mitigate by awaiting refetch inside transition, catching all errors inside, and testing with delayed PATCH mocks; fallback to manual optimistic patch map with explicit rollback if `useOptimistic` transition behavior proves unreliable in CI.
- Risk: serializing writes changes current parallel multi-lead UX; acceptance allows independent tracking or serialization and safety wins; document in PR.
- Risk: `ContextPanel` optimistic state vs parent `InboxScreen` prop updates race; test parent refresh and coordinate prop reset after transition.
- Rollback single PR revert; no API/auth/session changes.

## Adversarial review (round 1)

| # | Category | Finding | Disposition |
|---|---|---|---|
| 1 | Concurrency | Independent per-lead optimistic transitions could interleave/rollback each other, and UI state ref can lag before render allowing double clicks. | **Fixed in plan:** serialize writes per screen with state + synchronous ref lock, disable all mutation controls while pending; tests assert only one PATCH in flight. |
| 2 | Error/rollback | If API throws inside async transition and is not caught, it could be unhandled or leave pending ref set; errors thrown by `api()` are relied on for rollback. | **Fixed in plan:** wrap all awaits in try/catch inside transition, finally clear ref/state, preserve `ApiError` mapping; E2E test 422/500/409 rollback. |
| 3 | Truthfulness | Optimistic action mapping must match server (`confirm→converted`, `decline→lost`, `propose_time→contacted`) and must not fake statusHistory/audit data. | **Fixed in plan:** shared mapping matches API; overlay only visible status/proposedTime; statusHistory only from authoritative refetch; unit test reducer. |
| 4 | Data reconciliation | `loadLeads` inside transition + parent `onLeadUpdated` in ContextPanel could race with 15s polling or overwrite optimistic state; `leadsSeq` guard must remain. | **Fixed in plan:** await refetch inside transition, keep sequence guards, test delayed responses/overlap; fallback explicit optimistic map if transitions flicker. |
| 5 | Auth/tenant | Must not bypass `x-ab-expected-*` headers, 409 session_changed, tenant scoping or add API changes. | **Fixed in plan:** use existing `api()` and PATCH contracts only; test 409/401; no server/API/proxy changes. |
| 6 | Scope | Could drift into #68 unread/notes/filters or Server Actions from #150 report. | **Rejected/deferred:** strictly existing lead status/actions; `useActionState`/Server Actions out of scope; note #68 parked. |
| 7 | Accessibility/pending | Disabling all controls while pending and optimistic text changes must preserve labels/aria and not trap focus or hide error notices. | **Fixed in plan:** keep disabled states accessible, preserve notices/error regions, add tests for disabled controls/error visibility; no layout changes beyond optimistic values. |
