# @ab/dashboard

Next.js 15 companion app for the business owner (Spanish UI, phone-friendly).

- Auth: `POST /api/session` sets the httpOnly `ab_token` cookie; `middleware.ts`
  guards routes; all data goes through the catch-all proxy
  `app/api/backend/[...path]` which attaches the Bearer token. The token is never
  readable by page JavaScript.
- Session consistency (#78): `SessionGuardProvider` captures the tab's
  `(tenantId, userId)` after `/me` and sends `x-ab-expected-tenant` /
  `x-ab-expected-user`; the proxy forwards only those two headers and the API
  rejects mismatches with `409 session_changed`. The stale tab is blocked with a
  reload prompt instead of writing under a different session. The headers are a
  consistency precondition, not authorization (the Bearer token remains the
  source of truth).
- Onboarding gate: `tenants.onboarding_completed_at` is the server-authoritative
  lock flag (`GET /api/onboarding/status`). While it is null, middleware rewrites
  `/` internally to `/onboarding` (the browser URL stays `/`) and redirects any
  other auth-gated page to `/`; `/cambiar-password` and public routes stay
  accessible. Completing setup (`POST /api/onboarding/complete`, also triggered
  after onboarding publish) sets the flag; then `/` serves the normal app and
  `/onboarding` remains available for review. The status probe fails closed: a
  non-OK, malformed, or unreachable status response keeps the tenant locked.
  Deploy the API before the dashboard so the status endpoint exists first.
- Screens: `/login`, `/cambiar-password`, `/onboarding`, `/privacy-policy`,
  `/terms`, `/data-rights`, `/open-source`, `/` (Inicio), `/inbox` (Bandeja),
  `/leads`, `/catalog`, `/knowledge`, `/settings`, `/assistant`. `/` is the ACME Home/Inicio page with
  real summary/health/onboarding data and `/inbox` quick links; `/inbox` is the
  canonical Bandeja route; `/open-source` is a bilingual public landing page
  listing ACME-UI, SecretWeaver and Rust-Admin with repository links;
  `/assistant` is the ACME behavior configuration page with Personalidad,
  Reservas, Atención humana and Si no sabe tabs plus the shared Probar
  asistente sheet overlay (also available from `/`). `/knowledge` pairs
  translations through `knowledge_items.pair_id` (existing rows backfilled to
  single-locale pairs), exposes ES/EN pair editing with missing-translation
  states, and enables `Información y políticas` over the structured
  TenantConfig hours/policies contract. `/leads` is a real page
  rendering reservation requests with list/board views, complete vs
  incomplete separation, reservation detail, status updates and staff actions
  (confirm/propose time/no place with audit history); `/knowledge` is a real
  page with `Preguntas` and `Por enseñar` views while `Información y políticas`
  and ES/EN translation review are marked coming soon; `/settings` is a real
  controlled SettingsLayout with Negocio, WhatsApp, Avisos, Integraciones,
  Estado del servicio, Cuenta and Avanzado sections. `/settings/legal` renders
  the ACME-UI legal editor in the settings shell (link only for platform
  admin/legal roles) with its own draft/approve workflow; account
  language, password, legal links and logout live in Settings > Cuenta.
  Authenticated ACME routes use the Wasistant consumer shell around ACME
  sidebar primitives: 248 px desktop sidebar with a collapsible state, 64 px
  sticky top bar with health status and a compact account menu (profile/tenant,
  Settings > Cuenta, change password, logout), mobile off-canvas drawer and
  bottom navigation. `/catalog` is the real catalog screen (categories, prices
  and currency, availability, service period, dietary tags, allergen review
  state and seasonal review date; empty allergens are labeled
  Desconocido/Unknown) and onboarding step 3 links to it as optional; there is
  no global search, notifications or dead Help link. The former Clients tab is
  removed from Bandeja and legacy `/conversations` routes are removed.
- Styling: two isolated root layouts. `app/(acme)/layout.tsx` loads `app/acme.css` (canonical `@ab/ui/theme.css`) for ACME routes such as `/login`, `/cambiar-password`, the focused `/onboarding` flow, and public pages (`/privacy-policy`, `/terms`, `/data-rights`, `/open-source`) under `(acme)/(public)` using the unedited ACME `public-pages` block. `app/(legacy)/layout.tsx` loads legacy `app/globals.css` for remaining routes under `(legacy)/(app)`. Navigation between root layouts is a full document transition; remove the legacy layout/globals once all routes migrate (#160).
- Polling: conversation thread polls every 5s and pauses while the tab is hidden.

Scripts: `pnpm dev:dashboard`, `pnpm --filter @ab/dashboard build`.
