# #169 — Adversarial review: catalog model/API/UI/onboarding

## Plan reviewed
- See `docs/planning/production-ready-v1/169-catalog.md`.

## Findings and dispositions
- **Tenant isolation/audit:** Every catalog query/write filters tenant_id; invalid/unknown/cross-tenant ids return 404; writes audit in transaction with existing audit helper; integration test seeds tenant B and asserts isolation/audit. **Pass.**
- **Money/data integrity:** Store price in integer cents to avoid float drift; reject negative/non-finite/too-large prices; validate currency/date/tag arrays; PATCH requires fields; empty description/service/date normalized null; arrays trimmed/deduped/bounded. **Pass.**
- **Allergen honesty/safety:** Empty allergens always render Desconocido/Unknown even if reviewed; UI never renders “Sin alérgenos”; allergy questions are already server-enforced escalated via locked safety rules from #171. **Pass.**
- **Validation/API errors:** Client shows API 422 field/general errors and network errors with retry; server authoritative; no fake success. **Pass.**
- **Navigation/mobile:** Catalog link enabled in sidebar/drawer with active/aria labels; mobile bottom nav stays 5 items; `/catalog` allowed for authenticated locked onboarding so step-3 link is not dead-end; unauthenticated still login. **Pass.**
- **Onboarding/vertical honesty:** Step 3 remains optional/skip with pack-aware vocabulary; catalog capability now real; real-time availability remains unavailable and documented; remove only catalog “coming soon” copy. **Pass.**
- **Tests/regressions:** New API integration + catalog E2E; update shell/inbox/onboarding tests that expected disabled “Menú”/coming-soon copy; preserve existing route/tenant/session guards; CI full gate. **Pass; CI authoritative.**
- **Disposition:** Proceed to implementation.

## Implementation log
- Implemented catalog schema/API/page/navigation/onboarding as planned; no fake import/availability/media/versioning features.
