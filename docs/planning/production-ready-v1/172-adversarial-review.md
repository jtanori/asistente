# #172 — Adversarial review: Home restaurant metrics and widgets

## Plan reviewed
- See `docs/planning/production-ready-v1/172-home-metrics.md`.

## Findings and dispositions
- **Metric honesty:** All new values are direct counts from tenant-scoped tables/events with documented windows; no percentages, trends, savings or revenue are invented. Unsupported restaurant metrics remain disabled. **Pass.**
- **Reservation parity:** SQL mirrors #170 complete semantics (`payload || reservation`, name fallback including contact, date/time, numeric party size) and excludes converted/lost and incomplete leads. Legacy payload reservations are counted. Potential cast issues avoided with regex before numeric assumptions. **Pass.**
- **Knowledge signals:** gaps use the same 30-day grouping as `/knowledge-gaps` (distinct normalized question + locale); drafts count current draft knowledge items. **Pass.**
- **Compatibility:** Existing summary JSON fields unchanged; new fields default to 0 client-side if an older backend/fixture omits them. DataState empty condition includes new fields so no stale empty state. **Pass.**
- **Tenant isolation/auth:** All subqueries filter `tenant_id = tenantId`; endpoint already authenticates via existing API auth; integration test seeds tenant B data and asserts tenant A counts don't include it. **Pass.**
- **Navigation/labels:** Cards link to existing routes (`/leads`, `/knowledge`) and existing inbox owner filters remain intact; no dead links. **Pass.**
- **Mobile/accessibility:** Cards use existing responsive grid/cards; knowledge card uses clear labels and text, no hidden-only data; add 360/390 overflow check. **Pass.**
- **Tests:** API integration + Home E2E success/empty/error/loading and link assertions; existing Home/UI-quality tests updated. **Pass; CI authoritative.**
- **Disposition:** Proceed to implementation.

## Implementation log
- Implemented planned metrics and widgets; restaurant metrics remain visibly disabled.
- Added integration and E2E coverage; local integration DB suite left to CI per local policy.
