# Dashboard performance baseline and Phase 0 decision (#149)

Date: 2026-12-29
Scope: `apps/dashboard` only (legacy root `src/` V1 app is out of scope).

## Version and compatibility decision

| Package | Declared range | Locked with main | Decision |
|---|---|---|---|
| `apps/dashboard` `next` | `^15.1.6` | `15.5.31` | **Stay on Next 15 for first production release.** Do not enable Next 16-only features (`cacheComponents`, Prefetch Inlining, Turbopack 16.4 runtime) on this app until the upgrade decision in #150. |
| `apps/dashboard` `react` / `react-dom` | `^19.3.1` | `19.3.1` | Keep compatible with Next 15.5.x. |
| Root `next` (legacy V1 app) | `16.4.6` | `16.4.6` | Not part of `apps/dashboard`; no cross-app changes. |

Rollback for any dashboard optimization is a single PR revert; no schema, API, auth/session or tenant-isolation changes are part of this baseline.

## Build baseline (Route Size / First Load JS)

Captured from the CI `Dashboard build` job (`next build`) on the post-#151 main tree; re-measured on every CI run by `pnpm verify`.

| Route | Type | Route size | First Load JS |
|---|---|---|---:|
| `/` | dynamic | 8.51 kB | 224 kB |
| `/_not-found` | static | 995 B | 104 kB |
| `/api/backend/[...path]` | dynamic | 141 B | 103 kB |
| `/api/health` | dynamic | 141 B | 103 kB |
| `/api/logout` | dynamic | 141 B | 103 kB |
| `/api/session` | dynamic | 141 B | 103 kB |
| `/assistant` | dynamic | 8.99 kB | 240 kB |
| `/cambiar-password` | static | 2.01 kB | 155 kB |
| `/catalog` | dynamic | 9.23 kB | 196 kB |
| `/data-rights` | dynamic | 142 B | 193 kB |
| `/help` | dynamic | 3.91 kB | 157 kB |
| `/inbox` | dynamic | 7.71 kB | 161 kB |
| `/knowledge` | dynamic | 9.09 kB | 202 kB |
| `/leads` | dynamic | 7.18 kB | 152 kB |
| `/login` | static | 1.23 kB | 154 kB |
| `/onboarding` | dynamic | 13.1 kB | 217 kB |
| `/open-source` | static | 3.27 kB | 154 kB |
| `/privacy-policy` | dynamic | 144 B | 193 kB |
| `/settings` | dynamic | 9.22 kB | 202 kB |
| `/settings/legal` | dynamic | 11.8 kB | 231 kB |
| `/terms` | dynamic | 143 B | 193 kB |

Shared JS baseline: **103 kB** first-load (`46.8 kB` + `54.2 kB` + `1.94 kB` chunks). Public legal routes carry ~90 kB above shared JS (mainly client markdown rendering); authenticated operator routes carry 49–137 kB above shared JS.

## Client/server boundary inventory

- 48 modules currently declare `"use client"` under `apps/dashboard/app` + `apps/dashboard/components`.
- Route files are mostly thin server entries rendering client screens; root layouts are server components:
  - Static/public: `/open-source`, `/login`, `/cambiar-password` (client forms under ACME root layout).
  - Server-fetch + client view: `/privacy-policy`, `/terms`, `/data-rights` (server `loadPublicLegalDocument` → client `LegalDocumentView` + `LegalBody`).
  - Authenticated client screens: `/`, `/inbox`, `/leads`, `/catalog`, `/knowledge`, `/assistant`, `/settings`, `/settings/legal`, `/help`, `/onboarding`.
- All authenticated data still goes through client `api()` → `/api/backend/[...path]` proxy with session/tenant headers; no Server Actions or `'use cache'` exist. No `next/image` usage (no real image surface yet).
- Polling: conversation thread polls every 5s and pauses when hidden.

## Request waterfall baseline (source audit)

- Shell boot: `AppShellProvider` fetches `/me` and `/dashboard/health`; `SessionGuardProvider` may re-validate `/me` on activity.
- `/` Home: screen fetches `/dashboard/summary` alongside shell boot.
- `/catalog`: client mount fetches `settings` and `catalog` together (`Promise.all`); mutations are single sequential writes.
- `/onboarding`: mount fetches `settings`, `knowledge`, `dashboard/health`, `onboarding/status` together (`Promise.all`).
- `/knowledge`: client fetches `/knowledge` then optional `/knowledge-gaps?days=...`; pair editor mutations are sequential per locale.
- `/inbox`: conversations + leads fetched on mount, conversation detail fetched on selection; thread polls every 5s.
- `/assistant`: settings fetched via shared hook; preview calls `assistant/preview`.
- Public legal pages: one server-side `GET /api/public/legal` with `cache: "no-store"` and 1.5s timeout per request; fallback to checked-in snapshot if unavailable.
- `/open-source`: no API request (static server-rendered page).

## Lab/field Web Vitals baseline

LCP / INP / CLS are **not currently collected** by CI or local constrained checks (no Lighthouse/Web Vitals collector in `scripts/verify.sh`, no production RUM data yet). Per `AGENTS.md`, local constrained policy leaves browser/build gates to CI; no metric is claimed that was not measured. Measurement plan before any risky streaming/caching change:
1. Use the existing Playwright Chromium in CI to record navigation request counts and PerformanceObserver LCP/CLS for `/login`, `/open-source`, `/privacy-policy`, `/inbox`, `/`, `/catalog` against mocked API fixtures.
2. Record field INP/LCP/CLS from real production traffic once available; do not add third-party RUM without separate approval.
3. Track First Load JS per route in PR evidence for bundle optimizations (the table above is the committed baseline).

## Adopted first safe optimization candidate

Public legal routes (`/privacy-policy`, `/terms`, `/data-rights`, 193 kB First Load JS) pull `react-markdown` into the client bundle through `LegalDocumentView` → `LegalBody`, even though their content is rendered from server-side legal data. Candidate child issue: render legal markdown server-side and pass serialized content to the client chrome (preserving SSR/SEO, DRAFT banner, fallback and i18n), then verify route First Load JS drops while E2E/unit tests stay green. No auth/session/tenant/API changes.

## Skipped / deferred tips with evidence

- Next 16 `cacheComponents` / `'use cache'` / Prefetch Inlining / Turbopack 16.4 runtime: not available on dashboard Next 15; defer to #150 upgrade decision.
- Image AVIF/WebP/`next/image`: no image surface in dashboard baseline; apply only if real images land.
- Server Actions: would replace proxy/session contract; defer unless a scoped form proves parity for auth/tenant/CSRF.
- Streaming/Suspense server sections: current authenticated screens own realtime polling and session headers client-side; defer to scoped child issue after metrics.
