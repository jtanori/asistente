# #322 — Product owner role, platform admin API and invites

**Date:** 2027-01-02
**Status:** Plan approved (see `adversarial-review.md`)
**Issue:** #322
**Milestone:** #9 — Multi-tenant & WhatsApp onboarding
**Base:** `main` at `2338831` (synced)

---

## 1. Current state

- `platform_role` is `admin`/`legal`; `requirePlatformUser` requires
  `users.tenantId == auth.tenantId`, so a platform user cannot reach other
  tenants.
- The JWT carries no `platformRole` or `security_stamp`; password/role/suspension
  changes do not invalidate existing 12h tokens.
- There is no admin API, no invite flow, and no tenant status management.

## 2. Decision

- Add `product_owner`: exactly one active (partial unique index), managing
  tenants, invites, tenant roles, suspension, and provisioning retries.
- `admin` is the out-of-band break-glass role (multiple allowed, never
  self-assigned); `legal` stays legal-only.
- JWT carries `platformRole` + `security_stamp`; `authenticate` validates the
  stamp and tenant status on every request.
- Platform endpoints authorize by user id + claim, not by `auth.tenantId`.
- Sensitive actions require recent re-auth (≤15 min since login) and are
  audit-logged. The current JWT has `iat`/`exp` but no `auth_time`; #322 adds an
  explicit `auth_time` claim (login time) and treats `iat` as the fallback.
- Invites: random single-use token, hashed at rest, 72h expiry, role from the
  invite.

## 3. Changes

### Auth

- `apps/api/src/auth.ts`: sign/verify `platformRole` + `security_stamp`;
  `authenticate` loads the user, checks `isActive`, `security_stamp`, and tenant
  status; rejects suspended tenants.
- Regenerate `security_stamp` on password change, role change, suspension, and
  deactivation.

### Platform API

- `apps/api/src/routes/admin.ts` with `requirePlatformRole`:
  - `GET /api/admin/tenants`, `GET /api/admin/tenants/:id`
  - `POST /api/admin/tenants` (concierge creation)
  - `PATCH /api/admin/tenants/:id/status`
  - `POST /api/admin/tenants/:id/invites`
  - `PATCH /api/admin/tenants/:id/users/:userId/role`
  - `POST /api/admin/tenants/:id/users/:userId/verify-email`
  - `POST /api/admin/tenants/:id/provisioning/retry`
- `apps/api/src/services/invite-service.ts`.
- Platform endpoints expose owner contact + aggregate counts only; they cannot
  read customer messages/contacts/leads.

### Tests

- Auth integration: stamp invalidation, suspended login, platform role checks.
- Admin integration: 403 for tenant users, 404 across tenants, role escalation
  rejected, single-owner invariant.
- RLS: platform endpoints run under `withPlatformAdmin`.

## 4. Verification

- `pnpm verify` in CI; auth/admin integration suites; red evidence for the
  single-owner invariant and role-escalation rejection.

## 5. Acceptance criteria → evidence

| Criterion | Evidence |
|---|---|
| JWT `platformRole` + `security_stamp` | auth tests |
| `requirePlatformRole` matrix | admin integration tests |
| Admin endpoints | integration tests |
| Recent re-auth + audit | audit rows + tests |
| No customer content via platform API | negative tests |
| Invite flow | invite tests |
| Single active product owner | partial unique index + test |

## 6. Risks

- Single product owner is a single point of failure: `admin` break-glass and a
  documented recovery path.
- A privileged JWT alone must not authorize: the DB check is mandatory.
- Platform endpoints must never leak customer PII; tests enforce the boundary.
