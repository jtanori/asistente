# #170 — Reservation requests: list, board, detail and staff actions

## Plan
- Extend `leads` with explicit `reservation` JSONB (date, time, partySize, name, service, area, notes, proposedTime) and `status_history` JSONB; migration `0007_lead_reservations.sql` adds defaults, preserving existing payload rows.
- API GET `/api/leads` serializes `reservation`, `complete` (name/date/time/partySize present) and `statusHistory`; PATCH keeps `{status}` compatibility and adds staff actions `{action:"confirm"|"propose_time"|"decline", proposedTime?}` mapping to converted/contacted/lost, appending history and audit events.
- `/leads` UI keeps existing list/status/select/conversation behavior and adds list/board toggle, complete vs incomplete separation, reservation detail fields and staff action controls (Confirm, propose time, no place) with notices/errors and mobile-safe detail.
- Tests: API integration for serialization/actions/audit; E2E updates for existing flows plus board/actions/incomplete states; i18n/README.

## Adversarial review
- Tenant isolation: all reads/writes scoped by tenant; invalid/unknown lead 404; status/action schema rejects unknown values. Pass.
- Compatibility: existing payload leads remain readable as incomplete reservations; select status flow and conversation link unchanged. Pass.
- Audit/history: staff actions append status history and write audit log; no direct confirm on Home/Inbox. Pass.
- UX: no fake availability; propose time/decline only staff actions; detail remains accessible; mobile no overflow. Pass.
- Disposition: proceed.

## Adversarial review log
- Reviewed tenant isolation, compatibility, audit/history, and mobile layout; no blocking findings; proceed.
