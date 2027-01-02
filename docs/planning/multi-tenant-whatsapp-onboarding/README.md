# Multi-tenant & WhatsApp onboarding — plans by issue

Planning for milestone **#9 “Multi-tenant & WhatsApp onboarding”**.

| Document | Issue | Status |
|---|---|---|
| [00-plan.md](00-plan.md) | Umbrella plan (all issues) | Approved |
| [319-multi-tenant-foundation.md](319-multi-tenant-foundation.md) | #319 Multi-tenant foundation | Plan approved |
| [320-rls-hardening.md](320-rls-hardening.md) | #320 Enforce row-level security | Plan approved |
| [321-signup-email-verification.md](321-signup-email-verification.md) | #321 Public sign-up, email verification and progress | Plan approved |
| [322-product-owner-admin-api.md](322-product-owner-admin-api.md) | #322 Product owner role, platform admin API and invites | Plan approved |
| [323-whatsapp-onboarding.md](323-whatsapp-onboarding.md) | #323 WhatsApp onboarding step and Settings status | Plan approved |
| [324-admin-ui.md](324-admin-ui.md) | #324 Product owner admin UI | Plan approved |
| [adversarial-review.md](adversarial-review.md) | Adversarial review of all plans | Approved |

Parked in milestone **#3 “Parqueado — revisar con datos reales”**: #325 Twilio
telephony provider and #326 multi-WABA / Embedded Signup.

## Sequence

1. #319 — foundation (schema, WABA token resolver, email port)
2. #320 — RLS hardening
3. #321 — public sign-up + email verification
4. #323 — WhatsApp onboarding step + Settings status
5. #322 — product owner auth/admin/invites
6. #324 — product owner admin UI

Issues #322 and #323 are independent after #321 and can run in parallel with two
workstreams; with one maintainer, #323 first delivers the core product asks.

## Status

- Base: `main` at `2338831` (synced).
- No implementation PRs open yet.
