# Adversarial review — Multi-tenant & WhatsApp onboarding plans

**Plans reviewed:** `00-plan.md` and the per-issue plans for #319–#324
**Date:** 2027-01-02
**Base:** `main` at `2338831`
**Type:** pre-implementation adversarial review (schema, security, isolation,
auth, external APIs, scope)
**Verdict:** **Approved for implementation after the corrections recorded here.**

---

## Findings y disposiciones

| ID | Severity | Finding | Disposición | Ajuste en el plan |
|---|---|---|---|---|
| MT-1 | **Major** | The pasted spec creates a parallel `tenants` provisioning table, duplicating `tenant_channels`. | **Fixed** | Provisioning lives on `tenant_channels`; `tenants` gets account status only. |
| MT-2 | **Major** | Spec base URL `https://facebook.com{API_VERSION}` is wrong. | **Fixed** | `https://graph.facebook.com/{version}`. |
| MT-3 | **Major** | Spec `/register` with `pin` omits the two-step-verification set step. | **Fixed** | `setTwoStepVerification` + owner-PIN fallback in #323. |
| MT-4 | **Major** | Spec assumes SMS webhook and number purchase, which are deferred. | **Fixed** | Manual OTP now; provider port + webhook in #325. |
| MT-5 | **Major** | `META_GRAPH_VERSION` would duplicate `WHATSAPP_API_VERSION`. | **Fixed** | Reuse the existing variable; add `META_WABA_ID` / `META_SYSTEM_USER_TOKEN`. |
| MT-6 | **Major** | Platform roles are tenant-scoped; product owner needs cross-tenant reach. | **Fixed** | Platform endpoints authorize by user id + claim, not `auth.tenantId`. |
| MT-7 | **Major** | Public sign-up is an open write path. | **Fixed** | Rate limit, honeypot, password policy, email verification before login. |
| MT-8 | **Major** | Manual OTP brute force. | **Fixed** | Per-channel attempt limit (5/10 min) + code expiry (10 min). |
| MT-9 | **Major** | `/register` blind retry can burn Meta's 72h register/deregister budget. | **Fixed** | `133016` and non-retryable codes halt; one retry with backoff. |
| MT-10 | **Major** | Crash between Graph call and DB write can duplicate a number. | **Fixed** | List-and-match before add; row locks; status resumability. |
| MT-11 | **Major** | Health could report "active" before registration. | **Fixed** | Health reads `provisioning_status IN ('active','manual') AND is_active`. |
| MT-12 | **Major** | Onboarding total is hard-coded as 7 in several places. | **Fixed** | Step 8 added with i18n/progress/test updates. |
| MT-13 | **Major** | RLS trigger reached but not scheduled. | **Fixed** | #320 enables + forces RLS; ADR-006 supersedes ADR-001. |
| MT-14 | **Major** | Product-owner API is a new public surface. | **Fixed** | Platform-role guard, recent re-auth, audit, isolation tests. |
| MT-15 | **Major** | New secrets/PII (PIN, OTP, business phone, invites). | **Fixed** | Encryption/hashing, PII-free logs, data-inventory update. |
| MT-16 | **Major** | 12h JWT survives password/role/suspension changes. | **Fixed** | `security_stamp` in the JWT, validated per request. |
| MT-17 | **Major** | The integration suite runs as `postgres` (superuser), which bypasses RLS. | **Fixed** | #320 adds a non-superuser `app_user` RLS suite. |
| MT-18 | **Minor** | A SQL migration cannot read env, so it cannot seed the shared `wabas` row. | **Fixed** | `waba_id` is a nullable FK; `ensureSharedWaba()` upserts at boot/seed/bootstrap. |
| MT-19 | **Minor** | Product owner could read customer content through a new endpoint. | **Fixed** | Platform endpoints expose owner contact + aggregates only; negative tests. |
| MT-20 | **Minor** | One product owner is a single point of failure. | **Accepted** | `admin` break-glass + documented recovery. |
| MT-21 | **Minor** | Shared WABA couples tenant reputation. | **Accepted for v1** | `wabas` table + per-WABA token/provisioning seam; #326 later. |
| MT-22 | **Minor** | Email deliverability requires Resend domain authentication. | **Accepted / documented** | Fake sender is dev/test-only; production requires `RESEND_API_KEY`. |
| MT-23 | **Minor** | Two-step PIN may already be enabled on the owner's number. | **Fixed** | Collect the owner's existing PIN; handle the Graph error. |
| MT-24 | **Minor** | Manual OTP is worse UX than automatic SMS capture. | **Accepted** | #325 adds the SMS webhook/voice fallback. |
| MT-25 | **Minor** | A planning PR needs a linked issue for `pr-scope`. | **Fixed** | A tracking issue is created for the program plan; implementation PRs close #319–#324. |
| MT-26 | **Minor** | Migrations/seed/backup run as the app role and would be blocked by forced RLS. | **Fixed** | Migration/backup role documented; app role never has `bypassrls`. |
| MT-27 | **Minor** | `security_stamp` validation adds a DB read per request. | **Accepted** | One indexed query; single-instance cache optional later. |
| MT-28 | **Minor** | Existing channels have no WABA provenance. | **Accepted** | Backfilled to the shared WABA by `ensureSharedWaba()`; documented. |

---

## Revisión adversarial por plan

### #319 — Multi-tenant foundation

| ID | Severity | Finding | Disposición |
|---|---|---|---|
| 319-1 | Major | `packages/email` is a new workspace package; the manifest/name must follow the existing `@ab/*` convention and `pnpm-workspace.yaml` already globs `packages/*`. | **Fixed** — package named `@ab/email`, added under `packages/email`; no workspace file change needed. |
| 319-2 | Major | A migration cannot read env, so `waba_id` cannot be seeded in SQL; if the FK were `NOT NULL` existing channels would break. | **Fixed** — `waba_id` is a nullable FK; `ensureSharedWaba()` upserts the shared row and backfills channels at API boot, seed, and bootstrap. |
| 319-3 | Major | `TENANT_ENCRYPTION_KEY` is new and, if absent, #323 would have no key for PIN/OTP. | **Fixed** — required in production; #323 fails closed (no plaintext storage) when it is missing. |
| 319-4 | Minor | The token resolver cache must not leak across tenants. | **Fixed** — cache key = WABA id + channel id; values never serialized or logged. |
| 319-5 | Minor | Adding `product_owner` to `platform_role` and a partial unique index must not collide with the existing demo owner (`platform_role = NULL`). | **Fixed** — partial index is `WHERE platform_role = 'product_owner'`; the seed owner stays `NULL`. |

### #320 — RLS hardening

| ID | Severity | Finding | Disposición |
|---|---|---|---|
| 320-1 | Major | `FORCE ROW LEVEL SECURITY` applies to the table owner too; migrations/backup run as `postgres` and could be blocked. | **Fixed** — migration/backup/restore runs under a documented role that owns or has `BYPASSRLS`; the application role never has `bypassrls`. |
| 320-2 | Major | `current_setting('app.tenant_id', true)` returns NULL when unset; the predicate `tenant_id = NULL` is false, so queries fail closed — but a wrong-type value could error. | **Fixed** — helper sets a valid UUID or the platform flag in the same transaction; missing context returns zero rows (tested). |
| 320-3 | Major | The convention test would false-positive on services that touch global tables (`modules`, `legal_content`, `marketing_inquiries`). | **Fixed** — the test scans only tenant-scoped tables; global tables are listed in an explicit allowlist. |
| 320-4 | Minor | Seed/demo data must still be readable after RLS is forced. | **Fixed** — seed and bootstrap run through `withTenant`/`withPlatformAdmin` or the schema role; covered by the isolation suite. |
| 320-5 | Minor | A missed `withTenant` on a rarely-hit path breaks only in production. | **Fixed** — path inventory in the PR + non-superuser RLS suite + full integration/E2E. |

### #321 — Sign-up, email verification and progress

| ID | Severity | Finding | Disposición |
|---|---|---|---|
| 321-1 | Major | Public sign-up is an open write path and a tenant-creation abuse vector. | **Fixed** — per-IP and per-email rate limits, honeypot `website`, password policy, and email verification before login. |
| 321-2 | Major | Login must not accept an unverified owner; the error must not disclose whether the account exists. | **Fixed** — `403 email_verification_required` with a generic message; product-owner resend/verify lands in #322. |
| 321-3 | Major | Sign-up progress must not drift from persisted state. | **Fixed** — derived from `tenants.status`, `users.email_verified_at`, config version, and provisioning status; no new status column. |
| 321-4 | Minor | Slug uniqueness is case-sensitive in Postgres; `Acme` and `acme` could collide in URLs. | **Fixed** — slug is lower-cased before insert and checked case-insensitively; unique index on `lower(slug)`. |
| 321-5 | Minor | A sign-up for an email that already has an invite creates two paths. | **Fixed** — the invite wins: sign-up links to the existing tenant when the invite is pending, otherwise the email-unique constraint returns a generic conflict. |

### #322 — Product owner role, platform admin API and invites

| ID | Severity | Finding | Disposición |
|---|---|---|---|
| 322-1 | Major | `requirePlatformUser` compares `users.tenantId == auth.tenantId`, so it cannot authorize cross-tenant platform actions. | **Fixed** — new `requirePlatformRole` authorizes by user id + DB claim; platform queries run under `withPlatformAdmin`. |
| 322-2 | Major | A 12h JWT survives password/role/suspension changes. | **Fixed** — JWT gains `platformRole` + `security_stamp`; `authenticate` validates the stamp and tenant status on every request. |
| 322-3 | Major | “Recent re-auth” needs a login timestamp the current JWT lacks (only `iat`/`exp`). | **Fixed** — add an explicit `auth_time` claim at login; `iat` is the fallback. Sensitive actions require ≤15 min and are audit-logged. |
| 322-4 | Major | Invite tokens must not be recoverable from the DB. | **Fixed** — 32-byte random token, stored only as a SHA-256 hash, constant-time compare, single use, 72h expiry. |
| 322-5 | Major | Role escalation: a product owner could grant a role above their own. | **Fixed** — role grants are capped by the actor's role; tests reject escalation and self-promotion. |
| 322-6 | Minor | The first product owner has no bootstrap path. | **Fixed** — a documented CLI/bootstrap action creates the first product owner; no self-assignment via the API. |

### #323 — WhatsApp onboarding step and Settings status

| ID | Severity | Finding | Disposición |
|---|---|---|---|
| 323-1 | Major | `/register` retried blindly can exhaust Meta's 10 register/deregister per 72h. | **Fixed** — `133016` and non-retryable codes halt; one retry with backoff; audit each attempt. |
| 323-2 | Major | Crash between a Graph call and the DB write can add a number twice. | **Fixed** — list-and-match before `addPhoneNumber`; row lock + resumable transitions. |
| 323-3 | Major | Manual OTP is brute-forceable. | **Fixed** — per-channel attempt limit (5/10 min) and code expiry (10 min), evaluated with DB timestamps. |
| 323-4 | Major | The two-step PIN must exist before `/register`; the spec omits the set step. | **Fixed** — `setTwoStepVerification` when absent, otherwise collect the owner's existing PIN; store AES-256-GCM encrypted. |
| 323-5 | Major | Invalid transitions (e.g. `active → pending`) would corrupt state. | **Fixed** — explicit transition matrix; illegal transitions return 409 and are audit-logged. |
| 323-6 | Minor | `verified_name` must be approved by Meta. | **Fixed** — surfaced as a `failed` reason with a sanitized `last_error`; owner can retry with a different name. |
| 323-7 | Minor | A landline or malformed number would waste a provisioning attempt. | **Fixed** — E.164 validation plus a `POST /code` request that fails fast. |

### #324 — Product owner admin UI

| ID | Severity | Finding | Disposición |
|---|---|---|---|
| 324-1 | Major | A client-side-only role gate is bypassable. | **Fixed** — the `/admin` layout is a server component that redirects non-platform users; the API enforces the role independently (#322). |
| 324-2 | Major | `last_error` may contain PII or secrets and must not be rendered raw. | **Fixed** — sanitized server-side before persistence; admin views show a safe reason. |
| 324-3 | Major | Admin views must not expose customer content. | **Fixed** — owner contact + aggregate counts only; negative tests assert no message/contact/lead endpoints. |
| 324-4 | Minor | Route/i18n parity is enforced by gates that must be updated. | **Fixed** — `scripts/check-dashboard-routes.sh` entries + `pnpm i18n:check`. |
| 324-5 | Minor | Tenant list performance at scale. | **Fixed** — server-side pagination and status filters; no client-side full-table fetch. |

---

## Revisión por dimensiones

### Alcance
- Six implementation issues (#319–#324) plus two parked (#325–#326). One issue
  per PR; no opportunistic refactors.
- The umbrella plan and per-issue plans are the scope contract for each PR.

### Seguridad
- RLS forced on tenant tables, non-superuser proof, no `bypassrls` for the app.
- `security_stamp` session invalidation; privileged checks hit the DB.
- Platform endpoints cannot read customer content.
- Encryption for PIN/OTP; hashed invite/verification tokens; PII-free logs.

### Integración externa
- Graph API WABA-scoped, idempotent, no blind `/register`, `133016` halts.
- Resend for verification/invites; fake sender in tests.
- Twilio deferred to #325 with a provider port.

### Verificación
- `pnpm verify` in CI for every PR; red evidence for each new gate.
- RLS suite as `app_user`; isolation and E2E suites green.

---

## Conclusión

Los planes son coherentes con el repositorio, resolver los riesgos de aislamiento
y privilegios, y están verificables con el gate existente. **Listos para
implementación en la secuencia #319 → #320 → #321 → #323 → #322 → #324.**
