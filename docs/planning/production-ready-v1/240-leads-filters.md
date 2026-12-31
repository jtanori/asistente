# Plan — #240 clientside filtering/search for leads

## Context and evidence

- `components/leads/leads-screen.tsx` loads `leads` (up to 200) and
  `conversations`; computes `displayLeads = useOptimistic(leads, ...)`;
  supports list/board view modes, complete/incomplete sections, selected detail,
  status SelectField (optimistic serialized PATCH with rollback), reservation
  actions, conversation matching, error/empty/loading states.
- No server query/filter UI; existing E2E expects `2 clientes` description,
  list/board displays, status labels `Estado de …`, conversation/lead detail.

## Scope

- Add pure helper `apps/dashboard/lib/lead-filters.ts` (+ tests):
  - filter state `{ query: string; status: "all" | LeadStatus; completeness:
    "all" | "complete" | "incomplete" }`;
  - query normalization: trim/lowercase/accent-fold; match contactName, phone,
    and safe string/number fields in payload/reservation (`service`, `date`,
    `time`, `partySize`, `area`, `notes`, `name`, intent label maybe keyed);
    avoid JSON.stringify whole payload containing unknown PII? Only existing
    lead fields displayed in UI; stringify primitives safely; no logging/server
    calls;
  - `filterLeads(leads, filters, { isComplete })` preserves input order and
    immutable; counts; `isFilterActive`.
- `leads-screen.tsx`:
  - Compute `filteredLeads = filterLeads(displayLeads, filters, isComplete)` so
    optimistic updates preserve filtering; list sections and board columns use
    filteredLeads; board column counts reflect filtered data; selectedLead detail
    retains selected lead if present in `displayLeads` (or clear selection if
    removed? choose: keep detail if lead still in all leads; if status/filter
    hides it, keep detail with note? Plan: keep selected lead from `displayLeads`
    so actions still work, but list selection highlight only when in filtered
    set; tests).
  - Add accessible filter toolbar (responsive wraps): search `Input` with Label
    “Buscar clientes” placeholder/clear; status `SelectField` labeled “Filtrar
    por estado” (all + statuses); completeness `SelectField` “Filtrar por
    solicitudes” (all/complete/incomplete); reset button when active; result
    count/description:
    - when no filters: existing description `2 clientes` / `1 cliente` unchanged;
    - with filters active: new localized “X de Y clientes” (and clear button);
  - Empty states: if original leads empty → existing `clients.empty`; if filters
    produce zero matches → new filtered-empty message with reset button; no fake
    data; loading/error states unchanged.
  - Board/list parity: both use filteredLeads; status changes with active
    status filter may remove item from filtered view after optimistic update;
    notice/error still announce; resetting filters restores; selected detail
    actions remain disabled/serialized correctly.
  - No API/schema/PII changes; no URL requirement (local state only; documented).
- i18n ES/EN keys for labels/placeholders/all/complete/statuses (reuse status
  labels), count format, empty/reset; a11y labels; mobile no overflow.
- Tests:
  - Unit helper: query matches name/phone/service/date/notes accent/case;
    status/completeness combinations; immutable; empty query; no-match.
  - E2E inbox.spec/leads tests: filter by name/phone/service/date; status and
    completeness filters; list and board parity/counts; reset; filtered empty;
    status optimistic update under filter + rollback; conversation/detail
    actions still work; mobile 360/390 no overflow; ES/EN; full CI gate.

## Out of scope

- New lead fields/statuses, unread/notes (#68), server-side search, analytics,
  URL persistence, API/schema changes.

## Risks / dependencies

- Leads screen migrated to ACME in #278; keep token UI/SelectField patterns.
- Filtering uses optimistic display so race/rollback tests must still pass.

## Acceptance criteria mapping

- [ ] Accessible search/filter controls on desktop/mobile with clear empty/reset.
- [ ] List/board views + selection/actions work with filtered sets; tests cover
  filtering/reset.
- [ ] No API/schema/PII changes; CI green.
