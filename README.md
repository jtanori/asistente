# Asistente Bilingüe

Bilingual (es/en) WhatsApp Business Assistant for small businesses in Puerto
Peñasco, Mexico. Answers customer questions from an approved knowledge base,
captures leads, and hands conversations to a human when it should.

## Architecture

```
packages/core       state machine, lead logic, redaction        (pure, no I/O)
packages/config     tenant config schema + draft/publish rules
packages/whatsapp   Meta signature, webhook parsing, Graph client
packages/ai         classification + grounded reply (OpenAI, offline fallback)
packages/database   Drizzle schema, migrations, seed
apps/api            Fastify: webhook → inbox → processor → reply; dashboard API
apps/dashboard      Next.js 15 companion app (SPA, httpOnly JWT cookie)
PostgreSQL          system of record AND the queue (inbox pattern, see ADR-002)
```

Inbound path (durable): webhook verifies the Meta signature, **persists** the
message (dedup on `provider_id`) and only then returns 200; processing runs
afterwards and is re-run by a 60s sweeper for anything that crashed mid-flight.

## Setup

```bash
pnpm install
cp .env.example .env          # fill in secrets (lengths are enforced at boot)
pnpm db:up                    # docker compose up -d postgres
pnpm db:generate && pnpm db:migrate && pnpm db:seed
pnpm dev:api                  # http://localhost:3001
pnpm dev:dashboard            # http://localhost:3000
```

Seeded login: `owner@demo.local` / `demo1234!` — **the seed forces a password
change on first login** (`must_change_password`), the API answers `403
password_change_required` until it is changed.

## Simulator (local, no Meta account needed)

```bash
pnpm simulate:inbound "Hola, ¿a qué hora es el check-in?"
pnpm simulate:inbound "¿Tienen disponibilidad este fin de semana?" "+526387770001"
pnpm simulate:inbound "¿Hay Wi-Fi?" --id wamid.SIM.DUPTEST   # replay → dedup proof
```

## Tests

```bash
pnpm typecheck                                   # root + every workspace
pnpm test                                        # unit tests (no DB needed)
DATABASE_URL_TEST=postgresql://…/automation_test pnpm --filter @ab/api test
pnpm lint
pnpm audit --prod
```

## AI evaluation (real OpenAI key required)

```bash
pnpm --filter @ab/api exec tsx scripts/ai-eval.ts             # refuses to run offline (exit 1)
pnpm --filter @ab/api exec tsx scripts/ai-eval.ts --dry-run   # wiring check with the offline gateway
pnpm --filter @ab/api exec tsx scripts/ai-eval.ts --tenant casa-pelicano-demo
```
Questions live in `docs/testing/eval-questions.json` (15 pilot questions with
expected flags). Exit code 1 on any mismatch — this is the T-02/T-03 evidence.

## Operations

| Task | Command |
|---|---|
| Backup | `pnpm --filter @ab/api exec tsx scripts/backup.ts` |
| Restore + verify | `pnpm --filter @ab/api exec tsx scripts/restore.ts <dump> <url>` |
| Retention sweep | `pnpm --filter @ab/api exec tsx scripts/retention.ts` |
| Health / readiness | `GET /health` (static) · `GET /ready` (runs `select 1`) |

Details: `docs/operations/backup-restore.md`, `docs/operations/useful-queries.md`,
`docs/security/privacy.md` (ES/EN), `docs/PRODUCTION-READINESS-AUDIT.md`.

## Meta wiring (operator)

1. Create the WhatsApp Business Account + app, subscribe
   `POST /webhooks/whatsapp` to `messages`.
2. Set `META_VERIFY_TOKEN` (generate one) — Meta's "Verify" click must succeed.
3. Put the permanent token in `WHATSAPP_ACCESS_TOKEN` (or `…_FILE=/path`).
4. Send one real message and confirm a `wamid.*` (not `wamid.SIM.*`) row lands.
