# @ab/database

Drizzle ORM schema (14 tables), migrations and the demo seed.

Public API:
- `createDb(url)` / `closeAllConnections()` — postgres.js pool handle.
- `runMigrations(url, folder?)` — applies `migrations/` (never edit an applied file).
- Table exports: `tenants, tenant_channels, config_versions, modules,
  tenant_modules, knowledge_items, contacts, conversations, messages, leads,
  handoffs, events, users, audit_logs` + the pgEnum exports.

Scripts: `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:seed`
(idempotent; `SEED_ENV=production` refuses the demo tenant and demo password).
