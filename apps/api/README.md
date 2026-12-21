# @ab/api

Fastify backend: webhook ingestion, message pipeline, dashboard API, JWT auth.

Routes: `GET /health` (static) · `GET /ready` (select 1) ·
`GET|POST /webhooks/whatsapp` (HMAC + inbox) · `POST /auth/login`,
`POST /auth/change-password` · `/api/*` (dashboard: summary, conversations,
leads, knowledge, settings, tenant export/delete) — all tenant-scoped.

Layout: `routes/` (HTTP) → `services/` (use cases) → `packages/` (domain/SQL).
`src/index.ts` is the composition root: env, sweeper (boot + 60s), graceful
shutdown (SIGTERM/SIGINT → drain ≤10s → close Fastify → end pool).

Scripts: `pnpm dev:api`, `pnpm simulate:inbound`, `scripts/{backup,restore,retention}.ts`.
Tests: `test/*.test.ts`; integration suites need `DATABASE_URL_TEST`.
