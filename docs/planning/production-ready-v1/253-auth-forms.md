# Issue #253 — Remove default login credentials and harden public-facing forms

## Context / evidence

- `apps/dashboard/app/(acme)/login/page.tsx` initializes state with `owner@demo.local` / `demo1234!` and submits them on click; this puts default credentials in public UI/client bundle and E2E tests rely on prefill.
- `apps/dashboard/app/(acme)/cambiar-password/page.tsx` starts passwords empty; reads `email` from query params (flow contract) and only checks email required + confirmation mismatch; server requires new password min 10 chars; no placeholders exist on login/change-password.
- `/api/session` route sets `httpOnly`, `sameSite=lax`, `secure` prod cookie, maps rate limit/upstream errors, but does not set `Cache-Control: no-store` and forwards arbitrary request body to API.
- API auth (`apps/api/src/routes/auth.ts`) has login rate limit, dummy hash timing equalizer, audit writes, generic 401; login schema lacks max bounds, change-password schema does not validate `email` field in schema and lacks max bounds.
- Public routes audit: `/login` and `/cambiar-password` are the reachable public forms; legal pages and `/open-source` have no forms; landing will only link `/login`; `auth-block.tsx`/`public-pages-block.tsx` shared blocks have empty initial values / opt-in callbacks and are not routed; no defaults there.

## Scope

- `apps/dashboard/app/(acme)/login/page.tsx`
- `apps/dashboard/app/(acme)/cambiar-password/page.tsx`
- `apps/dashboard/components/auth-shell.tsx`
- `apps/dashboard/app/api/session/route.ts`
- `apps/dashboard/app/api/backend/[...path]/route.ts`
- `apps/api/src/routes/auth.ts`
- `apps/dashboard/next.config.ts` (auth route no-store/referrer headers)
- ES/EN dictionaries, auth/route-gate E2E tests, focused unit/API tests if needed.

Out of scope: registration/recovery/MFA/SSO new flows; landing page (#255); ACME-UI sync (#254); auth API contract redesign.

## Detailed implementation plan

1. **Login form cleanup (`/login`)**:
   - Initialize `email` and `password` to `""`.
   - Add i18n placeholders: `login.emailPlaceholder` (ES `tu@negocio.com`, EN `your@business.com`), `login.passwordPlaceholder` (ES/EN `••••••••` or localized hint without secrets); use `Input placeholder` and new `PasswordField placeholder` prop.
   - Keep labels, `name`, `type="email"`, `autoComplete="username"` / `"current-password"`, `required`, pending/error states, visibility toggle, legal footer links and safe `next` redirect semantics.
   - Add `autoCapitalize="none"`, `spellCheck={false}` on email; `maxLength={254}` email, password `maxLength={256}`; no demo credentials/hints anywhere in page.
   - Ensure empty submit is blocked by native `required` validation (no `/api/session` request) and server still validates.
2. **Change-password form cleanup (`/cambiar-password`)**:
   - Add placeholders via `PasswordField`/`Input` for email, current, new, confirm; no prefilled passwords; keep email query-param prefill compatibility for existing contract/links (evaluate: email is user-entered non-secret field; no password/token in URL; `next` validated; document query-param PII as accepted compatibility with global referrer policy and no-store headers; migration to server-side state deferred).
   - Align client validation with server: email required, `newPassword.length < 10` => localized `changePassword.error.minLength` ("La contraseña nueva debe tener al menos 10 caracteres."), confirmation mismatch field error; set `aria-invalid`/describedby via FormField/PasswordField; add `maxLength={254}` email and `maxLength={256}` passwords.
   - Keep server 422 issue handling (alert top-level) and 401/409/session errors mapping; add `autoCapitalize="none"`/`spellCheck={false}` on email.
3. **PasswordField primitive (`auth-shell.tsx`)**:
   - Add optional `placeholder` prop forwarded to `InputGroupInput`; keep `InputGroupButton` `type="button"`? Check `InputGroupButton` default type; explicitly set `type="button"` if missing to prevent accidental form submit (verify existing).
4. **Auth transport / cache / cookie hardening**:
   - `app/api/session/route.ts`: parse JSON body defensively and forward only `{ email, password }` to API (no extra fields); set `Cache-Control: no-store` on all JSON responses including success/error; preserve status mapping 429/401/503 and cookie flags (`httpOnly`, `sameSite=lax`, `secure` production, path, maxAge).
   - `app/api/backend/[...path]/route.ts`: add `Cache-Control: no-store` to returned/error responses (no-store already on upstream fetch).
   - `next.config.ts`: add `Cache-Control: no-store` and `Referrer-Policy: no-referrer` headers for `/login` and `/cambiar-password` public auth pages (keep global headers intact).
5. **API auth validation bounds (`apps/api/src/routes/auth.ts`)**:
   - Login schema: `email` trim/email/max 254, `password` min 1/max 256; keep generic 401/rate limit/timing equalizer/audit behavior.
   - Change-password schema: include `email` trimmed/email/max 254, `currentPassword` min 1/max 256, `newPassword` min 10/max 256; use parsed.email for user lookup/audit rather than raw body; keep 422 issue shape.
   - Add/update API integration/unit coverage for validation bounds and generic errors if existing auth tests exist; ensure no secret logging.
6. **Tests / E2E**:
   - `e2e/auth.spec.ts`: assert login email/password are empty with placeholders; fill explicit test credentials before submit; keep pending/error/visibility/legal tests; update change-password tests: client min-length validation test (short values no API call) and backend 422 test using valid-length client values + mocked 422; update default-prefill assumptions.
   - `e2e/route-gate.spec.ts`: fill explicit credentials before login clicks in safe/unsafe next + mustChangePassword tests; preserve behavior assertions.
   - Add test (unit or E2E) asserting login source/page has no default credentials; check placeholders; ensure no password default in change-password. Add auth API test for max bounds/email validation if suite supports.
   - Update any other tests/selectors as needed; full CI gate.
7. **Security audit record**: summarize public-form audit in PR body (reachable forms, unused exported blocks, query-param decision, cookie/rate-limit/CSRF/error/header findings and fixes/follow-ups).

## Acceptance criteria mapping

- `/login` empty initial fields with placeholders; no default credentials in source/HTML/bundle; empty submit blocked; E2E updated.
- `/cambiar-password` no prefilled secrets, placeholders present, validation matches server contract; email query param decision documented.
- Audit covers public forms and transport boundaries; cache/cookie/error/open-redirect/rate-limit behavior verified; no new security regression.
- Accessibility/ES-EN parity; full CI gate green.

## Risks / rollback

- Risk: E2E tests relying on old defaults must all be updated; add explicit fills to every login click path.
- Risk: changing API schema could break fixture payloads missing email in change-password; ensure dashboard always sends email; update API tests/fixtures.
- Risk: `next.config.ts` header entries could duplicate global headers; append route-specific entries in returned array after global headers.
- Rollback single PR revert; no DB/schema changes.
