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
- Screens: `/login`, `/cambiar-password`, `/` (Panel), `/conversations`,
  `/leads`, `/knowledge`, `/settings`.
- Styling: `app/globals.css` is the single stylesheet (design tokens live there).
- Polling: conversation thread polls every 5s and pauses while the tab is hidden.

Scripts: `pnpm dev:dashboard`, `pnpm --filter @ab/dashboard build`.
