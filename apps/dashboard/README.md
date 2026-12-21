# @ab/dashboard

Next.js 15 companion app for the business owner (Spanish UI, phone-friendly).

- Auth: `POST /api/session` sets the httpOnly `ab_token` cookie; `middleware.ts`
  guards routes; all data goes through the catch-all proxy
  `app/api/backend/[...path]` which attaches the Bearer token. The token is never
  readable by page JavaScript.
- Screens: `/login`, `/cambiar-password`, `/` (Panel), `/conversations`,
  `/leads`, `/knowledge`, `/settings`.
- Styling: `app/globals.css` is the single stylesheet (design tokens live there).
- Polling: conversation thread polls every 5s and pauses while the tab is hidden.

Scripts: `pnpm dev:dashboard`, `pnpm --filter @ab/dashboard build`.
