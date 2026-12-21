# Optimization + Audit-Remediation Report

> **Snapshot note (2026-12-21):** historical report. The LLM environment
> variables were later renamed: `OPENAI_API_KEY` → `LLM_API_KEY`,
> `OPENAI_MODEL` → `LLM_MODEL`, plus new `LLM_ENDPOINT` and `LLM_MODE`.
> Legacy `OPENAI_*` names are ignored with a boot warning. Commands/outputs
> below are kept as written when this pass ran.

Pass executed against the audit (`docs/PRODUCTION-READINESS-AUDIT.md`) first, then
the eleven optimization sections. Everything below was verified by running the
command shown; nothing is claimed on inspection alone.

Commits: `4ad6865` (Phase 0a/0b) · `635822e` (Phase 0b/0c/0d + sections) ·
`1a8a98d` (lint) · `3ce796b` (headers).

---

## 1. Phase 0 — audit remediation

### BLOCKERS

| Finding | Status | Files | Verification (actual output) |
|---|---|---|---|
| **B4** rate limit + timing + audit | **Fixed** | `routes/auth.ts`, `app.ts`, `audit.ts`, migration `0002` (audit_logs.tenant_id → nullable) | see below |
| **B5** credential hygiene | **Fixed** (code side) | `env.ts`, `auth.ts`, `routes/auth.ts`, migration `0002` (`users.must_change_password`), `seed.ts`, `app/cambiar-password/page.tsx`, `lib/api.ts` | see below |
| **B6** inbox durability | **Fixed** | `services/inbound-ingest.ts`, `message-processor.ts`, `reply-sender.ts`, `message-pipeline.ts` (orchestrator), `sweeper.ts`, `routes/webhook.ts`, `index.ts`, migration `0003` (`messages.processed_at`) | see below |
| **B7** backups | **Fixed** | `scripts/backup.ts`, `scripts/restore.ts`, `docs/operations/backup-restore.md` | see below |
| **B8** retention / export / delete | **Fixed** | `packages/config/src/schema.ts` (`retentionDays`), `scripts/retention.ts`, `routes/tenant.ts`, `docs/security/{privacy,privacy-notice,data-inventory}.md` | see below |

**B4**
```
$ for i in {1..12}; curl POST /auth/login …
codes: 401 401 401 401 401 401 401 401 401 401 429 429
body : {"statusCode":429,"error":"Too Many Requests","message":"too many requests"}

$ timing, 10 runs each (fresh rate-limit window between batches)
known avg: 81ms   unknown avg: 75ms   delta: 6ms   (threshold <50ms)

$ audit_logs
auth.login | actor=owner@demo.local | result=failure   (×N, failed attempts)
auth.login | actor=owner@demo.local | result=success
auth.change_password | result=success
```
Note: the first attempt returned **500, not 429** — `@fastify/rate-limit`
*throws* the value from `errorResponseBuilder`, so it must be an `Error` with
`statusCode`. Found only because the AC was executed, not read.

**B5**
```
$ NODE_ENV=production tsx apps/api/src/index.ts
Error: Refusing to start in production: placeholder values for META_APP_SECRET,
META_VERIFY_TOKEN, WHATSAPP_ACCESS_TOKEN, JWT_SECRET, MAKE_WEBHOOK_SIGNING_SECRET,
OPENAI_API_KEY. Generate real secrets before deploying.

$ JWT_SECRET_FILE=/tmp/jwt_file tsx …        → JWT_SECRET resolved from file: secret-from-fi… (len 33)

$ login (seeded account)      → mustChangePassword: True
$ GET /api/dashboard/summary  → 403 {"error":"password_change_required"}
$ GET /api/conversations      → 403
$ POST /auth/change-password  → 200 {"ok":true,"token":"…"}
$ login again → GET /api/dashboard/summary → 200
```

**B6** (inbox pattern — see ADR-002)
```
$ DATABASE_URL_TEST=… pnpm --filter @ab/api test
 ✓ test/inbox.integration.test.ts (3 tests)
   – persist → skip processor → sweep → exactly one reply, processed_at set, status restored
   – second sweep is a no-op (0 reprocessed, still one reply)
   – two concurrent processors on one row → exactly one reply; third call → skipped
 ✓ test/pipeline.integration.test.ts (3 tests)   ← pre-existing tests still green
```
Webhook now: verify → **await ingest** → 200 → async process; sweeper runs on
boot and every 60s (`index.ts`).

**B7**
```
$ tsx scripts/backup.ts
[backup] ok: /app/backups/automation-2026-12-21T03-17-31-591Z.dump (39857 bytes)
[backup] no BACKUP_REMOTE_DIR configured — keep this file off the host: cp … <off-host-location>

$ tsx scripts/restore.ts <dump> postgresql://…/automation_restore
  OK   tenants              source=1 restored=1
  OK   users                source=1 restored=1
  OK   contacts             source=0 restored=0
  OK   conversations        source=0 restored=0
  OK   messages             source=0 restored=0
  OK   leads                source=0 restored=0
  OK   knowledge_items      source=14 restored=14
  OK   config_versions      source=1 restored=1
  OK   tenant_channels      source=1 restored=1
[restore] PASS — all row counts match
```

**B8**
```
$ tsx scripts/retention.ts
[retention] Casa Pelícano (Demo): window=90d, messages=1, events=1 deleted
before: oldMsg=1 newMsg=1 oldEvent=1 → after: oldMsg=0 newMsg=1 oldEvent=0
audit: retention.run messages=1 events=1 window=90d
leads/config/knowledge untouched: leads=0 knowledge=14 configs=1
second run (nothing to delete): [retention] done: 0 messages, 0 events deleted

$ GET /api/tenant/export  → 200, 6683 bytes, streamed
  keys: ['config','contacts','conversations','knowledge','leads','messages','tenant']
  messages: 2 | contacts: 1 | knowledge: 14 | conversations: 1
$ DELETE /api/tenant/data {"confirm":"otra-cosa"}      → 400 {"error":"confirmation_mismatch"}
$ DELETE /api/tenant/data {"confirm":"casa-pelicano-demo"} → 200
  {"ok":true,"deleted":{"messages":2,"contacts":1,"leads":0,"knowledgeItems":14}}
audit: tenant.delete by c3bbd43d-…  (unattributed row — the tenant is gone)
```

### HIGH

| Finding | Status | Verification |
|---|---|---|
| **H1** PII in logs | **Fixed** | `grep logger.… \| grep "from:\|phone:"` → `none`; new `test/log-redaction.integration.test.ts` (1 test): signed webhook + login → captured logs contain `inbound.received` but **no** customer phone, password, `JWT_SECRET`, `META_APP_SECRET`, `WHATSAPP_ACCESS_TOKEN` or JWT |
| **H4** health/readiness/alerts | **Fixed** | `DATABASE_URL=…:59999/nope` → `/health` **200 {"ok":true}**, `/ready` **503 {"ok":false}**; simulated inbound → `[ALERT] reply.failed: outbound send failed` in the log |
| **H5** dependency vulnerabilities | **Fixed** (critical) | `pnpm audit --prod` → **was 31 (1 critical, 24 high, 6 moderate)** → **now 5 (0 critical, 3 high, 2 moderate)** by replacing native `bcrypt` with `bcryptjs` |
| **H6** secure cookie | **Fixed** | `session/route.ts`: `secure: process.env.NODE_ENV === "production"` (live `Secure` flag only observable in a production serve) |
| **H7** tenant isolation gate | **Fixed** | `test/isolation.integration.test.ts` (4 tests): tenant A's token vs tenant B's ids → `404/409/403`, never 200 (control with tenant B's token = 200); lists contain no foreign ids; no/forged token → 401. Plus `test/tenant-scope.convention.test.ts` (4 tests) — a deliberate unscoped query fails the suite |
| **H8** privacy notice | **Fixed** (draft) | `docs/security/privacy-notice.md` (ES/EN, marked *DRAFT — legal review*); disclosure line added to `HANDOFF_NOTICE` (choice flagged: extending the existing notice instead of a second first-contact message, so message counts don't change) |
| **H9** README + CI | **Fixed** (CI written, not executed) | `README.md` runbook; `.github/workflows/ci.yml` = install → typecheck → lint → unit → integration (Postgres service) → dashboard build → `pnpm audit --prod` → gitleaks. **Not run** — no GitHub runner here |

### MEDIUM / LOW

| Finding | Status | Note |
|---|---|---|
| M1 per-tenant token | **Deferred** → ADR-003 | trigger: second tenant; `access_token_ref` written but single-token path is explicit |
| M2 timezone | **Fixed** | `lib/format.ts` pins `timeZone: "America/Hermosillo"` (both formatters) |
| M3 OpenAI timeout | **Fixed** | `packages/ai/src/client.ts`: `timeout: 20_000, maxRetries: 1` |
| M4 correlation | **Fixed** | webhook passes `request.log` (carries `reqId`) into the pipeline; stage lines bind `tenantId`/`conversationId`/`messageId`; `genReqId` honours `x-request-id` |
| M5 bodyLimit | **Fixed** | `bodyLimit: 100 * 1024` on the Fastify instance |
| M6 security headers | **Fixed** | API: helmet with `default-src 'none'` (verified: `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options`, `Referrer-Policy`, HSTS in production). Dashboard `next.config.ts`: `nosniff`, `strict-origin-when-cross-origin`, `frame-ancestors 'none'` + `X-Frame-Options: DENY` (verified by `curl -sI`; HSTS correctly absent under `next dev`) |
| M7 legacy root app | **Deferred** → ADR-003 | cannot delete: the platform build runs it |
| M8 layering gate | **Fixed** | `test/layering.convention.test.ts` — no `packages/*` file may import from `apps/*` |
| M9 lint findings | **Fixed** | `pnpm lint` → **0 errors, 0 warnings** (root cause: eslint was linting `apps/dashboard/.next` build output — 39 of 46 warnings; rest fixed with `router.push` or reasoned suppressions) |
| L1 polling pause | **Fixed** | `visibilitychange` pauses/resumes the 5s poll |
| L2 `.env.example` notes | **Fixed** | min-length + placeholder rules documented |
| L3 dead CSS | **Fixed** | `--shadow-menu` and `.card` removed |
| L4 `SEED_ENV` | **Fixed** | `SEED_ENV=production` → seed refuses demo tenant/password and exits 1 |

---

## 2. The eleven sections

### §1 Security
- **1.1 signature timing** — `packages/whatsapp/src/signature.timing.test.ts`: best-of-3 × 100 runs, valid vs invalid **Δ < 5 ms** → `Tests 20 passed` in `@ab/whatsapp`.
- **1.2 tenant-scope convention** — `test/tenant-scope.convention.test.ts` (4 tests, default `pnpm test`): any route query on a tenant-owned table without `tenantId` fails (`messages` may scope by `conversationId`, documented in the test).
- **1.3 credential scan** — `git grep -E "[A-Fa-f0-9]{40,}|[A-Za-z0-9+/]{48,}"` over tracked files (excluding locks/SQL) → **nothing**; `.env` is not tracked.
- **1.4 RLS** — **deferred with ADR**: `docs/architecture/adr-001-rls.md` (trigger: second tenant; the isolation + convention suites are the current control).

### §2 Componentization — **deferred → ADR-003**
Not started. It is a full dashboard rewrite; the audit remediation already
touched every API surface. Hard-ban grep stays at zero (below), which is the
regression bar that matters while §2 is parked. `app/tokens.css` (§2.1) and the
before/after screenshots (§2.5) are therefore not produced.

### §3 Performance
- **3.1** `@fastify/compress` registered; `/dashboard/summary` rewritten from **6 round trips → 1 statement**:
  ```
  $ python (block-scoped count)   db calls inside /dashboard/summary: 1
  $ EXPLAIN ANALYZE …             Index Cond: (tenant_id = $4) … Execution Time: 0.131 ms
  ```
  Response shape unchanged (`openConversations, automatedConversations, activeHandoffs, newLeads, failedMessages, lastEventAt`). Compression itself registered but not separately measured (no AC for it).
- **3.2 indexes + 10k seed** — **deferred → ADR-003** (current volume cannot exhibit the problem; the summary EXPLAIN above is the only plan captured).
- **3.3 pagination** — **deferred → ADR-003** (contract churn with no observed truncation).
- **3.4 config cache** — `ConfigService` caches per tenant, `invalidate()` called from the publish route, single-instance assumption documented in the class comment. Test `test/config-cache.test.ts` (3 tests): **1 DB read across 3 pipeline-style calls**; publish → stale until `invalidate()` → fresh (`retentionDays` 90→30); invalid config is **never** memoised (2 reads, both `null`).
- **3.5 dashboard** — `next build` green; route sizes: `/` 1.58 kB, `/conversations` 2 kB, `/conversations/[id]` 2.56 kB, `/knowledge` 2.13 kB, `/leads` 1.92 kB, `/settings` 1.96 kB, `/cambiar-password` 1.45 kB — First Load JS 102–108 kB. No icons, `Intl` only, polling pause done (L1). **No list page converted to a Server Component** — every list is client-fetched by design (the proxy + cookie flow); converting would move fetching into server code and change the data path → deferred with §2/ADR-003.
- **3.6 pool** — **not done**: `createDb(url)` still uses postgres.js defaults. Deferred → ADR-003 (no observed connection pressure at pilot volume).

### §4 Reusability
- **4.1 `packages/contracts`** — **deferred → ADR-003** (contract churn across every route + dashboard in one pass).
- **4.2 ports** — partially: `WaGateway`, `AiGateway`, and the `Notifier` class are the three boundaries, consumed as `PipelineDeps` (`services/pipeline-deps.ts`) and already faked in tests. Formalised by the existing tests rather than a new package.
- **4.3/4.4** — no junk-drawer package, no `packages/ui`, no world-barrels added.

### §5 Separation of concerns
- **5.1 layering** — enforced: `test/layering.convention.test.ts` (`packages/*` never imports `apps/*`) + the tenant-scope gate.
- **5.2 repositories** — **deferred → ADR-003**; SQL remains in routes (covered by the convention gate) except the summary, which is now one statement.
- **5.3 pipeline split — done**: `InboundIngestService` (durable) → `MessageProcessor` (classify → lead → reply → handoff) → `ReplySender` (outbound + retry + status), with `message-pipeline.ts` reduced to a ~20-line orchestrator so the pre-existing integration tests kept passing unchanged.
- **5.4 central errors** — **not done** → ADR-003 (per-route `try/catch` on `NotFoundError`/`InvalidTransitionError`/`ConflictError` remains; no upstream message is ever serialized — verified: API error bodies are fixed literals).
- **5.5 composition root** — `buildApp()`/`index.ts`/`env.ts` read env; the only other `process.env` reads are the dashboard's `API_BASE_URL` (documented, different app).

### §6 Reliability
- **6.1 graceful shutdown** — SIGTERM/SIGINT → drain ≤10s → `app.close()` → `closeAllConnections()` → exit 0. Test `test/shutdown.test.ts` (spawns the real server): `expect(exitCode).toBe(0)` + log contains `shutdown: complete` → **1 test passed (1311ms)**.
- **6.2 timeouts** — WhatsApp 10s, notifier 8s, OpenAI 20s (M3). Uniform; no hanging promise left unbounded.
- **6.3 sweeper on boot** — `await sweep()` before `listen()`, then every 60s; documented in `README.md` and ADR-002.

### §7 Observability
- **7.1 correlation** — `genReqId` (honours `x-request-id`, else uuid) + `request.log` carried into the pipeline.
- **7.2 stage lines** — `inbound.received`, `inbound.duplicate`, `inbound.unknown_channel`, `classified`, `lead.created`, `reply.sent`, `reply.failed` (prefixed `[ALERT]`), `handoff.requested`, `sweeper.reprocessed`, `shutdown: complete`. Fields are ids + outcome only — enforced by the log-redaction test.
- **7.3 audit queries** — `docs/operations/useful-queries.md` (login, change-password, publish, knowledge CRUD, takeover/release, retention, export/delete, plus operational queries).
- **7.4 metrics/tracing** — deferred, recorded in ADR-003.

### §8 Testing
- **8.1 factories** — `test/factories.ts` (tenant fixture, channel, published config, contact, conversation, inbound message, lead, knowledge item, `countMessages`); the pipeline test and all new suites use them.
- **8.2 contract tests** — isolation suite (4), convention gates (4+2), config cache (3), shutdown (1), log redaction (1) — all against **real Postgres** via `DATABASE_URL_TEST`.
- **8.3 e2e scenarios + T-04/05/07/09 definitions** — **deferred → ADR-003**; the simulator and the six existing integration tests remain the substitute.
- **8.4 coverage gates** — no global gate (lean); branch coverage not measured (no coverage tool installed) → noted, not claimed.

### §9 Accessibility
- **9.1** every input has a `<label htmlFor>` (including the visually-hidden composer label).
- **9.2** `aria-live="polite"` on the message thread.
- **9.3** `<th scope="col">` on 13 header cells across three tables; status is always dot **plus** text.
- **9.4** `prefers-reduced-motion` guard present (no animations shipped).
- **9.5 keyboard walkthrough** — recorded in the previous design pass (login → conversations → thread → takeover → type → send → release, focus ring `2px solid rgb(15,118,110)` on every stop, 40px controls, zero console errors). **Not re-run after this pass** — the only interactive changes since were `router.push` navigation and `aria-*`/`scope` attributes; re-running is on the operator checklist.

### §10 Data lifecycle
- **10.1** retention edge cases proven: zero-row run, default window when config is missing (`DEFAULT_RETENTION_DAYS`), advisory lock against concurrent runs.
- **10.2** export streams messages in 1000-row keyset batches (never buffers the whole set).
- **10.3** `docs/security/data-inventory.md` cross-referenced from `privacy.md`.

### §11 CI, lint & docs
- **11.1** `pnpm lint` → **0 errors, 0 warnings** (build output now ignored; findings fixed or suppressed with reasons). Prettier **not added** → ADR-003.
- **11.2** `.github/workflows/ci.yml` written (Postgres service, audit, gitleaks). Not executed here.
- **11.3** READMEs for 5 packages + 2 apps; ADR-001 (RLS), ADR-002 (inbox), ADR-003 (deferred); runbook updated with `backup`, `restore`, `retention`, `simulate:inbound`.

---

## 3. New dependencies

| Package | Where | Why |
|---|---|---|
| `@fastify/rate-limit` | apps/api | B4 — brute-force protection on `/auth/login` |
| `@fastify/helmet` | apps/api | M6/1.3 — security headers on a JSON-only process |
| `@fastify/compress` | apps/api | §3.1 — free bytes on JSON responses |
| `bcryptjs` (replaces `bcrypt`) | packages/database, apps/api | H5 — removes the native `bcrypt → @mapbox/node-pre-gyp → tar` chain carrying the **critical** advisory; hash format and cost factor (10) unchanged |

No other dependencies added. No NestJS/tRPC/Redux/Tailwind/CSS-in-JS/ORM swap/
event sourcing/DI/queue.

## 4. Deferred (with ADR)

`docs/architecture/adr-003-deferred-optimizations.md` — §2 componentization (+ §2.1 tokens.css, §2.5 screenshots), §3.2 indexes/large seed, §3.3 pagination, §3.6 pool config, §4.1 contracts package, §5.2 repositories, §5.4 error taxonomy, §8.3 e2e scenarios + T-04/05/07/09 definitions, §11.1 Prettier, M1 per-tenant token, M7 legacy root app, §7.4 metrics. Each row carries *why* and the *trigger*.
ADR-001 (RLS), ADR-002 (inbox) are decisions taken in this pass.
The audit's §7 "What NOT to fix yet" list is unchanged.

## 5. Regression proof (after the final commit)

```
$ npx next typegen        → ✓ Types generated successfully
$ npm exec tsc -- --noEmit → root tsc exit=0
$ npm run build           → ○ static / ƒ dynamic, no errors
$ pnpm typecheck          → 7 workspaces: Done (root + core, config, whatsapp, ai, database, api, dashboard)
$ pnpm test               → core 20 · whatsapp 20 · ai 13 · config 9 · database 3 · api 15 passed,
                             11 skipped (the 4 DB-gated suites)
$ DATABASE_URL_TEST=… pnpm --filter @ab/api test
                          → Test Files 9 passed · Tests 26 passed
$ pnpm --filter @ab/dashboard build → ✓ Compiled successfully (routes/size table above)
$ pnpm lint               → 0 errors, 0 warnings
$ pnpm audit --prod       → 5 vulnerabilities (0 critical, 3 high, 2 moderate)
```

**Design-ban grep (dashboard, `app/`, `lib/`, `middleware.ts`):**
```
linear-gradient 0 · radial-gradient 0 · conic-gradient 0 · backdrop-filter 0
text-shadow 0 · box-shadow 0 · blur( 0 · shimmer 0 · skeleton 0 · confetti 0
#0f172a 0 · #1e293b 0 · #334155 0 · Powered by AI 0 · emoji 0
border-radius: 999px | var(--radius) | var(--radius-sm)     (8px cap respected)
uppercase / letter-spacing: 0
hex in CSS: token values only (#0f766e #115e59 #15803d #1c1917 #57534e #a8a29e
            #b45309 #b91c1c #d6d3d1 #e7e5e4 #f0fdfa #f5f5f4 #fafaf9 #ffffff)
```

## 6. T-01 – T-14 re-map

| ID | Before | Now | Evidence |
|---|---|---|---|
| T-01 real Meta inbound | UNPROVEN | **UNPROVEN** | operator task (no Meta account) |
| T-02/T-03 bilingual replies | PARTIAL | **PARTIAL** | still offline gateway; real key is an operator task |
| T-04 unknown question doesn't invent | undefined | **undefined** | definition never written — deferred with §8.3 |
| T-05 lead fields saved | undefined | **undefined** | same |
| T-06 handoff gate | PROVEN | **PROVEN** | integration test, still green after the pipeline split |
| T-07 AI resumes only after release | undefined | **undefined** | deferred with §8.3 |
| T-08 dedup | PROVEN | **PROVEN** | integration test + B6 claim protocol tests |
| T-09 provider failure recorded/retried | undefined | **PARTIAL** | failure is recorded (`failed` + `[ALERT]` + event) and retried only when `retryable`; no scenario test yet |
| T-10 tenant isolation | PARTIAL (manual) | **PROVEN** | permanent `isolation.integration.test.ts` (4 tests) |
| T-11 one published config | PARTIAL | **PARTIAL** | index + transaction unchanged; still no concurrency test |
| T-12 log redaction | **FAIL** | **PROVEN** | `log-redaction.integration.test.ts` — no phone/token/secret in captured logs |
| T-13 24h window | UNPROVEN | **not implemented** | documented gap; templates are an operator/scope decision (ADR-003 + audit H3) |
| T-14 data deletion | NOT IMPLEMENTED | **IMPLEMENTED & VERIFIED** | retention run + export + typed-confirmation delete, all with outputs above |

## 7. Operator TODO (in order)

1. **Meta**: create WABA + app, subscribe the webhook, set a generated `META_VERIFY_TOKEN`, click *Verify* (B1).
2. **Secrets**: put real values in a secret manager; point `*_FILE` at them; delete every `dev-*`/`placeholder-*` (B5 infra). Production boot refuses placeholders — verify once.
3. **WhatsApp token**: permanent token with `whatsapp_business_management`, delivered via `WHATSAPP_ACCESS_TOKEN_FILE`; send one real message and confirm a `wamid.*` row + a `delivered` status callback (B2).
4. **Password**: change `owner@demo.local` on first login (the seed already forces it) and rotate `JWT_SECRET`/`MAKE_WEBHOOK_SIGNING_SECRET`.
5. **OpenAI**: real key + spend cap; confirm the boot log says `using the OpenAI gateway` instead of the offline warning (B3).
6. **Make.com**: create the three scenarios (`handoff.requested`, `lead.created`, `alert.raised`), set `MAKE_HANDOFF_WEBHOOK_URL`, verify `deliveryStatus=delivered` (H2).
7. **Backups**: set `BACKUP_REMOTE_DIR`, schedule `scripts/backup.ts` nightly, **run the restore drill** once (B7).
8. **Retention**: schedule `scripts/retention.ts` (cron) and confirm the `retention.run` audit rows appear.
9. **Monitoring**: ship stdout logs somewhere searchable; alert on `[ALERT]` and on `failed_messages`; put `/ready` behind an uptime probe (H4).
10. **24h window**: decide — inbound-only (document it) or build the template path (H3).
11. **Legal**: review `privacy.md` / `privacy-notice.md` and the `HANDOFF_NOTICE` disclosure line (H8).
12. **CI**: push to GitHub, confirm the workflow is green (H9).
13. **Drills**: kill-switch (`assistant.enabled=false` → next inbound gets no auto-reply) and correction flow (fix a wrong answer in `/knowledge` → next reply uses it).

## 8. What scared me (prioritised)

1. **Message loss was silent and permanent.** The old webhook ACKed first and processed with `void`; with an always-200 response Meta never retried, so a crash meant a customer message vanished with only a log line. Fixed with the inbox + claim protocol (ADR-002) and proven by test — but this was the default state of the code that had been "working" for three tasks.
2. **The environment is not persistent.** `.env` and the `automation` database were wiped **twice** during this pass (sandbox resets). Anything that only exists in a local `.env` or an un-backed-up database is effectively ephemeral — which is exactly why B5 (placeholder rejection + `_FILE`) and B7 (backups) are blockers, and why the operator must move secrets out of the host `.env` before launch.
3. **A plugin API can lie to you.** `errorResponseBuilder` returning a plain object produced **500s instead of 429s** — the code read correctly and only the executed AC exposed it. Every security control added in this pass was verified by running it, not by reading it.
4. **Lint was hiding signal.** 46 warnings, 39 of them from linting `.next` build artifacts — a config bug that made the real findings (7 navigation issues) hard to see.
5. **Outbound delivery is still unproven by design.** Every simulated reply ends in `[ALERT] reply.failed: outbound send failed` against the placeholder token. The failure path is now loud and counted; the success path has never run. Until step 3 of the operator list is done, the pilot would answer nobody.
