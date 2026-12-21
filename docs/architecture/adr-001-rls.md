# ADR-001: Row-Level Security deferred

- **Status:** accepted (deferred)
- **Date:** 2026-12-21
- **Trigger for revisiting:** a second tenant, or any code path that reads
  tenant data without going through the application layer.

## Context

The audit asked whether Postgres RLS should be added via `SET LOCAL app.tenant_id`
inside a `withTenant()` transaction helper. Every tenant-owned table already
carries `tenant_id`, and the routes resolve it exclusively from the verified JWT
(`req.auth.tenantId`) — never from the client.

## Decision

Do **not** implement RLS now.

## Why

1. It would have to wrap **every** query in the repository/service layer — a
   rewrite of the data access surface of the whole API for a single tenant.
2. The real risk it addresses (a query missing its tenant filter) is already
   covered by a permanent gate: `apps/api/test/tenant-scope.convention.test.ts`
   fails the build when a route query on a tenant-owned table has no `tenantId`
   condition, and `apps/api/test/isolation.integration.test.ts` proves every
   id-scoped route answers 404 across tenants against a real database.
3. The pipeline and scripts run as one database role; RLS would need a per-tenant
   role or `SET LOCAL` discipline in *every* transaction, including the sweeper
   and retention job — more moving parts than the problem currently justifies.

## Consequences

- A bug that drops a `tenantId` filter in a *new* code path is caught by the
  convention test only if the query lives in `src/routes/`; service-layer queries
  rely on review.
- When the second tenant arrives, revisit: the natural implementation is
  `withTenant(tenantId, fn)` issuing `set_config('app.tenant_id', …, true)` at the
  start of each transaction plus `CREATE POLICY` on the tenant-owned tables, with
  the integration suite run through it as the acceptance gate.
