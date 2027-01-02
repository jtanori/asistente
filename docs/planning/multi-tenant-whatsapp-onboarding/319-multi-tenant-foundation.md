# #319 — Multi-tenant foundation: schema, WABA token resolver and email port

**Date:** 2027-01-02
**Status:** Plan approved (see `adversarial-review.md`)
**Issue:** #319
**Milestone:** #9 — Multi-tenant & WhatsApp onboarding
**Base:** `main` at `2338831` (synced)

---

## 1. Current state

- `tenants` has no status; `tenant_channels` has `access_token_ref` but no WABA
  FK and no provisioning columns; `platform_role` is `admin`/`legal`; users have
  no email-verification or `security_stamp` fields; there is no `wabas` or
  `user_invites` table.
- `apps/api/src/app.ts` builds one `WhatsAppClient` from `WHATSAPP_ACCESS_TOKEN`;
  `access_token_ref` is never read.
- `packages/email` does not exist.
- The tenant-scope convention test scans only `apps/api/src/routes/`.

## 2. Decision

Land the schema and seams without changing auth/RLS behaviour:

- Add `wabas` as a first-class table so a future per-tenant WABA is additive.
- Make `tenant_channels.waba_id` a **nullable** FK. A `wabas` row is upserted
  from `META_WABA_ID` / `META_SYSTEM_USER_TOKEN` by `ensureSharedWaba()` at API
  boot, seed, and bootstrap; existing channels are backfilled there. A SQL
  migration cannot read env, so the migration does not guess a WABA id.
- Resolve access tokens per WABA, then per channel, then env fallback.
- Introduce the email port now so sign-up and invites share one sender.

## 3. Changes

### `packages/database/src/schema.ts`

- Enums: `tenant_status`, `channel_provisioning_status`; add `product_owner` to
  `platform_role`.
- `wabas`: `id`, `meta_waba_id` unique, `access_token_ref`, `verified_name`,
  `status`, `subscribed_at`, `created_at`.
- `tenants`: `status`, `status_updated_at`, `signup_source`, `email_verified_at`.
- `tenant_channels`: `provisioning_status`, `provisioning_last_error`,
  `provisioning_updated_at`, `e164_phone`, `country_code`, `national_number`,
  `provider_number_sid`, `waba_id` FK (nullable), `verified_name`,
  `two_step_pin_encrypted`, `verification_code_encrypted`, `code_requested_at`,
  `code_attempts`.
- `users`: `email_verified_at`, `email_verification_code_hash`,
  `email_verification_expires_at`, `email_verification_sent_at`,
  `email_verification_attempts`, `security_stamp`.
- `user_invites`: `tenant_id` FK cascade, `email`, `role`, `token_hash` unique,
  `expires_at`, `created_by`, `accepted_at`, `created_at`.
- Indexes: `(provisioning_status)`, `(e164_phone)`, partial unique
  `users_one_active_product_owner`.

### Migration

- `packages/database/migrations/0011_*.sql` generated with `pnpm db:generate`;
  additive and backfill-safe.

### `packages/email` (new)

- `EmailSender` interface, `ResendEmailSender` (fetch), `FakeEmailSender`;
  vitest coverage.

### API

- `apps/api/src/env.ts`: `META_WABA_ID`, `META_SYSTEM_USER_TOKEN`,
  `TENANT_ENCRYPTION_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`.
- `apps/api/src/services/access-token-resolver.ts`: `env:NAME` / `file:PATH`
  refs, per-WABA then per-channel, cache, no plaintext logging.
- `apps/api/src/services/tenant-wa-gateway.ts`: wraps `WaGateway`, resolves the
  token by `phoneNumberId`; `app.ts` uses it for replies, owner alerts, and
  templates.
- `apps/api/src/services/dashboard-health-service.ts`: active only when
  `provisioning_status IN ('active','manual') AND is_active`.
- `apps/api/src/services/ensure-shared-waba.ts`: idempotent upsert + backfill.
- `apps/api/test/tenant-scope.convention.test.ts`: scan `src/services/` too.
- `apps/api/test/access-token-resolver.test.ts`, `packages/email` tests.
- `docs/architecture/adr-006-rls.md`, `docs/architecture/adr-007-privileged-roles.md`
  (drafts; finalized in #320/#322).

### Docs / env

- `.env.example`, `.env.production.example`,
  `docs/deployment/production-deployment.md`, `README.md`,
  `docs/security/data-inventory.md`.

## 4. Verification

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:integration` (Docker
  DB), `pnpm verify` in CI.
- Red evidence: the service convention test fails when a service query omits
  `tenantId`.
- `ensureSharedWaba()` idempotency test; token resolver fallback test; email
  fake test.

## 5. Acceptance criteria → evidence

| Criterion | Evidence |
|---|---|
| Migration `0011` with all tables/columns/indexes and backfill | migration file + integration test |
| `AccessTokenResolver` per WABA then channel, env fallback | unit tests |
| `packages/email` port + Resend adapter + fake | package tests |
| Health reads provisioning status | health service test |
| Service convention test | red→green evidence |
| Docs/env/data inventory | diff review |

## 6. Risks

- Migration must not break existing demo/production channels: additive
  columns, nullable FK, backfill at boot.
- `ensureSharedWaba` must be idempotent and never log the token.
- No auth/RLS behaviour change in this issue.
