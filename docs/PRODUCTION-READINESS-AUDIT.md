# Production Readiness Audit — Asistente Bilingüe

> **Snapshot note (2026-12-21):** historical report. The LLM environment
> variables were later renamed: `OPENAI_API_KEY` → `LLM_API_KEY`,
> `OPENAI_MODEL` → `LLM_MODEL`, plus new `LLM_ENDPOINT` and `LLM_MODE`.
> Legacy `OPENAI_*` names are ignored with a boot warning. Commands/outputs
> below are kept as written when this audit ran.

Audit date: current session. Scope: whole monorepo. Evidence commands and their raw
outputs are pasted inline. Nothing in this report is inferred from "the code looks
right"; every claim below is backed by a command output, a file:line, or an explicit
`UNVERIFIED` label.

**Scope note:** two directives arrived together. This report is the **Production
Readiness Audit**. The *Optimization Pass* (11 sections of refactor with per-section
green gates and commits) was **not started** — beginning a multi-section refactor in
the same pass as an audit would leave the repo mid-change and make the audit describe
code that no longer exists. Recommended order: run this audit's blockers first, then
execute the Optimization Pass (its §6 inbox pattern is blocker B6 below).

---

## 1. Verdict

**NOT READY.** The single most important reason: **the product has never once talked
to its own providers** — no real message has entered from Meta, no real message has
ever left (the live Graph API answers `401 code 190 "Invalid OAuth access token"`),
and the "bilingual AI" has never called OpenAI (a deterministic keyword matcher runs
instead, silently). A paying customer would be buying a service whose core loop is
unverified, and on top of that the webhook ACKs Meta *before* persisting anything, so
a crash silently loses customer messages — the one thing this business cannot
tolerate. Everything below is either a step toward fixing that or a consequence of it.

Test reality (baseline for the whole report):

```
$ pnpm test
packages/core       Test Files 3 passed  | Tests 20 passed
packages/whatsapp   Test Files 3 passed  | Tests 18 passed
packages/config     Test Files 1 passed  | Tests  9 passed
packages/ai         Test Files 2 passed  | Tests 13 passed
packages/database   Test Files 1 passed  | Tests  3 passed
apps/api            Test Files 1 passed | 1 skipped (2)  | Tests 5 passed | 3 skipped (8)

$ DATABASE_URL_TEST=postgresql://…/automation_test pnpm --filter @ab/api test
 ✓ test/retry.test.ts (5 tests)
 ✓ test/pipeline.integration.test.ts (3 tests)
 Test Files  2 passed (2)      Tests  8 passed (8)
```

The **only** integration suite is `apps/api/test/pipeline.integration.test.ts:32`
`describe.skipIf(!process.env.DATABASE_URL_TEST)` — it is skipped in every default
test run, so CI-as-configured would happily go green without ever touching Postgres.

---

## 2. BLOCKERS

| # | Area | Issue | Mode | Evidence | Fix | Effort | Verification |
|---|------|-------|------|----------|-----|--------|--------------|
| B1 | A/D | Real WhatsApp inbound (T-01) has never happened. Only `apps/api/scripts/simulate-inbound.ts` exists; no Meta app/WABA config anywhere in the repo; the verify handshake (`apps/api/src/routes/webhook.ts:9-18`) has only ever been curl-ed locally. | e, f | `find apps/api/scripts` → `simulate-inbound.ts` only; no Meta credentials in `.env` beyond placeholders | Create WABA + test number, subscribe webhook, receive one real message | M | `grep "inbound message received"` on a Meta-originated `wamid.*` + Meta app shows the subscription verified |
| B2 | B/D | Outbound delivery never succeeds; the customer never receives the answer. | a, e | Live log: `"message":"Invalid OAuth access token - Cannot parse access token"`, `"status":401,"code":190`; `.env` `WHATSAPP_ACCESS_TOKEN=placeholder-token-not-a-real-token` | Real permanent token (scope `whatsapp_business_management`), stored as a rotatable reference and resolved per tenant | M | Send to a real number, then a Meta status webhook flips the row to `delivered` |
| B3 | D | Bilingual AI (T-02/T-03) never calls OpenAI; a silent keyword matcher answers instead, with no explicit timeout. | e, c | `apps/api/src/services/ai-service.ts:14-21` — `hasRealKey = … && !key.startsWith("sk-dev-")` → `offlineAi`; no `timeout` in `packages/ai/src/client.ts` (SDK default 600s) | Real key + spend cap + explicit client timeout + an eval set of real pilot questions; keep offline mode but make it visibly flagged, not silent | M | Log line `using the OpenAI gateway`, one classify+reply round trip with real latency/cost recorded |
| B4 | B | Login is brute-forceable and reveals which accounts exist. | b | `for i in {1..12}` → `401 401 … 401` (no 429); timing known **81ms** vs unknown **1ms** (Δ80ms, threshold <50ms); `audit_logs` rows after failures = **0**; `routes/auth.ts:28` runs `compare` only when the user exists | `@fastify/rate-limit` 10/min/IP on `/auth/login`; dummy bcrypt compare on unknown email; audit success **and** failure | S | Same curl loop shows 429 after 10; Δ<50ms; `select count(*) from audit_logs where action='auth.login'` > 0 |
| B5 | B/C | Production credentials are dev placeholders and the demo password ships. | b, c | `packages/database/src/seed.ts:22` `OWNER_PASSWORD = "demo1234!"`; `.env` has `dev-jwt-secret-…`, `dev-meta-app-secret-…`; `.env` has been wiped by environment resets twice during this build (observed), proving there is no secret store | Provision-time secret generation, forced password change on first login, secrets from a manager/`_FILE` refs, rotate the WhatsApp token | M | `grep demo1234` empty in the deploy; password changed in DB; boot fails on placeholder values in production |
| B6 | A | Message loss window: ACK-then-`void`. A crash between Meta's 200 and completion loses the message permanently, and because we *always* return 200 Meta never retries it. | a | `routes/webhook.ts:35` `queueMicrotask(…)`, `:43` `.catch(log)`, `:48` `await reply.code(200)`; `grep sweeper\|stuck\|reprocess` → **0 hits** | Inbox pattern: **await** ingest (persist inbound row, status `received`, dedup) before 200, then process by id; 60s sweeper for rows stuck `received`/`processing` older than 60s; boot-time sweep | M | Integration test: persist → skip processor → run sweeper → exactly one reply row |
| B7 | A | No backups, no restore procedure. | a, f | `docker-compose.yml` has a volume only; `grep -ri "pg_dump\|backup"` → **0 hits**; no docs | Nightly `pg_dump` + off-host copy + documented, **rehearsed** restore | S | Restore drill: dump → wipe → restore → row counts match |
| B8 | D | No retention, no export, no deletion (T-14); no privacy notice. LFPDPPP exposure with a paying customer's customers' conversations. | d | `ls apps/api/scripts/retention.ts` → MISSING; `grep tenant/export\|tenant/data` → **0 hits**; `docs/` → **0 files** | `retentionDays` in config + `scripts/retention.ts` + owner-only export/delete endpoints + bilingual privacy doc | M | Retention run deletes >window rows and writes an audit row; export/delete round trip; `docs/security/privacy.md` exists |

---

## 3. HIGH / MEDIUM / LOW

### HIGH (fix within days of launch)

| # | Area | Issue | Mode | Evidence | Fix | Effort | Verification |
|---|------|-------|------|----------|-----|--------|--------------|
| H1 | C/G | Phone numbers (PII) written to logs — LFPDPPP concern; the redaction *config* exists but nothing tests or enforces it for pipeline logs. | d, b | Live log: `{"providerMessageId":"wamid.SIM.C37BF13CA7E84527B071","from":"+5263815551234","msg":"inbound message received"}` (`message-pipeline.ts:222`) | Drop `from` from the log, log last-4 only, add a log-capture test asserting no token/password/app-secret/**phone** appears | S | `grep 5263815551234 /var/log/api.log` → 0 after a webhook; redaction test green |
| H2 | F | Make.com notifications never reach anyone — handoff/lead/alert events are recorded as failed. | f | `events` row: `alert.raised \| failed \| webhook_not_configured`; `MAKE_HANDOFF_WEBHOOK_URL` commented out; no scenario definitions exist | Create the three Make scenarios, set the URL, define retry/alert-on-failure | M | `deliveryStatus = delivered` for a synthetic `handoff.requested` |
| H3 | C/D | 24-hour window (T-13) unenforced and no template path exists. Staff replies after 24h will fail at Meta; proactive messages are impossible. | c, e | `grep -ri "24.*hour\|window\|template" apps/api/src` → **0 hits** | Window expiry tracked per conversation; staff composer blocks/warns outside it; template send path for proactive messages (out of scope for pilot if the business only replies inbound) | L | Integration test: reply outside window → typed error surfaced to the staff UI, not a silent failure |
| H4 | F | You cannot tell it is broken: `/health` is a constant, there is no `/ready`, no alerting, logs go to stdout with no shipping. | f | `apps/api/src/app.ts:133` `app.get("/health", async () => ({ ok: true }))` — no DB check; `grep '"/ready"'` → 0; no monitoring config anywhere | `/ready` running `select 1`; uptime probe; alert on `reply.failed`/`alert.raised` rate and on 5xx; log shipping | M | Stop Postgres → `/ready` 503 while `/health` stays 200; alert fires in a drill |
| H5 | B | Dependency vulnerabilities: **1 critical, 24 high, 6 moderate**. | b | `pnpm audit --prod` → `critical \| tar \| node-tar: Decompression/parse DoS … GHSA-23hp-3jrh-7fpw` (via `bcrypt → @mapbox/node-pre-gyp`), total `{critical:1, high:24, moderate:6}` | Upgrade/triage; drop `bcrypt` for `bcryptjs`-only or pin a patched transitive tree | S-M | `pnpm audit --prod` → 0 critical, highs documented |
| H6 | B | Session cookie has no `Secure` flag. | b | `apps/dashboard/app/api/session/route.ts:29-33` — `httpOnly`, `sameSite`, `maxAge`, **no `secure`** | `secure: process.env.NODE_ENV === "production"` (verify behind the TLS-terminating proxy) | S | `curl -sI` in prod shows `Secure` |
| H7 | B | Tenant isolation works today but has **no regression gate** — it is one refactor away from silently breaking. | b | Live proof this session: valid tenant-A token → tenant-B `GET/POST takeover/POST messages/PATCH leads/DELETE knowledge` = **404 ×5**, control `GET /api/conversations` = **200**; but `apps/api/test/` has no isolation suite | Permanent `fastify.inject` isolation suite over every authenticated route + a grep convention test (`tenantId` first arg) | M | `DATABASE_URL_TEST=… pnpm --filter @ab/api test` includes and passes the isolation file |
| H8 | D/G | No privacy notice, no guest-facing disclosure that replies are automated; no documented data residency. | d | `docs/` empty; no consent copy anywhere in `apps/dashboard` or messages | Draft notice (ES/EN), disclosure line in the first automated reply, flag for legal review; document where Postgres and OpenAI process data | S | Docs exist + wording reviewed by counsel |
| H9 | F | No runbook, no README, no CI, one git commit. Onboarding the pilot is undocumented tribal knowledge. | f | `ls README.md` → MISSING; `.github/workflows` → MISSING; `git rev-list --count HEAD` → `1` | README runbook (Meta app → webhook → token → seed → knowledge → Make), minimal CI (typecheck/lint/test/integration/audit) | M | CI green on a fresh clone; runbook followed end-to-end by someone else |

### MEDIUM (before scaling past pilot)

| # | Area | Issue | Mode | Evidence | Fix | Effort | Verification |
|---|------|-------|------|----------|-----|--------|--------------|
| M1 | C/E | `tenant_channels.accessTokenRef` is written but **never read** — every send uses one global env token, so per-tenant token isolation does not exist. | b (2nd tenant) | `packages/database/src/schema.ts:76` (col), `seed.ts:177` (value); only reader of `WHATSAPP_ACCESS_TOKEN` is `apps/api/src/app.ts:83` | Resolve `accessTokenRef` when constructing the sender per conversation | M | Two channels with different refs route to different tokens (test) |
| M2 | E | Timestamps rendered in the **browser's** zone, not the business zone. | e, g | `apps/dashboard/lib/format.ts:1,6` — `Intl.DateTimeFormat("es-MX", …)` with no `timeZone` | Pin `timeZone: "America/Hermosillo"` (or tenant tz from config) | S | Set browser to UTC → times still show Hermosillo local |
| M3 | A | OpenAI client has no explicit timeout (600s default) — a hung call stalls that conversation's reply indefinitely. | a | no `timeout` in `packages/ai/src/client.ts` | Explicit client timeout (e.g. 20s) + treat as `reply.failed` | S | Unit test with a hanging fake |
| M4 | F | No correlation ids through the pipeline: HTTP layer has `reqId`, pipeline logs do not bind `reqId`/`tenantId` consistently. | f | `message-pipeline.ts` log lines carry ad-hoc fields only | Child logger bound with `{reqId, tenantId, conversationId}` | S | One webhook → one traceable id across all stage lines |
| M5 | B | No explicit `bodyLimit` (Fastify default 1 MiB). | b, g | `grep bodyLimit apps/api/src` → none | Set 100kb | S | 200kb body → 413 |
| M6 | B | No security headers on either server (no helmet/CSP, no nosniff/HSTS on the dashboard). | b | `grep @fastify/helmet` → 0; no `headers()` in `apps/dashboard/next.config.ts` | Helmet with `default-src 'none'` on the API; the four headers on the dashboard | S | `curl -sI` shows them |
| M7 | E | Two Next.js apps compete for port 3000 and share a title — the legacy root app and `apps/dashboard`. (This collision cost real debugging time during this audit.) | f, g | Root app and `apps/dashboard` both serve `/login` with `<title>Asistente — Casa Pelícano</title>`; port conflict observed live | Retire or rename the legacy root app once the pilot runs on `apps/dashboard` | S | One process owns :3000; runbook names the right one |
| M8 | F | No CI guard for layering conventions (`packages/*` must not import `apps/*`; routes must not embed SQL). | f | Convention only — no lint/test | One grep-based test | S | Test fails on a deliberate violation |
| M9 | G | Lint has 5 warnings (0 errors), all `window.location.href` navigation in the legacy root app. | g | `pnpm lint` → `5 problems (0 errors, 5 warnings)` in `/app/src/**` | Fix when retiring that app | S | `pnpm lint` clean |

### LOW (track)

| # | Area | Issue | Mode | Evidence | Fix | Trigger |
|---|------|-------|------|----------|-----|---------|
| L1 | G | Polling does not pause on a hidden tab (5s forever). | g | `grep visibilityState` → `0` | Pause on `document.visibilityState === "hidden"` | Pilot runs on shared/mobile devices |
| L2 | G | `.env.example` does not mention the 32/16-char minimums; boot fails with a clear message, but the example alone misleads. | g | `env.ts` errors say it; example has no comment | Two comments in `.env.example` | First onboarding by someone else |
| L3 | G | `--shadow-menu` token defined but unused; `.card` class defined but unused (dead CSS). | g | `grep box-shadow apps/dashboard/app` → 0 property occurrences | Delete on next styling pass | Any styling pass |
| L4 | F | Simulator/e2e scripts and demo tenant live in the same DB as production would. | g | `scripts/simulate-inbound.ts`, seed tenant "Casa Pelícano (Demo)" | Separate dev/prod seed flags | Before real customer data lands |

---

## 4. Unverified capabilities register

Everything below **exists in code but has never run against its real dependency.**

| Capability | Code location | Exact test that would verify it |
|---|---|---|
| Real Meta inbound delivery | `routes/webhook.ts` POST | Meta App → webhook subscription + send a message from a real number; assert `wamid.*` (not `wamid.SIM.*`) in DB |
| Meta's GET verification handshake | `routes/webhook.ts:9-18` | Click "Verify" in the Meta App dashboard (only `curl` proven locally) |
| Signature verification against Meta's real header format | `packages/whatsapp/src/signature.ts` | Same as above — Meta's actual `x-hub-signature-256` value |
| Outbound send + delivery status webhooks | `sendOutbound`, `applyStatusUpdate` (`app.ts:97`) | Real token → send → receive Meta `status` callback → row becomes `delivered` |
| Meta webhook retries & our dedup under real retry timing | `message-pipeline.ts:264` partial index | Force a 500 from our handler (or stop the processor) and observe Meta redeliver; assert 1 row |
| Real OpenAI classify + reply (T-02/T-03) | `ai-service.ts` → `@ab/ai` | Real key; run `classify`/`generateReply` on 10 pilot questions; record latency/cost/parse failures |
| Structured-output parse under real model responses | `packages/ai/src/classify.ts`, `reply.ts` | Same run; assert no `AiResponseError` |
| Make.com webhook delivery | `services/notifier.ts:70` (8s timeout, HMAC) | Set `MAKE_HANDOFF_WEBHOOK_URL` to a real scenario; assert `deliveryStatus=delivered` and the scenario fires |
| 24h window + templates | *(not implemented)* | Build, then: reply >24h → correct Meta error surfaced |
| Retention / export / delete (T-14) | *(not implemented)* | Build, then run each and inspect DB |
| Backup restore | *(not implemented)* | Restore drill with row-count comparison |
| Exactly-one-published under concurrency (T-11) | `config_versions` partial index + publish tx (`api.ts:630`) | Two concurrent publishes → exactly 1 `published` row, no 500s |
| Rate limiting / security headers | *(not implemented)* | The curl loops above |
| Cookie `Secure` behaviour behind TLS proxy | `session/route.ts:29` | Deploy behind HTTPS proxy and inspect `Set-Cookie` |
| Long-run stability / connection leaks | — | 24h soak with `pool` metrics and a restart mid-traffic |

---

## 5. T-01 – T-14 evidence map

> Note: the full T-01…T-14 definitions are **not present in this repository** (no
> `docs/testing/*`, no acceptance file). The mapping below covers every criterion
> named in the supplied documents. **T-04, T-05, T-07, T-09: definitions unavailable
> → cannot be mapped (treated as UNVERIFIED).**

| ID | Criterion (as referenced) | Status | Evidence |
|---|---|---|---|
| T-01 | Real WhatsApp inbound from Meta | **UNPROVEN** | Simulator only (`scripts/simulate-inbound.ts`); no Meta app config in repo |
| T-02 | Bilingual response (es) | **PARTIAL** | Integration test passes with fake AI; real OpenAI never called (`ai-service.ts:14-21`) |
| T-03 | Bilingual response (en) | **PARTIAL** | Same; English knowledge seeded (7 `en` items) but replies come from the offline matcher |
| T-06 | Handoff gate — no auto-reply while a person owns the conversation | **PROVEN** | `pipeline.integration.test.ts:209` passes; live log `owner is not automated, no auto reply (T-06)` |
| T-08 | Dedup on `provider_id` — one row, one reply | **PROVEN** | `pipeline.integration.test.ts:191` passes; partial index `messages_provider_id_unique … WHERE provider_id IS NOT NULL`; live replay with `--id` produced 1 row / 0 replies |
| T-10 | Tenant isolation | **PARTIAL** | Live this session: 5 cross-tenant probes → 404, control → 200; **no permanent test** (H7) |
| T-11 | Exactly one published config per tenant | **PARTIAL** | Publish runs in one transaction (`routes/api.ts:630`) with the partial unique index; earlier live check `count = 1`; **no concurrency test** |
| T-12 | Log redaction | **FAIL** | Config present (`app.ts` redact paths) but phone numbers demonstrably logged (H1) and no test asserts it |
| T-13 | 24-hour messaging window | **UNPROVEN / NOT IMPLEMENTED** | `grep -ri "24.*hour\|window\|template" apps/api/src` → 0 hits |
| T-14 | Data deletion/export | **NOT IMPLEMENTED** | `retention.ts` MISSING; export/delete endpoints 0 hits; `docs/` empty |
| T-04, T-05, T-07, T-09 | Definitions not available | **UNVERIFIED** | No source in repo or supplied documents |

---

## 6. Go-live checklist (ordered, current state → pilot live)

**Phase A — credentials & providers (unblocks B1–B3, B5)**
1. Create the Meta WhatsApp Business Account + business number (start with the test
   number); complete business verification; get the display name approved.
2. Create the Meta app, subscribe the webhook (`messages`, `message_template_status_update`)
   to `POST /webhooks/whatsapp`, set the verify token from a **generated** secret,
   and confirm Meta's own "Verify" click succeeds (not just curl).
3. Generate real secrets: `META_APP_SECRET`, `META_VERIFY_TOKEN`, `JWT_SECRET` (≥32),
   `MAKE_WEBHOOK_SIGNING_SECRET` (≥16), permanent WhatsApp token — stored in a secret
   manager, referenced by `tenant_channels.accessTokenRef`; delete every `dev-*`
   placeholder.
4. Change the owner password off `demo1234!`; add first-login password change (B5).
5. Provision an OpenAI key with a spend cap; set an explicit client timeout (M3);
   decide whether the offline fallback stays (if yes, surface it in the dashboard so
   nobody mistakes it for the real thing).
6. Send one real inbound and one real outbound; watch both land end to end.

**Phase B — cannot-lose-messages (B6, B7)**
7. Ingest-before-ACK (await persistence, then 200) + 60s sweeper for stuck rows.
8. Restart drill: kill the process mid-pipeline, confirm the sweeper produces exactly
   one reply.
9. Nightly `pg_dump` + off-host copy + **rehearsed restore** (B7).

**Phase C — cannot-be-owned (B4, H5, H6, H1)**
10. Rate limit + dummy bcrypt compare + login audit.
11. `pnpm audit --prod` triage to zero criticals.
12. `Secure` cookie in production + HTTPS/HSTS + security headers (H6, M6).
13. Strip phone numbers/PII from logs + a redaction test (H1).

**Phase D — can-see-it (H4, H2, M4)**
14. `/ready` with a real `select 1`; uptime probe on the webhook; alert on
    `reply.failed`/`alert.raised`; ship logs somewhere searchable.
15. Wire the three Make.com scenarios; verify `deliveryStatus=delivered`.
16. Bind `{reqId, tenantId, conversationId}` through pipeline logs.

**Phase E — legal & operations (B8, H3, H8, H9)**
17. Retention job + owner export/delete + audit rows; run each once.
18. Privacy notice (ES/EN) + automated-reply disclosure; legal review; document data
    residency (Postgres host, OpenAI processing).
19. Decide the 24h-window story: if the business only answers inbound, document it;
    if it needs proactive messages, build the template path (H3).
20. README runbook + CI (typecheck, lint, unit, integration-with-Postgres, build,
    `pnpm audit --prod`, secret scan).
21. **Kill-switch drill:** set `assistant.enabled=false` in settings, confirm the very
    next inbound gets no auto-reply, then restore (the switch exists and is honored —
    `message-pipeline.ts:292`).
22. **Correction flow drill:** plant a wrong knowledge answer, find it in the thread,
    fix it via `/knowledge`, confirm the next reply uses the correction (knowledge has
    no cache, so this works today — verify it once with real traffic).
23. Remove demo artifacts from the pilot environment (demo tenant naming, simulator
    scripts, legacy root app port collision — M7).

---

## 7. What NOT to fix yet (explicitly deferred)

| Item | Why it is acceptable for one customer | Trigger that makes it urgent |
|---|---|---|
| Postgres RLS / `withTenant()` | Single tenant, every query already scopes by `tenantId` (proven), and RLS would touch every query in the repo | Second tenant, or any third-party read path |
| Kubernetes / multi-region / HA | One customer, one container, restart is seconds | Second customer or a signed uptime SLA |
| Metrics server, tracing SDK (Prometheus/OTel) | Structured pino logs + a few alerts buy90% of the value at this scale | >1 tenant, or alert fatigue from log-only monitoring |
| Cursor pagination (optimization §3.3) | Lists are capped at 100/200; pilot volume is far below | Any list visibly truncating, or >500 conversations |
| Composite indexes / EXPLAIN pass (optimization §3.2) | Seeded volume (14 knowledge rows, tens of messages) cannot show a seq-scan problem worth solving | ~10k messages or slow list responses |
| Config cache (optimization §3.4) | Fresh read per message is correct *and* means config edits apply instantly — a feature during the pilot | Message volume makes the read visible in logs/latency |
| Compression, component library, `/ui-preview`, hooks extraction (optimization §2.x, §3.1) | Pure quality-of-life; zero user impact today | Second dashboard consumer or a styling pass |
| Message-queue infra (SQS/Rabbit) | Postgres **is** the queue (inbox pattern in B6 covers durability) | Multiple API instances or >1k msg/hour |
| MFA/SSO for the dashboard | Solo operator + strong unique password + rate limit + 12h JWT is proportionate | A second operator, or any shared account |
| Rate limiting on non-login routes | Login is the only credential oracle; webhook is signature-protected | Evidence of abuse or a public URL leak |
| i18n framework | Copy is static Spanish; messages are tenant-configured | A second language for the *UI* |
| Legacy root Next.js app removal | Harmless while ports are managed by hand | Any deploy automation (it caused a real port collision — M7) |

---

### Appendix — commands used for this audit

```
pnpm test                                                    # 68 unit pass, 3 skipped (integration)
DATABASE_URL_TEST=… pnpm --filter @ab/api test               # 8 pass incl. T-06, T-08
pnpm lint                                                    # 0 errors, 5 warnings
pnpm audit --prod                                            # 1 critical, 24 high, 6 moderate
12× POST /auth/login                                         # 401×12, no 429
timing: known 81ms vs unknown 1ms (Δ80ms)
cross-tenant probes (valid token)                            # 404 ×5, control 200
grep PII in logs after webhook                               # 1 hit: "from":"+5263815551234"
grep sweeper|stuck|reprocess                                 # 0
grep 24.*hour|window|template                                # 0
ls docs README.md .github/workflows                          # all missing
npx next typegen && npm exec tsc --noEmit && npm run build   # green
```
