# #323 — WhatsApp onboarding step and Settings connection status

**Date:** 2027-01-02
**Status:** Plan approved (see `adversarial-review.md`)
**Issue:** #323
**Milestone:** #9 — Multi-tenant & WhatsApp onboarding
**Base:** `main` at `2338831` (synced)

---

## 1. Current state

- WhatsApp connection is concierge-managed and never simulated
  (`settings.whatsapp.guidance.notConfigured`).
- Onboarding has 7 steps and hard-codes `total: 7`.
- `WhatsAppClient` only sends messages; there are no provisioning methods and no
  encryption helper.

## 2. Decision

- Owner connects their own WhatsApp Business number; manual OTP entry now, Twilio
  later (#325).
- Resumable state machine:
  `not_started → pending → meta_added → code_requested → verified → active | failed`.
- WABA-scoped Graph calls (channel's `wabas` row), idempotent transitions, row
  locks, encrypted PIN/OTP, Meta `133016` halts, `/register` retried at most
  once.
- Onboarding step 8 `whatsapp` + Settings → WhatsApp status; completion stays
  non-blocking (published config remains the gate).

## 3. Changes

### Graph client

- `packages/whatsapp/src/provisioning.ts`: `addPhoneNumber`, `requestCode`,
  `verifyCode`, `register`, `ensureSubscribedApps`, `setTwoStepVerification`,
  `listNumbers`.
- Base URL `https://graph.facebook.com/{version}`; token from the WABA resolver.
- `WhatsAppApiError` already carries `status`/`code`; `133016` is non-retryable.

### Service

- `packages/core/src/crypto.ts`: AES-256-GCM `encrypt`/`decrypt`.
- `apps/api/src/services/channel-provisioning.ts`: state machine, `SELECT ... FOR
  UPDATE`, list-and-match before add, code expiry (10 min) and attempt limit
  (5/10 min), audit on every transition, `last_error` sanitized.
- Two-step PIN: set via Graph when absent, otherwise collect the owner's PIN;
  store encrypted; never log.

### Routes

- `GET /api/tenant/channel`
- `POST /api/tenant/channel/start` (`e164Phone`, `verifiedName`, `twoStepPin?`)
- `POST /api/tenant/channel/code`, `resend-code`, `retry`, `cancel`
- Health and `/api/onboarding/status` expose provisioning status.

### Dashboard

- `apps/dashboard/lib/onboarding-progress.ts`: add step 8, update `total: 8`,
  `onboardingStepIdFromNumber`, `onboardingStepNumber`, derived status mapping.
- Wizard step UI: start / enter code / retry, real status, no fake "Connected".
- `settings-screen.tsx` WhatsApp section: real status + actions; concierge copy
  only when provisioning is unconfigured.
- i18n ES/EN; `onboarding-progress.test.ts`, wizard tests.

## 4. Verification

- Unit + integration tests with a fake Graph client; red evidence for the
  retry cap, `133016` halt, and code rate limit.
- `pnpm verify` in CI; dashboard build; E2E for the onboarding step.

## 5. Acceptance criteria → evidence

| Criterion | Evidence |
|---|---|
| Graph provisioning methods | fake-client tests |
| Resumable state machine | transition tests |
| Manual OTP limits | rate-limit test |
| Encrypted PIN/OTP | crypto tests + log redaction test |
| Onboarding step 8 + Settings | i18n parity + tests |
| Health/admin visibility | health test |
| Non-blocking completion | onboarding complete test |

## 6. Risks

- Two-step PIN already enabled: collect the owner's PIN and handle the Graph
  error.
- Manual OTP is worse UX than SMS capture; accepted for this release (#325).
- Shared WABA couples reputation; schema seam ready for #326.
- Meta rate limits: no blind `/register` retries.
