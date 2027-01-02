# #320 — Enforce row-level security for tenant data

**Date:** 2027-01-02
**Status:** Plan approved (see `adversarial-review.md`)
**Issue:** #320
**Milestone:** #9 — Multi-tenant & WhatsApp onboarding
**Base:** `main` at `2338831` (synced)

---

## 1. Current state

- ADR-001 deferred RLS until a second tenant existed; tables carry `tenant_id`
  but have no policies.
- The integration suite runs as `postgres` (superuser), which bypasses RLS, so
  enabling policies without a non-superuser suite would prove nothing.
- The route convention test scans only `apps/api/src/routes/`.

## 2. Decision

- Enable and **force** RLS on every tenant-owned table. Policy shape:
  `USING (tenant_id = current_setting('app.tenant_id', true)::uuid
          OR current_setting('app.platform_admin', true) = 'true')`.
- Add `withTenant(tenantId, fn)` / `withPlatformAdmin(fn)` helpers that open a
  transaction and `set_config(..., true)`.
- Wrap every tenant-scoped route and service path; record the inventory in the
  PR.
- Migrations, seed, backup/restore, and bootstrap run under a role that can
  manage schema; the application role never has `bypassrls`.
- Fail closed: a query without tenant context returns zero rows.

## 3. Changes

### Migration `0012`

- `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` and
  `CREATE POLICY` for `tenants`, `tenant_channels`, `config_versions`,
  `tenant_modules`, `knowledge_items`, `catalog_items`, `contacts`,
  `conversations`, `messages`, `leads`, `handoffs`, `events`,
  `knowledge_gap_dispositions`, `users`, `audit_logs`.
- Global tables (`modules`, `legal_content`, `marketing_inquiries`) get
  platform-only or public policies matching today's behaviour.

### Helper

- `apps/api/src/db/tenant-context.ts`: `withTenant`, `withPlatformAdmin`.

### Refactor inventory

- `apps/api/src/routes/*.ts`, `apps/api/src/services/*.ts`, sweeper, retention,
  backup/restore scripts, bootstrap/seed. Each tenant-scoped path is wrapped;
  the inventory is recorded in the PR body.

### Tests

- `scripts/postgres-init.sql`: create a non-superuser `app_user` and grant.
- `apps/api/test/rls.integration.test.ts`: connect as `app_user`; prove a
  missing tenant context returns zero rows and cross-tenant access fails.
- Extend `tenant-scope.convention.test.ts` to `src/services/`.
- Existing isolation and E2E suites run green under the new context model.

## 4. Verification

- `pnpm verify` in CI; RLS suite as `app_user`; isolation suite; E2E.
- Red evidence: a query without `withTenant` returns zero rows as `app_user`.

## 5. Acceptance criteria → evidence

| Criterion | Evidence |
|---|---|
| Helpers + full path inventory | PR inventory + tests |
| RLS enabled + forced | migration + RLS suite |
| Non-superuser suite | `rls.integration.test.ts` |
| Migration/seed role separation | `scripts/postgres-init.sql` + docs |
| ADR-001 superseded / ADR-006 | `docs/architecture/adr-006-rls.md` |
| Existing suites green | CI |

## 6. Risks

- A missed `withTenant` breaks a path at runtime: convention test + inventory +
  full integration/E2E coverage.
- Policy evaluation uses `current_setting`; indexes on `tenant_id` keep queries
  performant.
- Backup/restore must run as a role that can read all tenants; documented in the
  runbook.
