# Multi-tenant foundation, sign-up and WhatsApp onboarding — plan

> **Status:** approved plan, revision 4. Issues #319–#326 created; no PRs open.
> Per-issue development plans and the adversarial review live in
> [`README.md`](README.md) in this folder.
> **Date:** 2027-01-02
> **Base:** `main` at `2338831` (synced)
> **Branch:** `arena/cc4ece05-asistente`

## 1. Purpose

Cover four requests:

1. Make the system multi-tenant capable (multiple businesses on one
   infrastructure).
2. Create a sign-up flow with visible progress for new business owners.
3. Add an onboarding step where a new owner connects their WhatsApp Business
   number.
4. Evaluate the pasted provisioning specification (resumable state machine, Meta
   Graph API, telephony SMS webhook, encryption, guardrails) and integrate it
   coherently with this repository.

The plan respects the repository rules: one issue per PR, scope lock, i18n
ES/EN parity, tenant isolation, PII-free logs, no secrets, no changes to the
legacy root app (`src/`), and `pnpm verify` as the acceptance gate.

## 2. Current state (evidence)

| Area | What exists | Key files |
|---|---|---|
| Tenancy | `tenants` (id, name, slug unique, default_timezone, onboarding_completed_at) | `packages/database/src/schema.ts:59` |
| Channel | `tenant_channels` (tenant_id, provider, phone_number_id **unique**, display_name, access_token_ref, is_active) | `schema.ts:70` |
| Inbound routing | tenant resolved from `tenant_channels.phone_number_id` | `apps/api/src/services/inbound-ingest.ts:117` |
| WhatsApp webhook | Meta HMAC verification, durable inbox, sweeper | `apps/api/src/routes/webhook.ts`, `docs/architecture/adr-002-inbox-durability.md` |
| Users/roles | `role` owner/staff; `platform_role` admin/legal; `must_change_password`; email unique | `schema.ts:329`, `apps/api/src/routes/auth.ts` |
| Platform auth | `requirePlatformUser` requires `users.tenantId == auth.tenantId` | `apps/api/src/routes/legal.ts:30` |
| Onboarding | 7-step wizard, derived progress, `onboarding_completed_at` gate, completion requires a published config | `apps/dashboard/lib/onboarding-progress.ts`, `apps/dashboard/middleware.ts`, `apps/api/src/routes/api.ts:407` |
| WhatsApp connection | **Concierge-managed, never simulated.** Settings copy says connection is handled by the Wasistant team | `apps/dashboard/components/settings/settings-screen.tsx:219`, `apps/dashboard/lib/i18n/messages/es.json:504` |
| Tenant creation | Demo seed and production CLI `bootstrap-tenant.ts`; **no public sign-up** | `packages/database/src/seed.ts`, `apps/api/scripts/bootstrap-tenant.ts` |
| Graph client | Send text/template, mark-as-read, HMAC; one global token from `WHATSAPP_ACCESS_TOKEN` | `packages/whatsapp/src/client.ts:69` |
| Env | `META_APP_SECRET`, `META_VERIFY_TOKEN`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_API_VERSION`, `SEED_WA_PHONE_NUMBER_ID` | `apps/api/src/env.ts` |
| Telephony | **None.** No Twilio/Telnyx/Vonage, no SMS webhook | — |
| Isolation gates | Route-scoped tenant convention test; integration isolation suite; RLS deferred by ADR-001 | `apps/api/test/tenant-scope.convention.test.ts`, `docs/architecture/adr-001-rls.md` |
| Per-tenant token | `access_token_ref` is written but **never resolved**; deferred as ADR-003 M1 | `docs/architecture/adr-003-deferred-optimizations.md` |

The repository is **logically multi-tenant** (every tenant-owned table has
`tenant_id`, routes scope by `req.auth.tenantId`) but **operationally
single-tenant** (one WABA/token, one channel in practice, concierge-managed
connection, no second-tenant gates beyond tests). This plan makes the second
tenant real.

## 3. What "one global WABA/token" means for multi-tenancy

Meta's Cloud API model: a WABA owns phone numbers; each number has a
`phone_number_id`. A system-user access token with
`whatsapp_business_management` + `whatsapp_business_messaging` can send as any
number in the WABA, and the `phone_number_id` in the call chooses the sender.

Consequences:

- **Shared WABA is a valid multi-tenant model.** Each tenant gets its own
  number under the same WABA; `tenant_channels.phone_number_id` is the isolation
  key. Inbound routing already works this way.
- **Outbound must never trust a client-supplied `phone_number_id`.** The sender
  number and token must be resolved from the tenant's own channel row. This
  becomes a security-checklist item and a test: no route may accept a
  `phoneNumberId` from the body/query and use it without proving ownership.
- **Shared risks.** All tenants share the WABA's quality rating, messaging
  limits, template namespace, and Business Manager. One tenant's policy
  violation can hurt the others; per-tenant billing is not separable.
- **Design seam for the future.** The `wabas` table and per-WABA token
  resolver mean a per-tenant WABA/token can be introduced later without a
  data-model rewrite (see §3.1). Per-tenant WABA requires Meta Embedded Signup /
  a BSP flow and is explicitly out of scope for now.
- **Blast radius.** A leaked shared token can send as every tenant. The resolver
  caches per channel, logs only channel ids, and the token is read from
  environment/secret files, never from the database in plaintext.

### 3.1 Multi-WABA migration path

Starting with one WABA is the right call; the schema must make the WABA a
first-class entity so the migration later is additive, not a rewrite.

- **`wabas` table (introduced with one row):** `id`, `meta_waba_id` unique,
  `access_token_ref`, `verified_name`, `status`, `subscribed_at`, `created_at`.
  `tenant_channels.waba_id` is a FK to it. The seed row points at
  `META_WABA_ID` / `META_SYSTEM_USER_TOKEN` (or `WHATSAPP_ACCESS_TOKEN`).
- **Token resolution is per WABA:** `AccessTokenResolver.resolve({ wabaId })`
  reads `wabas.access_token_ref`; the channel's `access_token_ref` remains the
  per-channel override. A system-user token with access to several WABAs can be
  shared; per-WABA tokens are supported without a schema change.
- **Subscription is per WABA:** `wabas.subscribed_at` tracks the idempotent
  `POST /{waba_id}/subscribed_apps`; provisioning ensures the row's WABA, not a
  global constant.
- **Graph client is WABA-scoped:** provisioning methods take `wabaId` (from the
  channel's `wabas` row) instead of reading env directly.
- **Migration later:** create a new `wabas` row (platform-owned WABA or a
  tenant-owned WABA via Meta Embedded Signup/BSP), then provision numbers under
  it. Existing numbers do **not** move cheaply: a number belongs to one WABA,
  and Meta caps register/deregister at 10 requests per 72 hours. A tenant that
  needs its own WABA should get a **new number**; moving an existing active
  number is a planned, rate-limited operation, not a simple update.
- **When it makes sense:** high-volume tenants needing independent messaging
  limits, private templates/branding, compliance or data-residency requirements,
  or risk isolation from a shared quality rating.

## 4. Spec-vs-repo reconciliation

| Spec statement | Verdict | Adaptation |
|---|---|---|
| Add a `tenants` table with provisioning fields | **Reject duplication** | `tenants` already exists. Provisioning belongs on `tenant_channels`, the routing anchor that inbound webhooks and health already use. `tenants` gets account status only. |
| `system_prompt`, `knowledge_base_id` on tenant | **Already covered** | `config_versions.config` (assistant tone, business, modules) + `knowledge_items`. No new columns. |
| `e164_phone`, `country_code`, `national_number`, `provider_number_sid` | Accept | Add to `tenant_channels` (provider fields are future-Twilio). |
| `waba_id`, `phone_number_id` unique, `two_step_pin` encrypted, `last_error` | Accept | `phone_number_id` unique index already exists. `waba_id` becomes a FK to a new `wabas` table; the rest go to `tenant_channels`. |
| `verification_code`, `code_requested_at` | Accept | Encrypted/transient columns; needed for the future SMS webhook and for resumability/expiry. |
| `POST /admin/tenants` | Accept, with guard | Platform-role guarded (`admin` / new `product_owner`), not a tenant-owner route. |
| `POST /webhooks/telephony/sms` | **Defer implementation** | Twilio is future. Define the provider port and manual code entry now; implement the webhook with the Twilio adapter later. |
| `POST https://facebook.com{API_VERSION}/...` | **Fix** | Base URL is `https://graph.facebook.com/{version}`. |
| `/request_code` with `code_method: SMS` | Accept | Also support `VOICE` later. |
| `/register` with `pin` | **Incomplete** | The PIN must first be set with `POST /{phone_number_id}/two_step_verification` (or the owner's existing PIN supplied). The spec omits this step. |
| Meta error `133016` halt | Accept | Explicit non-retryable code in the provisioning service. |
| `META_GRAPH_VERSION`, `META_SYSTEM_USER_TOKEN`, `META_WABA_ID` env | Accept partially | Reuse `WHATSAPP_API_VERSION` as the single Graph version (a second version variable creates drift). Add `META_SYSTEM_USER_TOKEN` (fallback to `WHATSAPP_ACCESS_TOKEN`) and `META_WABA_ID`. |
| Buy a number automatically | **Defer** | Owners connect their own number now; purchasing is future. |
| Single global WABA/token | **Accept for now** | One WABA with many `phone_number_id`s is valid. Per-tenant WABA/token remains the ADR-003 M1 follow-up. |

## 5. Locked decisions (revision 2)

- **Telephony:** target Twilio eventually, pluggable provider port. No Twilio
  work in the first issues.
- **Tenant creation:** public self-service sign-up **and** internal
  platform-admin/concierge creation, feeding the same service.
- **Number source:** owner connects their own WhatsApp Business number now;
  automatic purchasing is future.
- **Dashboard:** both a new onboarding step and a real Settings → WhatsApp
  status screen. Onboarding completion stays **non-blocking** (published config
  is the gate); WhatsApp status is visible to the owner and to privileged
  platform roles.
- **Product owner:** a new `product_owner` platform role with high-assurance
  controls. **Exactly one active product owner** is allowed; `admin` is a
  separate break-glass role provisioned out-of-band; `legal` stays legal-only.
- **RLS:** implement row-level security **now**, with a `withTenant()` helper
  and a security checklist. ADR-001 is superseded by ADR-006.
- **Email:** Resend is the provider. Sign-up requires email verification before
  login; invites use the same sender.
- **WABA:** start with one shared WABA, but model `wabas` as a first-class
  table with per-WABA tokens and subscription state so multiple WABAs can be
  introduced later without a rewrite.
- **Privileged reach (this phase):** product owner can see owner emails and
  aggregate counts, create tenants, invite users, assign tenant `owner`/`staff`
  roles, suspend/activate tenants, and retry provisioning. Password reset and
  impersonation are **not** in this phase. Reading customer messages, contacts,
  and leads is **never** allowed through platform endpoints.

## 6. Target design

### 6.1 Data model (migration `0011_*.sql`)

Enums:

- `tenant_status` = `pending`, `active`, `suspended` (existing rows backfilled
  `active`).
- `channel_provisioning_status` = `not_started`, `pending`, `number_purchased`,
  `meta_added`, `code_requested`, `verified`, `active`, `failed`, `manual`,
  `disabled`.
- `platform_role` gains `product_owner`.

`tenants` additions:

- `status tenant_status NOT NULL DEFAULT 'pending'`
- `status_updated_at timestamp`
- `signup_source text` (`self_signup` | `admin` | `seed` | `bootstrap`)
- `email_verified_at timestamp` (tenant-level convenience; the authoritative
  value is the owner user's `email_verified_at`).

`wabas` (new):

- `id uuid PK`, `meta_waba_id text NOT NULL UNIQUE`, `access_token_ref text`,
  `verified_name text`, `status text NOT NULL DEFAULT 'active'`,
  `subscribed_at timestamp`, `created_at`.
- Seeded with one row from `META_WABA_ID` / `META_SYSTEM_USER_TOKEN`
  (falling back to `WHATSAPP_ACCESS_TOKEN`). `tenant_channels.waba_id` is a FK
  to this row; existing channels backfilled to it.

`tenant_channels` additions:

- `provisioning_status channel_provisioning_status NOT NULL DEFAULT 'not_started'`
- `provisioning_last_error text` (sanitized: code + message, never phone/PIN/OTP)
- `provisioning_updated_at timestamp`
- `e164_phone text`, `country_code varchar(3)`, `national_number text`
- `provider_number_sid text` (future Twilio)
- `waba_id uuid REFERENCES wabas(id)`, `verified_name text`
- `two_step_pin_encrypted text`
- `verification_code_encrypted text`
- `code_requested_at timestamp`
- `code_attempts integer NOT NULL DEFAULT 0`
- Indexes: `(provisioning_status)`, `(e164_phone)` for the future SMS webhook,
  existing unique `phone_number_id`.
- Backfill: existing channels with `is_active = true` → `manual`; others →
  `not_started`.

`users` additions:

- `email_verified_at timestamp`
- `email_verification_code_hash text` (hashed, never plaintext)
- `email_verification_expires_at timestamp`
- `email_verification_sent_at timestamp`
- `email_verification_attempts integer NOT NULL DEFAULT 0`
- `security_stamp text NOT NULL DEFAULT gen_random_uuid()` — carried in the
  JWT; any password change, role change, suspension, or deactivation
  regenerates it and invalidates every existing session immediately.
- Partial unique index enforcing **one active product owner**:
  `CREATE UNIQUE INDEX users_one_active_product_owner ON users ((platform_role))
   WHERE platform_role = 'product_owner' AND is_active = true;`

`user_invites` (new):

- id, tenant_id FK cascade, email, role (`owner`|`staff`), token_hash unique,
  expires_at, created_by (user id), accepted_at, created_at.
- Single-use; token is random 32 bytes, stored only as a SHA-256 hash.

Provisioning history reuses `audit_logs` (`entity_type = 'tenant_channel'`).

### 6.2 RLS and database security (do it now)

Goal: a missed `tenant_id` filter can never expose another tenant's rows, even
from a new code path or a future service.

- **Helper:** `withTenant(tenantId, fn)` opens a transaction and runs
  `set_config('app.tenant_id', tenantId, true)` before `fn`. `withPlatformAdmin(fn)`
  sets `app.platform_admin = 'true'` for platform endpoints.
- **Policies:** enable and **force** RLS on every tenant-owned table
  (`tenants`, `tenant_channels`, `config_versions`, `tenant_modules`,
  `knowledge_items`, `catalog_items`, `contacts`, `conversations`, `messages`,
  `leads`, `handoffs`, `events`, `knowledge_gap_dispositions`, `users`,
  `audit_logs`). Policy shape:
  `USING (tenant_id = current_setting('app.tenant_id', true)::uuid
          OR current_setting('app.platform_admin', true) = 'true')`.
  Global tables (`modules`, `legal_content`, `marketing_inquiries`) are not
  tenant-owned; they get platform-only or public policies as appropriate.
- **Refactor scope:** every tenant-scoped route/service path must run inside
  `withTenant`. The existing route convention test is extended to
  `src/services/`, and a new RLS integration suite runs as a **non-superuser**
  role (`app_user`) so policies are actually enforced. The current suite runs
  as `postgres` (superuser), which bypasses RLS and would prove nothing.
- **Operations:** migrations, seed, backup/restore, and bootstrap scripts run
  as the migration/superuser role (or a `bypassrls` role) so schema work is not
  blocked. The application role never has `bypassrls`.
- **Fail-closed:** a query without tenant context sees zero rows. This is the
  intended behaviour and is covered by tests.
- **ADR:** ADR-006 records the decision and the exact policy shape; ADR-001 is
  marked superseded. ADR-007 records the privileged-role model.

### 6.3 Resumable provisioning state machine

Owner-connected-number flow (now):

```
not_started ──submit number──> pending ──Graph add phone──> meta_added
meta_added ──request_code(SMS)──> code_requested ──verify code──> verified
verified ──set/use PIN + register + subscribe──> active
any non-final state ──error──> failed ──resume from last good state──> …
```

Rules:

- One transaction per transition; `SELECT ... FOR UPDATE` on the channel row.
- Never re-run a step whose effect is already persisted. Before
  `addPhoneNumber`, list the WABA's numbers and match by national number so a
  crash between the Graph call and the DB write cannot create a duplicate.
- `request_code` is rate-limited by Meta: do not re-request inside the cooldown
  recorded from the previous `code_requested_at`.
- `/register` is **never blindly retried**. Network errors: at most one retry
  with backoff. Meta error `133016` and other non-retryable codes: immediate
  `failed`, no retry.
- `subscribed_apps` is idempotent and ensured once per **WABA row**
  (`wabas.subscribed_at`); provisioning never assumes a single global WABA.
- `two_step_pin`: if the number has no 2FA, set it via
  `POST /{phone_number_id}/two_step_verification` and store it encrypted; if
  the owner already has a PIN, collect it in the onboarding step and store it
  encrypted. Never log it.
- `verification_code` is stored only while `code_requested`, encrypted, and
  cleared on verify/expire.
- Manual code entry is rate-limited per channel (5 attempts / 10 minutes) and
  the code expires after 10 minutes.
- Every transition writes a `audit_logs` row and updates
  `provisioning_updated_at`.

Future Twilio path inserts `number_purchased` and the SMS webhook feeds the same
`code_requested → verified` transition; no state-machine rewrite.

### 6.4 API surface

Public (no auth, rate-limited, honeypot where appropriate):

- `POST /api/public/signup` — business name, owner name, email, password,
  timezone?, languages?, locale, consent, honeypot. Creates tenant (`pending`),
  owner user (unverified), draft config, and sends a verification email.
  Returns `{ ok: true }`; the client then logs in.
- `POST /api/public/verify-email` — `{ email, code }` or a clicked token link.
  On success, marks the owner verified and activates the tenant.
- `POST /api/public/resend-verification` — cooldown-guarded.
- `GET /api/public/tenants/slug-available?slug=…` — optional; generic boolean
  only for the exact requested slug.

Authenticated tenant routes:

- `GET /api/onboarding/status` — extend with `whatsapp` provisioning status and a
  derived `signupStep`.
- `GET /api/tenant/channel` — safe channel/provisioning view.
- `POST /api/tenant/channel/start` — `{ e164Phone, verifiedName, twoStepPin? }`.
- `POST /api/tenant/channel/code` — `{ code }` manual OTP entry.
- `POST /api/tenant/channel/resend-code` — cooldown-guarded.
- `POST /api/tenant/channel/retry` — resume a `failed` channel.
- `POST /api/tenant/channel/cancel` — abort a pending attempt.

Platform routes (new `apps/api/src/routes/admin.ts`):

- `GET /api/admin/tenants` — paginated list with tenant status, WhatsApp
  provisioning status, and aggregate counts.
- `GET /api/admin/tenants/:id` — detail: tenant, owner email, channel,
  provisioning status, safe last error.
- `POST /api/admin/tenants` — concierge creation (generates an invite or a
  one-time password).
- `PATCH /api/admin/tenants/:id/status` — `active` | `suspended` | `pending`.
- `POST /api/admin/tenants/:id/provisioning/retry`.
- `POST /api/admin/tenants/:id/invites` — invite a user with `owner`/`staff`.
- `PATCH /api/admin/tenants/:id/users/:userId/role` — assign tenant role.
- `POST /api/admin/tenants/:id/users/:userId/verify-email` — support action.
- All guarded by `requirePlatformRole`; `admin` and `product_owner` allowed,
  `legal` denied. Platform endpoints authorize by user id + claim, **not** by
  `auth.tenantId`.

Webhook:

- `POST /webhooks/telephony/sms` — future. Provider signature verification,
  match channel by destination number where `provisioning_status =
  'code_requested'`, extract `\b(\d{6})\b`, store encrypted, enqueue verify.
  The port and matching helper are designed in the WhatsApp issue; the adapter
  lands with Twilio.

### 6.5 Authentication and privileged roles

- **JWT claims:** add `platformRole` and `security_stamp`. `authenticate`
  verifies the stamp against the users table (one indexed query) so password
  changes, role changes, suspension, and deactivation take effect immediately
  instead of after the 12h token expiry.
- **Role model:**
  - `admin` — break-glass; can assign platform roles; provisioned out-of-band
    (CLI/DB), never self-assigned; multiple allowed.
  - `product_owner` — exactly one active (DB partial unique index); manages
    tenants, invites, tenant roles, suspension, provisioning retries; cannot
    assign platform roles, edit legal content, or read customer conversations.
  - `legal` — legal content only (unchanged).
- **Sensitive actions** (create tenant, invite, assign role, suspend/activate,
  verify email manually) require a recent authentication (`auth_time` within 15
  minutes). Older sessions get `403 reauth_required` and the dashboard prompts
  for the password again. All sensitive actions are audit-logged.
- **Product-owner reach:** owner emails and aggregate counts only. No password
  reset, no impersonation, no message/contact/lead reads in this phase.
- **Suspended tenants:** `authenticate` rejects requests immediately after the
  `security_stamp`/tenant-status check. A suspended tenant's users cannot log
  in; login returns `403 tenant_suspended`.
- **Rate limits:** platform endpoints get a stricter per-IP/per-user limit than
  the global 600/min.

### 6.6 Email delivery and verification (Resend)

- New `packages/email`: `EmailSender` interface, `ResendEmailSender` (fetch),
  `FakeEmailSender` for tests. No database dependency.
- Env: `RESEND_API_KEY` (or `RESEND_API_KEY_FILE`), `EMAIL_FROM`,
  `EMAIL_REPLY_TO` optional. Required in production when sign-up is enabled.
- **Sign-up verification:** 6-digit code, hashed at rest, 30-minute expiry,
  60-second resend cooldown, 5 attempt limit. Login is rejected with
  `403 email_verification_required` until verified. The dashboard shows a
  verification screen with resend. A product owner can trigger a resend or
  mark the email verified (audited) for support cases.
- **Invites:** random single-use token, 72-hour expiry, hashed at rest; the
  invite link sets the password and verifies the email in one step. Role comes
  from the invite, never from the request.
- **Tests:** fake sender captures messages; no live Resend calls in CI.

### 6.7 Dashboard UX

- `/register` public page using the existing `AuthBlock` `register` mode
  (currently unused), plus `/register/verify` and `/register/invited` routes.
  Middleware allow-list and `scripts/check-dashboard-routes.sh` updated.
- **Sign-up progress** is derived, not stored: `account` → `email_verified` →
  `business` → `whatsapp` → `published` → `complete`, computed from
  tenant/user/channel/config state and returned by `/api/onboarding/status`.
- **Onboarding step 8 `whatsapp`:** add to `ONBOARDING_STEPS`, update
  `total: 8`, `onboardingStepIdFromNumber`, `onboardingStepNumber`, i18n ES/EN,
  progress tests, and wizard UI. Status mapping:
  - `active`/`manual` → complete
  - `failed`, `code_requested`, `verified`, `pending` → attention
  - `not_started` → pending
  The step is **non-blocking**: completion still requires a published config.
  It shows real status and actions (start / enter code / retry), never a
  simulated "Connected". The review step explains that WhatsApp is a separate
  milestone.
- **Settings → WhatsApp** replaces the "managed by Wasistant" copy with the
  real channel status, safe last error, and the same actions. Concierge support
  remains the fallback copy when provisioning is not configured.
- **Admin UI** (later issue): `/admin` route group, server-side platform-role
  gate, tenant list/detail, suspend/activate, invite, retry provisioning.
- **Visibility:** `/api/onboarding/status` and the admin list/detail expose
  WhatsApp provisioning status and safe last error. Customer message content is
  never included.

### 6.8 Cross-cutting concerns

- **Encryption:** `packages/core/src/crypto.ts` (AES-256-GCM). Env
  `TENANT_ENCRYPTION_KEY` (min 32 chars; required in production; `*_FILE`
  supported). Encrypt `two_step_pin` and the transient OTP. Add to
  `SENSITIVE_KEYS` placeholder checks. Rotation requires re-provisioning
  channels that stored a PIN.
- **Per-WABA / per-channel token resolution:** `AccessTokenResolver` resolves
  by `wabaId` first (`wabas.access_token_ref`) and then by channel override
  (`tenant_channels.access_token_ref`), reading `env:NAME` / `file:PATH`,
  caching per channel, and falling back to `WHATSAPP_ACCESS_TOKEN` only for the
  legacy single-WABA path. `TenantAwareWaGateway` resolves by `phoneNumberId`
  for replies, owner alerts, and templates. No token is stored in plaintext in
  the database.
- **Health:** `getDashboardHealth` treats a channel as active only when
  `provisioning_status IN ('active','manual') AND is_active`. Add a
  `channel_provisioning` reason.
- **Isolation gates:** extend the convention test to `src/services/`; add RLS
  tests as a non-superuser; add integration tests for signup, channel,
  provisioning, admin, and invite endpoints proving cross-tenant 404/403.
- **PII/logs:** phone numbers appear only as last-4; `provisioning_last_error`
  stores codes/messages only; signup/admin audit details contain no passwords
  or tokens. Update `docs/security/data-inventory.md`.
- **Env/docs:** `.env.example`, `.env.production.example`,
  `docs/deployment/production-deployment.md`, `README.md` gain `META_WABA_ID`,
  `META_SYSTEM_USER_TOKEN`, `TENANT_ENCRYPTION_KEY`, `RESEND_API_KEY`,
  `EMAIL_FROM`, and `TELEPHONY_PROVIDER` (future).
- **Tests without network:** provisioning and email depend on injected
  interfaces; `BuildOverrides` is extended. No live Meta/Resend/Twilio calls in
  CI.
- **Red evidence:** every new gate (service convention test, RLS suite, signup
  rate limit, code rate limit, admin role, isolation) must be seen failing
  before it is accepted.

## 7. Security checklist deliverable

New `docs/security/multi-tenant-security-checklist.md`, reviewed with this plan
and updated by each issue. At minimum:

- **Database:** RLS enabled + forced on all tenant tables; no `bypassrls` for
  the app role; `app.tenant_id` never derived from client input; policies unit
  and integration tested as a non-superuser; migrations/backup run under a
  separate role; `security_stamp` session invalidation tested.
- **Authentication:** password policy; login rate limit; `must_change_password`;
  email verification before first login; sensitive-action re-auth; privileged
  role checks hit the database, not only the JWT; one active product owner.
- **Webhooks:** Meta HMAC over the raw body; future Twilio signature
  verification; replay/clock-skew protection; rate limits; no PII in logs.
- **Tenant isolation:** no client-supplied `phone_number_id`; all queries
  scoped; platform endpoints cannot read customer content; cross-tenant 404/403
  tests; export/delete still tenant-scoped.
- **Secrets:** env/secret files; placeholder rejection in production; rotation
  procedure for `TENANT_ENCRYPTION_KEY`, `JWT_SECRET`, `META_SYSTEM_USER_TOKEN`;
  `pnpm secrets`/gitleaks clean.
- **PII:** data inventory updated; retention; last-4 logging; admin views
  limited to owner contact + aggregates.
- **Supply chain:** `pnpm audit:gate`; dependency allow-list updated.
- **Operations:** suspend/rotate/runbook; backup/restore tested; incident
  response for tenant suspension and session revocation.

## 8. Proposed issues

One issue per PR. The split is by **risk and reviewability**, not by file count.

| # | Proposed title | Labels | Depends on | Scheduling |
|---|---|---|---|---|
| 1 | `[Feature] Multi-tenant foundation: schema, WABA token resolver and email port` | enhancement, area-api | — | Ready |
| 2 | `[Feature] Enforce row-level security for tenant data` | enhancement, area-api, priority-high | 1 | Ready |
| 3 | `[Feature] Public sign-up, email verification and progress` | enhancement, area-api, area-dashboard | 1, 2 | Ready |
| 4 | `[Feature] Product owner role, platform admin API and invites` | enhancement, area-api, priority-high | 1, 2, 3 | Ready |
| 5 | `[Feature] WhatsApp onboarding step and Settings connection status` | enhancement, area-api, area-dashboard | 1, 2, 3 | Ready |
| 6 | `[Feature] Product owner admin UI for tenant management` | enhancement, area-dashboard | 4 | Ready |
| 7 | `[Feature] Twilio telephony provider, SMS webhook and number purchasing` | enhancement, area-api | 5 | Future / parking |
| 8 | `[Feature] Multi-WABA support via Meta Embedded Signup` | enhancement, area-api | 1, 5 | Future / parking |

**Created 2027-01-02:** issues #319–#324 are in milestone **#9 “Multi-tenant &
WhatsApp onboarding”**; issues #325–#326 are in milestone **#3 “Parqueado —
revisar con datos reales”**. No PRs have been opened.

**Per-issue development plans (2027-01-02):** each non-parked issue has a
detailed plan in this folder, and
[`adversarial-review.md`](adversarial-review.md) records the adversarial review
(61 findings across the umbrella and per-issue reviews, verdict: approved).

| Issue | Plan |
|---|---|
| #319 | [319-multi-tenant-foundation.md](319-multi-tenant-foundation.md) |
| #320 | [320-rls-hardening.md](320-rls-hardening.md) |
| #321 | [321-signup-email-verification.md](321-signup-email-verification.md) |
| #322 | [322-product-owner-admin-api.md](322-product-owner-admin-api.md) |
| #323 | [323-whatsapp-onboarding.md](323-whatsapp-onboarding.md) |
| #324 | [324-admin-ui.md](324-admin-ui.md) |

### Issue 1 — Multi-tenant foundation: schema, token resolver, email port

**Why first:** everything else needs the schema and the token seam. It contains
no auth/RLS behaviour change, so it is safe to review and roll back.

**Acceptance criteria**

- [ ] Migration `0011`: `wabas` table (seeded from env), tenant status, channel
      provisioning columns and `waba_id` FK, `platform_role.product_owner`,
      user email-verification fields, `security_stamp`, `user_invites`,
      one-active-product-owner index; existing rows backfilled to the seed WABA.
- [ ] `AccessTokenResolver` resolves per WABA (`wabas.access_token_ref`) then
      per channel, with env fallback; tenant-aware WhatsApp gateway uses it for
      replies and owner alerts.
- [ ] `packages/email` port + Resend adapter + fake; env documented.
- [ ] Health maps provisioning status; no fake "active".
- [ ] Service-layer tenant-scope convention test added and seen failing.
- [ ] Docs/env/data inventory updated; ADR-006/007 drafted.

**Non-goals:** RLS policies, sign-up flow, provisioning pipeline, admin API,
Twilio.

### Issue 2 — RLS hardening

**Why separate:** this is the highest-risk change (a missed path breaks the app
or, worse, fails open). It deserves its own review, its own red/green evidence,
and its own rollback.

**Acceptance criteria**

- [ ] `withTenant()` / `withPlatformAdmin()` helpers; every tenant-scoped route
      and service path wrapped; inventory of covered paths recorded.
- [ ] RLS enabled + forced on all tenant-owned tables; policies use
      `current_setting('app.tenant_id')` / `app.platform_admin`.
- [ ] Non-superuser `app_user` test role; RLS integration suite proves a
      missing tenant context returns zero rows and cross-tenant access fails.
- [ ] Migrations/seed/backup run under a role that can manage schema; app role
      cannot bypass RLS.
- [ ] ADR-001 superseded; ADR-006 accepted; security checklist updated.
- [ ] Existing isolation and E2E suites green under the new context model.

**Non-goals:** product-owner API, sign-up, WhatsApp provisioning, admin UI.

### Issue 3 — Sign-up, email verification and progress

**Why here:** depends on Issue 1 schema and email port; does not need RLS to be
reviewed in parallel, but should land after Issue 2 so the public write path is
covered by RLS.

**Acceptance criteria**

- [ ] `POST /api/public/signup` with zod validation, per-IP rate limit,
      honeypot, password policy, unique email/slug handling, PII-free audit.
- [ ] Email verification before login (`403 email_verification_required`),
      resend cooldown, attempt limit, expiry; product-owner support actions.
- [ ] `GET /api/onboarding/status` returns derived `signupStep` and WhatsApp
      status; progress is derived, not stored.
- [ ] `/register`, `/register/verify` pages + dashboard proxy; middleware and
      `check-dashboard-routes.sh` updated.
- [ ] Sign-up creates tenant (`pending`), unverified owner, draft config.
- [ ] Integration tests: duplicate email/slug, rate limit, verification,
      cross-tenant isolation, signup → login → onboarding gate.

**Non-goals:** invites (Issue 4), team management, plans/billing.

### Issue 4 — Product-owner platform auth, admin API and invites

**Why here:** needs Issue 1 (roles/schema), Issue 2 (RLS for platform access),
and Issue 3 (email for invites).

**Acceptance criteria**

- [ ] JWT carries `platformRole` + `security_stamp`; `authenticate` validates the
      stamp; password/role/suspension changes invalidate sessions.
- [ ] `requirePlatformRole` with a permission matrix; `admin`/`product_owner`
      allowed, `legal` denied; one active product owner enforced by the DB and
      by the API.
- [ ] Admin endpoints from §6.4, including tenant creation, invites, role
      assignment, suspend/activate, email verify/resend, provisioning retry.
- [ ] Sensitive actions require recent re-auth and are audit-logged.
- [ ] Platform endpoints cannot read customer messages/contacts/leads; tests
      prove it.
- [ ] Invite flow: hashed single-use token, expiry, role from invite, password
      set on acceptance.
- [ ] Integration tests: 403 for tenant users, 404 across tenants, role
      escalation rejected, single-owner invariant, suspended tenant login
      rejected.

**Non-goals:** admin UI, password reset, impersonation, legal editor.

### Issue 5 — WhatsApp onboarding step and Settings status

**Acceptance criteria**

- [ ] Graph client methods: `addPhoneNumber`, `requestCode`, `verifyCode`,
      `register`, `ensureSubscribedApps`, `setTwoStepVerification`, and a
      number-list lookup for idempotent recovery.
- [ ] Resumable provisioning service per §6.3; manual code entry with expiry
      and attempt limits; `133016` halts; `/register` retried at most once.
- [ ] `TENANT_ENCRYPTION_KEY` encrypts PIN/OTP; no plaintext in logs/DB.
- [ ] Onboarding step 8 `whatsapp` (i18n ES/EN, progress math, tests) and
      Settings → WhatsApp status/actions; no fake "Connected"; completion
      remains non-blocking.
- [ ] Health and admin views expose real provisioning status.
- [ ] Unit + integration tests with a fake Graph client; red evidence for the
      retry cap and code rate limit.

**Non-goals:** Twilio SMS webhook, number purchasing, voice fallback, per-tenant
WABA.

### Issue 6 — Product-owner admin UI

**Acceptance criteria**

- [ ] `/admin` route group with server-side platform-role gate.
- [ ] Tenant list with status/filter/pagination; tenant detail with channel
      provisioning status, owner email, aggregate counts, and safe last error.
- [ ] Suspend/activate, invite, assign role, resend/verify email, retry
      provisioning — wired to the API with confirm dialogs and audit.
- [ ] i18n ES/EN parity, E2E smoke, accessibility (focus, labels, roles).

**Non-goals:** impersonation, password reset, billing, legal editor, tenant
creation from the UI (API exists; UI can be a later iteration).

### Issue 7 — Future: Twilio telephony provider, SMS webhook, number purchasing

**Acceptance criteria**

- [ ] `TelephonyProvider` port implemented by a Twilio adapter (buy SMS-capable
      number, set inbound SMS webhook, signature verification, voice fallback).
- [ ] `POST /webhooks/telephony/sms` verifies the provider signature, matches
      the `code_requested` channel by destination, extracts the 6-digit code,
      and drives the existing state machine.
- [ ] Number purchasing path (`number_purchased`) with cost guardrails and
      idempotency.
- [ ] Tests use a fake provider; no live calls in CI.

**Non-goals:** per-tenant WABA, multi-provider abstraction beyond the port.

### Issue 8 — Future: multi-WABA / Meta Embedded Signup

**Why later:** requires a Meta Business Solution Provider setup, app review for
Embedded Signup permissions, per-WABA OAuth consent, and a cost/verification
decision per tenant. The Issue 1 schema and Issue 5 WABA-scoped provisioning
make it additive.

**Acceptance criteria**

- [ ] `wabas` rows can be created for tenant-owned WABAs (encrypted token ref,
      verified name, status) and assigned to a tenant/channel.
- [ ] Embedded Signup / OAuth flow collects customer consent and stores the
      WABA + token with the least privilege needed.
- [ ] Provisioning, `subscribed_apps`, templates, and health are WABA-scoped;
      the app subscription is ensured per WABA.
- [ ] A tenant can be moved to its own WABA only with a new number or a
      planned, rate-limited number migration; the limitation is documented.
- [ ] Tests use fake OAuth/Graph flows; no live Meta calls in CI.

**Non-goals:** number porting without cost/limits, multi-BSP abstraction,
per-tenant billing.

## 9. Dependency order

```
Issue 1 (foundation, includes wabas table)
   └──> Issue 2 (RLS)
          └──> Issue 3 (sign-up + email)
                 ├──> Issue 5 (WhatsApp onboarding/settings, WABA-scoped)
                 │      ├──> Issue 7 (Twilio, future)
                 │      └──> Issue 8 (multi-WABA / Embedded Signup, future)
                 └──> Issue 4 (platform auth/admin/invites)
                        └──> Issue 6 (admin UI)
```

Recommended sequence for a solo maintainer:

1. **Issue 1** — foundation.
2. **Issue 2** — RLS, before any new tenant write path lands.
3. **Issue 3** — public sign-up, RLS-covered.
4. **Issue 5** — WhatsApp onboarding; delivers the provisioning pipeline and the
   owner-facing connection flow (the core product asks).
5. **Issue 4** — product-owner auth/admin/invites.
6. **Issue 6** — admin UI after Issue 4.

Issues 4 and 5 are independent after Issue 3 and can run in parallel with two
workstreams; with one maintainer, Issue 5 first delivers the core asks. Issue 2
and Issue 3 can also be developed in parallel, but Issue 2 must merge first so
the public sign-up path is RLS-covered. Issues 7 and 8 are parking-lot future
work, triggered by volume, compliance, or per-tenant WABA needs.

**Why not one big Issue 1?** Splitting by risk is more secure and more reliable:
- The schema/token change is mechanical and reversible.
- RLS is a behaviour change with a fail-closed failure mode; isolating it makes
  the red/green evidence and rollback tractable.
- Platform auth is a security boundary with its own threat model; mixing it
  with RLS makes review harder, not easier.
If the maintainer prefers fewer PRs, the safest merge is **Issue 1 + Issue 2**
(schema + RLS together); platform auth should stay separate.

## 10. Risks and open questions (revision 3)

1. **RLS refactor completeness.** A missed `withTenant` breaks a path at runtime.
   Mitigation: service convention test, RLS suite as non-superuser, full
   integration + E2E, and a documented path inventory. Residual risk accepted
   only with CI green.
2. **Shared WABA.** Quality rating, limits, and templates are shared. The
   `wabas` table, per-WABA token resolver, and WABA-scoped provisioning make a
   future move additive; Issue 8 covers Embedded Signup. Moving an existing
   active number between WABAs is rate-limited by Meta, so a tenant that needs
   its own WABA should be provisioned a new number.
3. **Email deliverability.** Resend requires domain authentication and templates;
   until then sign-up cannot verify emails. A `null`/fake sender is dev-only and
   must never be production.
4. **Single product owner.** If that account is lost, an `admin` break-glass
   (out-of-band) must reassign it. The partial unique index makes the invariant
   explicit; the recovery path must be documented.
5. **Two-step PIN UX.** Setting a PIN may fail when 2FA is already enabled; the
   flow must collect the owner's existing PIN and handle the Graph error.
6. **Manual OTP.** Secure with rate limits, but worse UX than automatic SMS
   capture; confirm it is acceptable for the first release.
7. **Onboarding completion.** Non-blocking by decision; the review step and the
   admin views must make the WhatsApp milestone visible without blocking.
8. **Sandbox limits.** Meta/Resend/Twilio are unreachable from the sandbox; all
   external calls use fakes and CI must not claim live verification.

## 11. Adversarial self-review (revision 3)

| # | Finding | Disposition |
|---|---|---|
| 1 | Spec's `tenants`-table provisioning fields duplicate `tenant_channels` | Fixed: provisioning on the channel; `tenants` gets account status |
| 2 | Spec base URL `facebook.com{API_VERSION}` is wrong | Fixed: `graph.facebook.com/{version}` |
| 3 | Spec omits the two-step-verification set step before `/register` | Fixed: `setTwoStepVerification` + owner-PIN fallback |
| 4 | Spec assumes SMS webhook and number purchase, which are deferred | Fixed: manual code entry now; provider port + webhook in Issue 7 |
| 5 | `META_GRAPH_VERSION` would duplicate `WHATSAPP_API_VERSION` | Fixed: reuse the existing variable |
| 6 | Platform roles are tenant-scoped; product owner needs cross-tenant reach | Fixed: platform endpoints authorize by user id + claim, not `auth.tenantId` |
| 7 | Public sign-up is an open write path | Fixed: rate limit, honeypot, password policy, email verification |
| 8 | Manual OTP brute force | Fixed: per-channel attempt limit + expiry |
| 9 | `/register` blind retry can burn Meta's 72h budget | Fixed: non-retryable codes halt; one retry with backoff |
| 10 | Crash between Graph call and DB write can duplicate a number | Fixed: list-and-match before add; row locks; resumability |
| 11 | Health could report "active" before registration | Fixed: health reads `provisioning_status` |
| 12 | Onboarding total is hard-coded as 7 | Fixed: step 8 with i18n/progress/test updates |
| 13 | RLS trigger reached but not scheduled | Fixed: Issue 2 does RLS now; ADR-006 supersedes ADR-001 |
| 14 | Product-owner API is a new public surface | Fixed: platform-role guard, recent re-auth, audit, isolation tests |
| 15 | New secrets/PII (PIN, OTP, business phone, invites) | Fixed: encryption, hashing, PII-free logs, data-inventory update |
| 16 | External APIs untestable in sandbox | Fixed: injected fakes; no live verification claims |
| 17 | 12h JWT survives password/role/suspension changes | Fixed: `security_stamp` carried in the JWT and checked per request |
| 18 | One product owner is a single point of failure | Accepted with break-glass `admin` + documented recovery |
| 19 | Product owner could read customer content through a new endpoint | Fixed: platform endpoints expose owner contact + aggregates only; tests enforce it |
| 20 | Shared WABA couples tenant reputation | Accepted for v1; `wabas` table + per-WABA token/provisioning seam now; Issue 8 Embedded Signup later |

## 12. Review protocol

1. The reviewer attacks §6–§10 for coherence with the repository and the user's
   decisions.
2. Every finding is classified: **in-scope defect** (plan amended),
   **deferred** (follow-up issue), or **rejected** (rationale).
3. The plan is revised and re-reviewed until no in-scope defects remain.
4. Only then are the GitHub issues created from §8, one issue per PR, with
   acceptance criteria and non-goals copied verbatim.
