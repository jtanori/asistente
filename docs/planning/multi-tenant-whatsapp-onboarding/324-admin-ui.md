# #324 — Product owner admin UI

**Date:** 2027-01-02
**Status:** Plan approved (see `adversarial-review.md`)
**Issue:** #324
**Milestone:** #9 — Multi-tenant & WhatsApp onboarding
**Base:** `main` at `2338831` (synced)

---

## 1. Current state

- The product-owner API (#322) has no UI; privileged users must call the API
  directly.
- The dashboard has no platform-admin area; the shell is tenant-scoped.

## 2. Decision

- Add an `/admin` route group gated **server-side** by platform role.
- Tenant list with status/filter/pagination; tenant detail with channel
  provisioning status, owner email, aggregate counts, and safe last error.
- Actions: suspend/activate, invite, assign tenant role, resend/verify email,
  retry provisioning — all wired to the #322 API with confirm dialogs and audit.
- No customer message/contact/lead content in admin views.

## 3. Changes

### Routes

- `apps/dashboard/app/(acme)/admin/layout.tsx`: server component that fetches the
  session and redirects non-platform users.
- `apps/dashboard/app/(acme)/admin/page.tsx`: tenant list.
- `apps/dashboard/app/(acme)/admin/tenants/[id]/page.tsx`: tenant detail.

### Components / lib

- Tenant table, status badge, provisioning badge, invite dialog, role select,
  suspend/activate confirm, retry-provisioning action.
- `apps/dashboard/lib/admin-api.ts` (uses the existing `/api/backend/*` proxy).
- i18n ES/EN keys; reuse ACME design-system components.

### Tests

- `apps/dashboard/e2e` admin smoke: platform user sees the list; tenant user is
  redirected; actions call the API.
- `scripts/check-dashboard-routes.sh` entries for `/admin`.

## 4. Verification

- `pnpm --filter @ab/dashboard build`, `pnpm --filter @ab/dashboard test:e2e`,
  `pnpm i18n:check`, `pnpm verify` in CI.
- Accessibility: focus order, labels, roles, keyboard action support.

## 5. Acceptance criteria → evidence

| Criterion | Evidence |
|---|---|
| `/admin` role gate | E2E redirect test |
| Tenant list/detail | E2E smoke |
| Actions wired to API | E2E + integration |
| i18n parity | `pnpm i18n:check` |
| Accessibility | keyboard/ARIA walk |

## 6. Risks

- A client-side-only role gate would be bypassable: enforce in the server
  component and in the API (#322).
- Admin views must not expose customer PII; aggregate counts and owner contact
  only.
