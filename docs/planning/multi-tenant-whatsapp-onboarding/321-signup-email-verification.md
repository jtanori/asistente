# #321 — Public sign-up, email verification and progress

**Date:** 2027-01-02
**Status:** Plan approved (see `adversarial-review.md`)
**Issue:** #321
**Milestone:** #9 — Multi-tenant & WhatsApp onboarding
**Base:** `main` at `2338831` (synced)

---

## 1. Current state

- No public sign-up: tenants are created only by the demo seed or the
  `bootstrap-tenant` CLI.
- `AuthBlock` has unused `register`/`verification` modes; there is no
  `/register` route and no email provider.
- Onboarding progress is derived in `apps/dashboard/lib/onboarding-progress.ts`.

## 2. Decision

- Public sign-up creates a `pending` tenant, an unverified owner, and a draft
  config. Resend email verification is required before login.
- Sign-up progress is **derived**, not stored: `account` → `email_verified` →
  `business` → `whatsapp` → `published` → `complete`.
- Rate limit per IP and per email, honeypot (`website`, as in
  `POST /api/public/inquiry`), password policy, unique email/slug handling,
  PII-free audit.

## 3. Changes

### API

- `apps/api/src/routes/signup.ts`: `POST /api/public/signup`,
  `POST /api/public/verify-email`, `POST /api/public/resend-verification`, and
  optional `GET /api/public/tenants/slug-available`.
- Login rejects an unverified owner with `403 email_verification_required`.
- `apps/api/src/routes/api.ts`: `/api/onboarding/status` returns `signupStep`
  and WhatsApp status.
- Product-owner support actions (resend/verify) land with #322.

### Dashboard

- `apps/dashboard/app/api/public/signup/route.ts` proxy (signup/verify/resend).
- `apps/dashboard/app/(acme)/register/page.tsx` and
  `apps/dashboard/app/(acme)/register/verify/page.tsx`.
- `apps/dashboard/middleware.ts`: add `/register` and `/register/verify` to
  `PUBLIC_PATHS`.
- `apps/dashboard/lib/signup-progress.ts`; i18n ES/EN;
  `scripts/check-dashboard-routes.sh` entries.

### Email

- Reuses `packages/email` from #319; verification template and fake sender in
  tests.

## 4. Verification

- `pnpm typecheck`, `pnpm lint`, unit + integration, `pnpm verify` in CI.
- Flow test: signup → verification required → verify → login → onboarding gate.
- Rate-limit, duplicate email/slug, honeypot, and cross-tenant isolation tests.
- Red evidence for the rate limit and verification gate.

## 5. Acceptance criteria → evidence

| Criterion | Evidence |
|---|---|
| `POST /api/public/signup` | integration test |
| Verification before login | auth test (`403 email_verification_required`) |
| Derived `signupStep` | onboarding status test |
| `/register` pages + middleware | `check-dashboard-routes.sh` |
| Draft config + pending tenant | integration test |
| Abuse controls | rate-limit/honeypot tests |

## 6. Risks

- Abuse: rate limit, honeypot, password policy; product-owner review actions in
  #322.
- Email deliverability: Resend domain authentication; the fake sender is
  dev/test-only and must never be production.
- No bypass of verification except the audited product-owner support action.
