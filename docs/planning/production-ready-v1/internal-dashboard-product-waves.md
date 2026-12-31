# Internal dashboard / product issues — execution waves

Date: 2026-12-31

Scope: open internal dashboard/product issues after #254/#277/#229/#230/#274/#272/#278
and the public acquisition work deferred.

## Three waves

### Wave 1 — Settings clarity & safety (implement first, sequential)

1. **#231** — Settings: preview/confirm business type & pack changes before applying defaults
2. **#232** — Settings: WhatsApp/integration capability guidance without fake connect actions
3. **#233** — Settings: clarify owner notifications, webhook fields and template requirements
4. **#234** — Settings: validation jumps and draft-vs-published change summary

Why together: all four touch `apps/dashboard/components/settings/settings-screen.tsx`
plus settings i18n/E2E, with no API/schema changes. Implement in the order above so
each PR stays small and follows the previous UI/anchors.

### Wave 2 — Assistant, Knowledge & Leads UX

5. **#235** — Assistant: pack-aware lead-field guidance
6. **#236** — Assistant: live handoff prerequisites/status inline
7. **#237** — Assistant: locked safety rules explanation + Help link + stale safety keys
8. **#238** — Knowledge: FAQ duplicate warning, validation summary, answer preview
9. **#240** — Leads: lightweight client-side filtering/search

Why together: pure dashboard UX/config-draft features, no schema/API changes. #237
and #238 touch Knowledge/Assistant copy that Wave 3 Help (#242) and cleanup (#243)
depend on.

### Wave 3 — Contracts, catalog tools, Help & cleanup

10. **#239** — Knowledge: gaps resolve/link workflow *(API/schema contract approval gate first)*
11. **#241** — Catalog: category/search filters + safe bulk availability
12. **#273** — Catalog: CSV import phase 1 + import/tool roadmap follow-ups
13. **#242** — Help: guidance anchors for Knowledge, Settings, Agent improvements
14. **#243** — i18n: stale/coming-soon key cleanup

Why together: #239/#241/#273 need API/contract work or larger catalog surfaces;
#242 must follow the shipped UX copy from Waves 1–2; #243 runs last so stale keys
created/left by earlier work are removed in one verified sweep.

## Gates

- Every issue has a detailed plan (`<n>-*.md`) and adversarial review
  (`<n>-adversarial-review.md`) in this directory before coding.
- One issue per PR, linked acceptance criteria, Scope lock/triage, verification
  per `.agent-local.md` (targeted locally, CI authoritative full gate).
- #239 implementation is gated on explicit approval of the proposed
  disposition/API contract in its plan before adding migration/endpoints.
- #273 implementation must open/split the documented Excel/Sheets/PDF and
  catalog-tools follow-up issues before shipping phase 1.
