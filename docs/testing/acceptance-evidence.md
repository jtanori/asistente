# Acceptance evidence ledger — T-01 … T-14

The pilot's source of truth: what is proven, how to reproduce it, and what is
still waiting on the operator. Update a row in the same commit that changes its
status.

Legend — **Status**: `PROVEN` (automated test or command output in this repo) ·
`PARTIAL` (works for part of the path) · `UNVERIFIED` (never ran against its
real dependency) · `IMPLEMENTED` (code + test, external half pending).
**Operator-gated**: cannot be closed by code alone.

---

## T-01 — Real WhatsApp inbound

**Definition.** A message sent from a real phone through Meta's servers reaches
`POST /webhooks/whatsapp`, passes HMAC verification with Meta's own signature,
and is persisted as a `wamid.*` (not `wamid.SIM.*`) row.

- **Status:** UNVERIFIED — **operator-gated: yes**
- **Reproduce (after wiring):** send a WhatsApp message to the business number,
  then
  ```sql
  select provider_id, body from messages where direction='inbound' order by created_at desc limit 3;
  ```
  A real `wamid.ABC…` id proves it; `wamid.SIM.*` proves only the simulator.
- **What is already proven:** signature verification with a correctly signed
  payload (`packages/whatsapp/src/signature.test.ts`, 7 tests), the handshake
  route (`GET /webhooks/whatsapp` → 200/403), and the whole pipeline from
  `POST /webhooks/whatsapp` onward (simulator + integration tests).

## T-02 — Spanish reply grounded in approved knowledge

**Definition.** An es question that the approved knowledge covers gets an es
answer taken from that knowledge (no invention), with the used knowledge ids
recorded.

- **Status:** PARTIAL — offline gateway proven, real LLM provider **operator-gated: yes**
- **Reproduce:** `pnpm simulate:inbound "¿A qué hora es el check-in?"` then
  ```sql
  select direction, status, left(body,60) from messages order by created_at desc limit 2;
  ```
  and the API log line `reply.generated` with `usedKnowledgeIds`.
  For the real-model number: `pnpm eval:ai` (exits 1 until the effective mode is
  live, i.e. `LLM_MODE=live` with a real `LLM_API_KEY`, or `auto` with a
  non-placeholder key).

## T-03 — English reply grounded in approved knowledge

**Definition.** Same as T-02 for an en question, answering in English from the
`en` knowledge set.

- **Status:** PARTIAL — offline gateway proven, real LLM provider **operator-gated: yes**
- **Reproduce:** `pnpm simulate:inbound "What time is check-out?"` → English
  answer from the `en` item; or `scripts/ai-eval.ts --dry-run`, which shows all
  four `en-faq-*` questions `grounded=true lang=en`.

## T-04 — Unknown question → no invented answer, offers escalation

**Definition.** A question the knowledge base does not cover must not be
answered with a fabricated fact: the assistant declines politely and offers a
human, and the conversation moves to `handoff_requested`.

- **Status:** PROVEN (software, offline gateway) — real-model equivalent is
  **operator-gated: yes** (same `LLM_API_KEY` as T-02)
- **Reproduce (this session):**
  ```
  $ pnpm simulate:inbound "¿Venden recargas de gasolina?" "+5263813330001"
  inbound | customer  | ¿Venden recargas de gasolina?
  outbound| assistant | No tengo esa información aprobada en este momento. Puedo pasar tu mens…
  owner: handoff_requested
  ```
  Also enforced in code: `applyKnowledgeSafety` drops unknown knowledge ids and
  forces `grounded=false` (`packages/ai/src/knowledge.test.ts`, 6 tests).

## T-05 — Lead fields saved and visible

**Definition.** When a message is classified as a lead, the extracted fields
(plus the fields still missing, computed in code) are stored as a lead row and
the customer receives the bilingual follow-up for whatever is missing.

- **Status:** PROVEN (software, offline gateway) — real-model extraction is
  **operator-gated: yes** (same key)
- **Reproduce (this session):**
  ```
  $ pnpm simulate:inbound "Quiero reservar un tour de pesca para 6 el sábado" "+5263813330002"
  leads: status=new  payload={"intent":"booking_request","missingFields":["name","service","date","partySize"]}
  outbound: "Para poder ayudarte mejor, me podrías indicar tu nombre, qué servicio te interes…"
  events:   lead.created lead.created:341e2f62-…
  ```
  Field extraction itself is unit-tested: `packages/core/src/leads.test.ts` (9 tests).

## T-06 — No auto-reply while a person owns the conversation

**Definition.** Once the conversation is `handoff_requested` or `human_owned`,
inbound messages are persisted but never answered automatically.

- **Status:** PROVEN — **operator-gated: no**
- **Reproduce:**
  ```
  DATABASE_URL_TEST=…/automation_test pnpm --filter @ab/api test
  ✓ test/pipeline.integration.test.ts (3 tests)   ← includes T-06
  ```

## T-07 — AI resumes only after an authorized release

**Definition.** After a human releases the conversation back to the assistant,
the next inbound message is answered again; nothing resumes without that action.

- **Status:** PROVEN — **operator-gated: no**
- **Reproduce:** same test as T-06 — it takes the conversation over, asserts no
  reply, releases, and asserts the reply returns:
  `pipeline.integration.test.ts` → "T-06: no auto reply while a person owns the
  conversation". Live: take over in the UI, simulate an inbound (no new outbound
  row), release, simulate again (new outbound row).

## T-08 — Duplicate webhook → one message row, one reply

**Definition.** Meta redelivering the same `provider_id` must not create a
second message or a second reply.

- **Status:** PROVEN — **operator-gated: no**
- **Reproduce:**
  ```
  DATABASE_URL_TEST=… pnpm --filter @ab/api test   # inbox + pipeline suites
  pnpm simulate:inbound "¿Hay Wi-Fi?" --id wamid.SIM.DUPTEST   # twice → 1 row
  ```
  Guards: partial unique index `messages_provider_id_unique … WHERE provider_id
  IS NOT NULL`, `ON CONFLICT DO NOTHING` in ingest, and the processor's claim
  (`inbox.integration.test.ts`: concurrent double-entry → exactly one reply).

## T-09 — Provider failure recorded, retried safely, surfaced

**Definition.** When WhatsApp rejects a send, the failure is recorded (message
`failed` + error code), retried only when the provider says it is retryable, and
surfaced to the operator — never silently dropped.

- **Status:** PROVEN for record/retry/surface — the **real** provider response is
  **operator-gated: yes** (real token)
- **Reproduce:**
  ```
  pnpm simulate:inbound "¿Hay estacionamiento?"   # placeholder token → real 401
  → messages.status='failed', events payload errorCode="401:190"
  → API log: [ALERT] reply.failed: outbound send failed
  → Panel stat "Mensajes fallidos"
  ```
  Retry policy is unit-tested: `packages/whatsapp/src/client.test.ts` (429/5xx →
  `retryable`, 400/401 → not) and `apps/api/test/retry.test.ts` (backoff).

## T-10 — Tenant isolation

**Definition.** A tenant's token can never read or mutate another tenant's
resources: id-scoped routes answer 404/409, lists never leak foreign rows.

- **Status:** PROVEN (permanent suite) — **operator-gated: no**
- **Reproduce:** `DATABASE_URL_TEST=… pnpm --filter @ab/api test`
  → `isolation.integration.test.ts` (4 tests) +
  `tenant-scope.convention.test.ts` (4 tests, fails the build on an unscoped query).

## T-11 — Exactly one published config per tenant

**Definition.** Concurrent publishes must leave a single `published` row, with
no 500s; the later publish wins.

- **Status:** PROVEN (concurrency test) — **operator-gated: no**
- **Reproduce:** `DATABASE_URL_TEST=… pnpm --filter @ab/api test`
  → `config-publish.integration.test.ts`: two parallel `POST /settings/publish`
  → both 200, `count(published) = 1`. Removing the `FOR UPDATE` tenant lock makes
  this test fail with the partial-unique-index 500 (verified during the pass).

## T-12 — No secrets or PII in logs

**Definition.** Logs never contain tokens, passwords, app secrets or a full
customer phone number.

- **Status:** PROVEN — **operator-gated: no** (log shipping is separate, H4)
- **Reproduce:** `DATABASE_URL_TEST=… pnpm --filter @ab/api test`
  → `log-redaction.integration.test.ts`: sends a signed webhook + a login with a
  known password, captures the log stream, asserts none of them appear.

## T-13 — 24-hour messaging window

**Definition.** No free-form reply is attempted more than 24h after the
customer's last message; the staff is told up front instead of receiving Meta's
rejection afterwards. Automated replies are in-window by construction.

- **Status:** IMPLEMENTED + tested (guard); **Meta's actual response for an
  out-of-window automated reply is operator-gated: yes**
- **Reproduce:** `DATABASE_URL_TEST=… pnpm --filter @ab/api test`
  → `service-window.integration.test.ts`: 25h-old inbound → `409
  outside_service_window` with the bilingual explanation and **zero** outbound
  rows; fresh inbound → send succeeds. ADR-002 addendum documents the accepted
  sweeper-after-24h case (it fails at Meta and is recorded as `reply.failed`).

## T-14 — Data export and deletion

**Definition.** The business owner can export everything the tenant owns and
delete it all with a typed confirmation; retention prunes old messages/events.

- **Status:** PROVEN — **operator-gated: no**
- **Reproduce:**
  ```
  GET  /api/tenant/export  → streamed JSON (tenant, config, knowledge, contacts,
                             conversations, leads, messages)
  DELETE /api/tenant/data {"confirm":"<slug>"} → 200 + counts; wrong slug → 400
  pnpm --filter @ab/api exec tsx scripts/retention.ts
  → deletes messages/events past retentionDays + writes a retention.run audit row
  ```
  Docs: `docs/security/privacy.md`, `docs/security/data-inventory.md`.

---

## Summary

| Status | IDs |
|---|---|
| PROVEN | T-04, T-05 (software), T-06, T-07, T-08, T-09 (record/retry/surface), T-10, T-11, T-12, T-14 |
| PARTIAL | T-02, T-03 (offline proven, real model pending) |
| IMPLEMENTED, external half pending | T-13 (Meta's response), T-09 (real provider response) |
| UNVERIFIED | T-01 |

**Operator-gated:** T-01, T-02, T-03, T-09 (real response), T-13 (Meta's
response). Everything else can be closed by running the commands above.
