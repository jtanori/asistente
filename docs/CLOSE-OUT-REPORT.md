# Close-Out Pass Report — Final Software Tail Before Pilot Wiring

> **Snapshot note (2026-12-21):** historical report. The LLM environment
> variables were later renamed: `OPENAI_API_KEY` → `LLM_API_KEY`,
> `OPENAI_MODEL` → `LLM_MODEL`, plus new `LLM_ENDPOINT` and `LLM_MODE`.
> Legacy `OPENAI_*` names are ignored with a boot warning. Commands/outputs
> below are kept as written when this pass ran.

Seven tasks (C1–C7), seven commits, zero new dependencies, no ADR-003 item
started. Commits: `0358912` (C1) · `8243d03` (C2) · `9fca60a` (C3) ·
`9fd1398` (C4) · `148845b` (C5) · `178193a` (C6) · `575eff7` (C7).

---

## C1 — Production tenant bootstrap

| File | Change | Why |
|---|---|---|
| `apps/api/scripts/bootstrap-tenant.ts` | new script: tenant + channel + owner (generated password, `must_change_password=true`) + validated published config + optional bilingual knowledge file + audit row | there was no path to a real tenant after the demo seed refused in production |
| `.gitignore`, tracked `.tsbuildinfo` | untracked generated build output | hygiene |

**Verification**
```
$ DATABASE_URL=…/automation_bootstrap tsx scripts/bootstrap-tenant.ts \
    --name "Playa Norte Charters" --phone-number-id 999888777666 \
    --email owner@playanorte.mx --languages es,en
[bootstrap] tenant created
  tenant:  9e373479-0df8-4969-887e-9673aec91aef (Playa Norte Charters, slug=playa-norte-charters)
  channel: phone_number_id=999888777666
  owner:   owner@playanorte.mx  role=owner  must_change_password=true
  config:  published version 1 (validated)
  knowledge: 0 items
  OWNER PASSWORD (shown once — give it to the operator now):
    3E_ppuu9H-Taxx_h
  The owner must change this password at first login.

$ curl POST /auth/login  → mustChangePassword: True
$ curl GET /api/dashboard/summary (that token) → 403 {"error":"password_change_required"}

$ re-run with the same flags
[bootstrap] already exists — nothing created.
  channel: phone_number_id=999888777666
  owner:   email=owner@playanorte.mx
exit=0
row counts: 1 tenants, 1 channels, 1 users, 1 configs      ← no duplicates
audit:     tenant.bootstrap written (plus auth.login after the forced change)
```

## C2 — 24-hour window guard

| File | Change | Why |
|---|---|---|
| `apps/api/src/errors.ts` | `OutsideServiceWindowError` | typed, catchable failure |
| `apps/api/src/copy.ts` | `SERVICE_WINDOW_MESSAGE` (es/en) | the required bilingual explanation |
| `apps/api/src/services/reply-sender.ts` | last-inbound check before any outbound row or API call; logs `reply.blocked_window` with ids only | staff never sees Meta's after-the-fact rejection |
| `apps/api/src/routes/api.ts` | maps the error → `409 {error:"outside_service_window", message, messageEn, lastInboundAt}` | typed contract |
| `apps/dashboard/lib/api.ts` | documented that `message` (not the code) is rendered for this error | inline explanation where the send error renders |
| `docs/architecture/adr-002-inbox-durability.md` | **Addendum — 24-hour service window** (automated replies in-window by construction; sweeper-after-24h fails at Meta and is recorded as `reply.failed` — accepted) | required ADR note |
| `apps/api/test/service-window.integration.test.ts` | new suite (2 tests) | the AC |

**Verification**
```
✓ test/service-window.integration.test.ts (2 tests) 187ms
  – 25h-old inbound → 409, body.error=outside_service_window,
    message contains "24 horas", messageEn contains "24 hours",
    outbound rows = 0, fake WhatsApp sends = 0
  – fresh inbound → 200, outbound rows = 1
```

## C3 — Real-AI eval harness

| File | Change | Why |
|---|---|---|
| `packages/ai/src/{client,classify,reply,index}.ts` | additive `UsageReport` + optional `onUsage` callback (3rd arg / input field) | C3 requires token usage; backward compatible — no caller changed |
| `apps/api/src/services/ai-service.ts` | `isOfflineApiKey()` extracted (single source used by boot + harness) | one definition of "offline" |
| `apps/api/scripts/ai-eval.ts` | harness: classify + generateReply per question, prints language/intent/grounded/escalate/isLead/latency/tokens; exits 1 on mismatch; refuses offline; `--dry-run` | T-02/T-03 evidence |
| `docs/testing/eval-questions.json` | 15 pilot questions with expected flags (6 es FAQ, 4 en FAQ, 2 ungrounded, 2 leads, 1 escalation) | the spec's question set |
| `README.md` | operator commands | runbook |

**Verification**
```
$ tsx scripts/ai-eval.ts                       # offline key
[ai-eval] OPENAI_API_KEY is not a real credential — the offline gateway would be used
and this harness would prove nothing.
[ai-eval] Set a real key, or run with --dry-run to validate the wiring only.
exit=1

$ tsx scripts/ai-eval.ts --dry-run
[ai-eval] DRY RUN — offline gateway, no external calls. 15 questions.
  [ok] es-faq-checkin … lang=es intent=faq_question grounded=true … 1ms tokens=n/a
  [ok] en-faq-checkout … lang=en intent=faq_question grounded=true … 0ms tokens=n/a
  [ok] es-unknown-availability … grounded=false escalate=true …
  [XX] en-lead-weekend language expected=en got=es; isLead expected=true got=false
  [ok] es-escalation-person … intent=escalation_request esc=true …
15 questions · 14 matched · 1 mismatched · 0 errors
[ai-eval] dry run complete — mismatches above are informational.
exit=0
```
(The single dry-run mismatch is the offline matcher mis-detecting English on
"I'd like to book…" — exactly the gap a real key closes.)

## C4 — T-11 concurrency test

| File | Change | Why |
|---|---|---|
| `apps/api/src/routes/api.ts` | `SELECT … FROM tenants … FOR UPDATE` at the start of the publish transaction | without it two parallel publishes race the partial unique index and the loser 500s |
| `apps/api/test/config-publish.integration.test.ts` | two parallel `POST /settings/publish` → both 200, exactly one `published` row, survivor is one of the two (last write wins) | closes the last software PARTIAL in the T-map |

**Verification**
```
$ DATABASE_URL_TEST=… pnpm --filter @ab/api test
 Test Files  11 passed (11)      Tests  29 passed (29)

# the test catches the bug it was written for (lock removed, then restored):
WITHOUT the lock → AssertionError: expected 500 to be 200
   "Failed query: insert into config_versions … status … published"
   (partial unique index violation)
WITH the lock    → 29 passed (29)
```

## C5 — Dependency triage

| File | Change | Why |
|---|---|---|
| `docs/security/dependency-audit.md` | full `pnpm audit --prod` output + triage table (package, path, exploitability, decision, review trigger) + standing rules | required artifact |

**Verification**
```
$ pnpm audit --prod
5 vulnerabilities found   Severity: 2 moderate | 3 high | 0 critical
  postcss ×4 (2 high, 2 moderate) — path apps/dashboard → next → postcss
    build-time only, first-party CSS, no attacker-controlled input → ACCEPT
  zod ×1 (high, GHSA-mrhx-c7xc-m3w5) — apps/api, packages/ai
    runtime-reachable but bounded: bodyLimit 100 KiB + rate-limited auth +
    signature-verified webhook → ACCEPT for pilot, fix at next zod bump
```
(The critical `tar` advisory from the previous pass is gone — bcrypt → bcryptjs.)

## C6 — CI first-run readiness

| File | Change | Why |
|---|---|---|
| `scripts/ci-local.sh` + `ci:local` script | runs the local gate: typecheck → lint → unit → integration (`DATABASE_URL_TEST`) → dashboard build → audit gate → secret scan. **Superseded:** the definition now lives in `scripts/verify.sh` (`pnpm verify`) and `ci-local.sh` only execs it, so local and CI cannot drift | one definition, two runners |
| `scripts/audit-gate.mjs` + `audit:gate` | runs `pnpm audit --prod --json`, fails on anything **not** in the C5 allow-list | a plain `pnpm audit` exits 1 on the 5 accepted findings and would make CI permanently red; a *new* advisory still fails |
| `scripts/secret-scan.mjs` + `secrets` | local gitleaks equivalent over `git ls-files` (private keys, AWS/GitHub/Slack tokens, JWTs, hex secrets, quoted assignments, tracked `.env`) | `pnpm dlx gitleaks` ships no binary here; CI runs the real gitleaks action |
| `.github/workflows/ci.yml` | Node **20**, **corepack** (`packageManager: pnpm@12.30.1`), Postgres 16 service + `pg_isready` health check, `DATABASE_URL_TEST` + full env wiring, then the full gate (the `scripts/verify.sh` steps; today enforced step-by-step and checked for parity by `scripts/check-workflow.sh`) | matches the audit's requirements |
| `package.json` | `packageManager`, `verify`, `ci:local`, `audit:gate`, `secrets` | corepack pin + commands |
| `apps/api/src/env.ts`, `apps/api/scripts/load-env.ts` | fallback parser when `process.loadEnvFile` is missing (Node 21.7+ only) | Node 20 CI would otherwise crash at boot |

**Verification**
```
$ pnpm ci:local
==> typecheck            ✓
==> lint                 ✓ (0 errors, 0 warnings)
==> unit tests           core 20 · whatsapp 20 · config 9 · ai 13 · database 3 · api 15
                         (14 DB-gated tests correctly skipped)
==> integration tests    Test Files 11 passed · Tests 29 passed
==> dashboard build      ✓
==> production dependency audit
   [audit-gate] 5 advisories (3 high, 2 moderate, 0 critical) — 5 accepted in docs/security/dependency-audit.md
   [audit-gate] OK — every advisory is in the documented allow-list
==> secret scan
   [secrets] OK — no committed secrets found in tracked files
ci:local OK
CI_LOCAL_EXIT=0
```
CI itself is **written, not executed** (no GitHub runner here) — its steps are
byte-for-byte the `ci:local` steps that just passed.

## C7 — Acceptance evidence ledger

| File | Change | Why |
|---|---|---|
| `docs/testing/acceptance-evidence.md` | full T-01…T-14 definitions (including T-04, T-05, T-07, T-09 which the audit could not map), each with status + exact reproducing command + operator-gated flag | the pilot's evidence ledger |

Fresh evidence captured while writing it:
```
T-04  simulate:inbound "¿Venden recargas de gasolina?" "+5263813330001"
      inbound  | ¿Venden recargas de gasolina?
      outbound | No tengo esa información aprobada en este momento. Puedo pasar tu mens…
      owner: handoff_requested

T-05  simulate:inbound "Quiero reservar un tour de pesca para 6 el sábado"
      leads: status=new  payload={"intent":"booking_request","missingFields":["name","service","date","partySize"]}
      outbound: "Para poder ayudarte mejor, me podrías indicar tu nombre, qué servicio te interes…"
      events: lead.created lead.created:341e2f62-8008-4dbf-8dc9-2e57ec0391ec
```

---

## New dependencies

**None.** This pass added no package to any `package.json` (only scripts, the
`packageManager` pin, and files under `scripts/` and `docs/`).

## Deferred / deviations

- **No ADR-003 item was started** (per the pass rules).
- **`pnpm audit --prod` verbatim would be red** for as long as the 5 C5-accepted
  advisories exist; `audit:gate` runs that exact command and applies the
  documented allow-list instead of `|| true`. A *new* advisory fails CI.
- **gitleaks**: CI uses the real `gitleaks/gitleaks-action`; `ci:local` uses
  `scripts/secret-scan.mjs` because `pnpm dlx gitleaks` resolves to an npm
  package with no binary (`No binaries found in gitleaks`).
- **Node 20 is untested locally** (sandbox runs Node 22). The only Node>20 API
  used was `process.loadEnvFile`; a fallback parser now covers Node 20. The
  first CI run will confirm.
- **One inline `style={{marginTop:0}}`** remains in `app/cambiar-password/page.tsx`
  (written in the previous pass). Not a design-ban pattern; left alone per
  "no cosmetic churn".

## Regression proof (after the final commit)

```
pnpm ci:local            → ci:local OK (exit 0)
npx next typegen         → ✓ Types generated successfully
npm exec tsc -- --noEmit → root tsc exit=0
npm run build            → ○ static / ƒ dynamic, no errors
build_and_start          → /api/health {"ok":true}

pnpm test (unit)         → core 20 · whatsapp 20 · ai 13 · config 9 · database 3 · api 15 = 80 passed
DATABASE_URL_TEST=… pnpm --filter @ab/api test → Test Files 11 passed · Tests 29 passed
pnpm lint                → 0 errors, 0 warnings
pnpm audit --prod        → 5 (0 critical) — all allow-listed in C5

design-ban grep (dashboard):
  linear-gradient 0 · radial-gradient 0 · conic-gradient 0 · backdrop-filter 0
  text-shadow 0 · box-shadow 0 · blur( 0 · shimmer 0 · skeleton 0 · confetti 0
  #0f172a 0 · #1e293b 0 · #334155 0 · Powered by AI 0 · emoji 0
  border-radius: 999px | var(--radius) | var(--radius-sm)   (8px cap respected)
  uppercase/letter-spacing: 0
```

## Updated T-map (from the ledger)

| Status | IDs |
|---|---|
| PROVEN | T-04, T-05 (software), T-06, T-07, T-08, T-09 record/retry/surface, T-10, **T-11 (was PARTIAL)**, **T-12 (was FAIL→PROVEN)**, **T-14 (was NOT IMPLEMENTED→PROVEN)** |
| IMPLEMENTED, external half pending | T-13 (Meta's response), T-09 (real provider response) |
| PARTIAL | T-02, T-03 (offline proven, real model pending) |
| UNVERIFIED | T-01 |

## Updated Operator TODO — wiring only

1. **Meta**: WABA + app + webhook subscription + generated verify token → closes **T-01**.
2. **WhatsApp token** into a secret manager (`WHATSAPP_ACCESS_TOKEN_FILE`) → one real inbound + one real outbound → closes **T-02/T-03/T-09/T-13** external halves.
3. **OpenAI key** + spend cap → `pnpm --filter @ab/api exec tsx scripts/ai-eval.ts` must print `PASS` → closes **T-02/T-03**.
4. **Make.com**: three scenarios + `MAKE_HANDOFF_WEBHOOK_URL` → `deliveryStatus=delivered`.
5. **Secrets** out of the host `.env`; bootstrap the pilot tenant with `scripts/bootstrap-tenant.ts` (C1) and change the printed password on first login.
6. **Backups**: `BACKUP_REMOTE_DIR` + nightly schedule + one restore drill.
7. **Retention**: cron for `scripts/retention.ts`.
8. **Monitoring**: ship stdout logs, alert on `[ALERT]`, probe `/ready`.
9. **Legal**: review `docs/security/privacy.md` / `privacy-notice.md` and the `HANDOFF_NOTICE` disclosure.
10. **First GitHub run** of `.github/workflows/ci.yml`.
11. **Drills**: kill-switch (`assistant.enabled=false`) and knowledge-correction flow.
