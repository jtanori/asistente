# Asistente Bilingüe

Bilingual (es/en) WhatsApp Business Assistant for small businesses in Puerto
Peñasco, Mexico. Answers customer questions from an approved knowledge base,
captures leads, and hands conversations to a human when it should.

## Architecture

```
packages/core       state machine, lead logic, redaction        (pure, no I/O)
packages/config     tenant config schema + draft/publish rules
packages/whatsapp   Meta signature, webhook parsing, Graph client
packages/ai         classification + grounded reply (OpenAI-compatible LLM, offline gateway)
packages/database   Drizzle schema, migrations, seed
apps/api            Fastify: webhook → inbox → processor → reply; dashboard API
apps/dashboard      Next.js 15 companion app (SPA, httpOnly JWT cookie)
PostgreSQL          system of record AND the queue (inbox pattern, see ADR-002)
```

Inbound path (durable): webhook verifies the Meta signature, **persists** the
message (dedup on `provider_id`) and only then returns 200; processing runs
afterwards and is re-run by a 60s sweeper for anything that crashed mid-flight.

## Setup (local)

Requirements: Node.js 24 LTS (`engines.node` ≥ 24.0.0), Docker with Compose v2, and pnpm 12.30.1
(`corepack enable` reads `packageManager` from `package.json`).

```bash
pnpm install
cp .env.example .env          # local dev defaults are included; replace for real providers
pnpm db:up                    # PostgreSQL on 127.0.0.1:55432 (isolated local stack)
pnpm db:migrate
pnpm db:seed                  # demo tenant + 14 knowledge items + owner user
pnpm dev                      # @ab/api + @ab/dashboard together (ports from .env)
# in a second terminal, wait until DB + API + dashboard answer:
pnpm local:ready
```

`pnpm dev` loads the repo-root `.env` (shell env wins) and derives Next's `PORT`
from `DASHBOARD_URL`, so changing `API_PORT`, `API_BASE_URL`, and
`DASHBOARD_URL` in `.env` is enough to run the local stack on isolated ports
(for example `3101`/`3100`) without colliding with another project's Next dev
server. `pnpm local:ready` reads the same `.env`.

- `pnpm local:ready` polls PostgreSQL, API (`/health`, `/ready`) and dashboard
  (`/api/health`, `/login`) with a timeout (`LOCAL_READY_TIMEOUT`, default
  120s). The dashboard may take ~30s to say `Ready` on a slow machine, and the
  first `/login` request compiles middleware/routes before answering.
- Builds and the full test suite are meant to run in CI; on a
  resource-constrained machine use `pnpm local:ready` plus scoped typecheck/lint
  or individual tests locally.
- `pnpm db:up` uses `docker-compose.yml` (project `asistente-local`, container
  `ab-postgres`, volume `ab-pgdata`). It binds **only** `127.0.0.1:55432`, never
  the default `5432`, so it cannot collide with another project's Postgres. The
  init script also creates `automation_test` for the integration tests.
- `pnpm db:generate` regenerates SQL migrations after schema changes.
- `pnpm db:seed` refuses to create the demo tenant when `SEED_ENV=production`;
  production tenants are created with `pnpm bootstrap:tenant` (see below).
- The legacy Next app at the repo root (`pnpm dev:legacy`, `src/`) is V1 with a
  different DB/login and collides with the API on port 3001 (M7). **Do not run
  it**; use `pnpm dev` only.

Seeded login: `owner@demo.local` / `demo1234!` — **the seed forces a password
change on first login** (`must_change_password`), the API answers `403
password_change_required` until it is changed.

Local webhook simulator (no Meta account needed):

```bash
pnpm simulate:inbound "Hola, ¿a qué hora es el check-in?"
pnpm simulate:inbound "¿Tienen disponibilidad este fin de semana?" "+526387770001"
pnpm simulate:inbound "¿Hay Wi-Fi?" --id wamid.SIM.DUPTEST   # replay → dedup proof
```

## LLM configuration

`packages/ai` calls an OpenAI-compatible **Chat Completions** endpoint. The
provider/model must support strict `json_schema` structured outputs
(`zodResponseFormat`) and `temperature` `0` (classification) / `0.3` (reply).

| Variable | Default | Notes |
|---|---|---|
| `LLM_MODE` | `auto` | Code fallback when unset. `.env.example` uses `offline` for local dev · `auto`: offline if the key is empty/placeholder-shaped, live otherwise · `live`: requires a real key or boot fails · `offline`: always offline, even with a key |
| `LLM_API_KEY` | empty | Placeholder-shaped (case-insensitive prefix): `dev-`, `placeholder-`, `replace-me`, `changeme`, `choose-a-random`, `sk-dev-` |
| `LLM_ENDPOINT` | `https://api.openai.com/v1` | Base URL; the SDK appends `/chat/completions` |
| `LLM_MODEL` | `gpt-4o-mini` | Model name |
| `LLM_CAPACITY_MAX_CONCURRENT` | `8` | Per-process LLM concurrency budget shared by live replies and preview |
| `LLM_CAPACITY_RESERVED_LIVE_SLOTS` | `2` | Concurrency slots preview is never allowed to occupy; must be less than `LLM_CAPACITY_MAX_CONCURRENT` |
| `PREVIEW_LLM_MAX_CONCURRENT` | `2` | Maximum concurrent dashboard preview LLM calls |
| `PREVIEW_LLM_MAX_PER_MINUTE` | `60` | Global preview LLM calls per minute (in addition to the per-user 20/min request limit) |

- Legacy `OPENAI_API_KEY` / `OPENAI_MODEL` are **warn-and-ignore**: a warning is
  logged at boot and their values are never read. The warning also fires when
  they come from the shell environment, since the process environment wins over
  `.env`.
- Local `.env.example` uses `LLM_MODE=offline` with an empty `LLM_API_KEY`:
  the API boots with the deterministic offline gateway (no external calls) and
  logs that mode explicitly. `auto` remains available but is not the local
  default.
- Production uses `LLM_MODE=live` with a real key; any non-placeholder key is
  accepted so local OpenAI-compatible endpoints (Ollama/LM Studio/vLLM) work
  too (for example `LLM_ENDPOINT=http://localhost:11434/v1`,
  `LLM_API_KEY=ollama-local`). CI uses `LLM_MODE=offline`.
- There is **no runtime fallback** from a live provider to the offline gateway:
  if the configured LLM fails, classification marks the message `failed` and
  raises an alert, or reply generation logs `[ALERT] reply.failed` and sends the
  polite fallback text.
- Dashboard preview and live replies share the LLM capacity guard. Preview is
  rejected with `429 preview_capacity_exceeded` when its concurrency or
  per-minute budget is exhausted, while live replies are accounted for but never
  rejected by the guard. The limits are **per API process** (same limitation as
  the existing in-memory preview rate limiter); scaling to multiple API
  instances would require a shared store or per-instance limits.

## Tests

```bash
pnpm verify                                      # THE gate: every check below, in CI order
pnpm typecheck
pnpm test                                        # unit tests (no DB needed)
pnpm --filter @ab/dashboard test:e2e             # Playwright E2E (needs dashboard build + chromium)
pnpm screenshots                                 # optional full-page screenshots -> artifacts/screenshots/ (gitignored)
pnpm test:integration                            # API integration suite vs 55432/automation_test
pnpm lint
pnpm ci:local                                    # alias of pnpm verify
pnpm audit:gate
pnpm secrets
```

`pnpm verify` is defined once in `scripts/verify.sh`, and CI runs the same
steps (`scripts/check-workflow.sh` fails if the two lists drift). Without a
reachable Postgres it stops with instructions; `SKIP_DB_TESTS=1 pnpm verify`
runs everything else and reports the integration tests as **skipped**, never
as passed. How to open a PR (scope contract, adversarial review):
`AGENTS.md` + `.github/PULL_REQUEST_TEMPLATE.md`.

## AI evaluation

```bash
pnpm eval:ai --dry-run                           # offline gateway: validates wiring only
pnpm eval:ai --tenant casa-pelicano-demo         # real provider; exits 1 while effective mode is offline
```

Questions live in `docs/testing/eval-questions.json` (15 pilot questions with
expected flags). A real run requires `LLM_MODE=live` (or `auto`) with a
non-placeholder `LLM_API_KEY`; the harness exits 1 on any mismatch or error.
This is the T-02/T-03 evidence; run it against the chosen provider before the
pilot.

## Operations

| Task | Command |
|---|---|
| Backup | `pnpm backup:create` |
| Restore + verify | `pnpm backup:restore <dump> <target-url>` |
| Retention sweep | `pnpm retention:run` |
| Bootstrap production tenant | `pnpm bootstrap:tenant --name … --phone-number-id … --email … [--knowledge faq.json]` |
| Health / readiness | `GET /health` (static) · `GET /ready` (runs `select 1`) |

## Deployment

- `docs/deployment/local-setup.md` — isolated local stack, day-to-day commands, troubleshooting.
- `docs/deployment/production-deployment.md` — Railway Hobby (primary): Postgres, API and dashboard; custom domains and GitHub Actions auto-deploy.
- `docs/deployment/operations-runbook.md` — deploy, rollback, backups, secret rotation, incidents.
- `docs/operations/backup-restore.md` — backup/restore drill details.
- `docs/security/privacy.md` (ES/EN), `docs/PRODUCTION-READINESS-AUDIT.md`.

## Meta wiring (operator)

1. Create the WhatsApp Business Account + app, subscribe
   `POST /webhooks/whatsapp` to `messages` (public URL
   `https://<your-host>/webhooks/whatsapp`).
2. Set `META_VERIFY_TOKEN` (generate one) — Meta's "Verify" click must succeed.
3. Put the permanent token in `WHATSAPP_ACCESS_TOKEN` (or `…_FILE=/path`).
4. Send one real message and confirm a `wamid.*` (not `wamid.SIM.*`) row lands.
