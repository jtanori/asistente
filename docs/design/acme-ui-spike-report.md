# ACME-UI real-component spike — go/no-go report

> **Status: GO for milestone #8 / issue #176**, with non-blocking consumer
> wrappers and follow-up notes recorded below.
>
> **Historical spike upstream:** `jtanori/acme-ui`
> `14931b0e7b01ede5bda8df0f43a87ef509927320` (`14931b0`), deployed registry at
> `https://acme-ui-docs-production.up.railway.app/r/` (61 items). Current plan
> pin is `83b29a9` (`contractsVersion` 3.0.0); the theme contract is unchanged
> from `8448a17` through `83b29a9`.
>
> **Wasistant theme:** `@ab/ui` canonical theme at `packages/ui/src/theme.css`
> (Warm Hospitality Operations, light-only).
>
> **Scope:** issue #140 isolated spike in the context of milestone #8
> (`ACME-UI Migration & Reconciliation`) and tracking issue #176.

## Fixture and method

- Disposable Vite + React 19 + Tailwind v4 fixture app outside the repository
  (isolated temp project), consuming `@ab/ui/theme.css` via a workspace link.
- No route migration, no `apps/dashboard` changes, no
  `apps/dashboard/app/globals.css` changes, no ACME source edits, no Stitch
  runs, and no workflow changes.
- Installed pinned ACME registry items with `shadcn@4.24.1` from the deployed
  registry:
  `theme-base`, `utils`, `button`, `card`, `badge`, `dialog`, `sheet`,
  `alert-dialog`, `tabs`, `textarea`, `input`, `input-group`, `form-field`,
  `alert`, `checkbox`, `label`, `spinner`, `separator`, `scroll-area`,
  `popover`, `sidebar`, `shell`, `header`, `navbar`, `footer`, `auth`,
  `settings-layout`, `settings`, `public-pages`.
- Transitive `@acme/*` dependencies resolved through the deployed registry;
  no local proxy was required for this pass.
- Installed file verification against registry JSON and upstream tarball at
  `14931b0`:
  - 28 local file targets produced by CLI;
  - 27 byte-identical to deployed registry JSON and upstream `14931b0`;
  - `src/app/globals.css` (`theme-base`) normalized-equal (comments/whitespace
    only; not used by the fixture because `@ab/ui` is canonical);
  - `header`, `navbar`, and `footer` blocks did not create their target files
    under `app/(...)/_components/` in the Vite fixture (see finding 5).
- Canonical theme contract was unchanged between `8448a17` and `14931b0`;
  theme contract parity remains valid.
- Wasistant consumer wrappers:
  - `WarmShell`: `SidebarProvider` + `Sidebar*` primitives + custom 64 px
    header (no search/`Kbd`);
  - `WarmAuthScreen`: `AuthBlock` login/change-password modes with brand/legal
    slots and form-level error `Alert`.

## Command evidence

```bash
# From the disposable fixture (outside the repo)
pnpm install
pnpm dlx shadcn@4.24.1 add \
  @acme/theme-base @acme/button @acme/card @acme/badge @acme/dialog \
  @acme/sheet @acme/alert-dialog @acme/tabs @acme/textarea @acme/input \
  @acme/input-group @acme/form-field @acme/alert @acme/checkbox \
  @acme/label @acme/spinner @acme/separator @acme/scroll-area \
  @acme/popover @acme/sidebar @acme/shell @acme/header @acme/auth \
  @acme/settings-layout @acme/settings @acme/public-pages --yes
pnpm dlx shadcn@4.24.1 add @acme/navbar @acme/footer --yes
pnpm typecheck
pnpm build

# From the repository root (substitute the disposable fixture path)
node packages/ui/scripts/check-token-parity.mjs --components <fixture>/src/components
node packages/ui/scripts/check-token-parity.mjs --components <fixture>/src/wrappers

# Back in the disposable fixture, browser checks against vite preview
node spike-check.mjs
```

## Results

- `pnpm typecheck`: passed.
- `pnpm build`: passed (fixture bundle: CSS 61.87 kB / 10.69 kB gzip; JS
  458.39 kB / 144.10 kB gzip; includes many blocks, not a production budget).
- Token parity gate on installed components + Wasistant wrappers:
  **OK against ACME 83b29a9/8448a17 contract — 87 tokens, 52 mappings, 10 keyframes, 28
  contrast pairs, 0 errors**. No raw-color/token-leakage errors in installed
  components or wrappers.
- Playwright browser checks: **66/66 passed**, no console/page errors, no
  horizontal overflow at 1440×1000 or 375×812.
- Verified rendered behavior and values:
  - canvas `#F7F8F4` (`rgb(247, 248, 244)`), card surface white, body font
    Plus Jakarta Sans;
  - card radius 12 px, button radius 8 px, soft badge wrapper override 8 px,
    checkbox radius 4 px;
  - accessible terracotta `#9C4737` and decorative `#B85C4A` tokens;
  - Dialog, Sheet, AlertDialog, and Popover: open with accessible names,
    focus moves into modal surfaces, scrim resolves, Escape closes and returns
    focus;
  - desktop SidebarTrigger toggles state; mobile drawer starts closed/`inert`,
    opens with body scroll lock, closes on Escape restoring scroll;
  - AuthBlock login renders brand/legal slots and one destructive
    `role="alert"` form error; change-password mode renders current/new/
    confirm fields and password visibility control with `aria-pressed`;
  - SettingsLayout renders anchor nav, controlled dirty SaveBar, calls
    `onSave`, clears dirty state; Tabs switch content; InputGroup password
    action present;
  - PublicDocumentPage/PublicPageLayout renders title/description/meta, 3-link
    legal nav, ES/EN sections with `lang` attributes, DRAFT warning Alert,
    footer legal nav, desktop + mobile no overflow.

### Disposable fixture artifacts (not committed)

Captured in the disposable fixture's `artifacts/`:
`desktop-shell.png`, `desktop-sheet-open.png`, `mobile-shell.png`,
`auth-login.png`, `auth-login-error.png`, `auth-change-password.png`,
`settings-layout.png`, `public-legal.png`, `public-legal-mobile.png`,
`spike-results.json` (66/66), and `registry-compare.json`.

## Friction and prior-finding dispositions

### 1. Registry dependency namespacing — resolved

`shadcn@4.24.1 add @acme/...` resolved transitive `@acme/*` dependencies from
the deployed registry without the previous local proxy workaround. Prior
finding 1 is closed.

### 2. `shell` block router coupling — resolved for primitives/demos

`ShellLayout`, `AppSidebar`, and `SiteHeader` at `14931b0` no longer import
`next/*` directly and accept `linkComponent` / controlled sidebar props.
Wasisant still uses `Sidebar*` primitives in its own `WarmShell` wrapper
because product chrome/content is consumer-owned; this is planned, not a
blocker.

### 3. Shell/header demo chrome — consumer wrapper required (non-blocking)

`SiteHeader` remains 56 px and renders a search button + `Kbd` shortcut only
when `onSearchClick` is supplied; `AppSidebar` retains Acme demo defaults.
Wasisant's `WarmShell` uses a 64 px header, real tenant nav/status/actions,
and no global search/`Kbd`. Non-blocking; documented in #159/#160.

### 4. `theme-base` normalization — expected, non-blocking

Installed `src/app/globals.css` is comment/whitespace-normalized by shadcn;
content is normalized-equal to registry JSON/upstream `14931b0`. The fixture
and production consumer use `@ab/ui/theme.css`, not `theme-base`.

### 5. `header` / `navbar` / `footer` registry targets — install friction

The blocks exist at `14931b0` and docs reflect the current handler-gated API
(header: breadcrumbs/user/notifications/optional controls; navbar: public
navigation with mobile Sheet; footer: public footer), but
`shadcn@4.24.1 add @acme/header @acme/navbar @acme/footer` in this Vite fixture
installed their dependencies without creating target files at
`app/(app)/_components/header.tsx` and
`app/(marketing)/_components/{navbar,footer}.tsx`. This does not block the
current slice (Wasisant uses its 64 px header/sidebar wrapper and
`public-pages` for legal pages), but needs a documented install/target-path
workaround when #151/public landing or header blocks are adopted. Track as a
consumer/upstream note.

### 6. Badge soft variants still `rounded-full` — non-blocking override

All ACME soft badge variants still use `rounded-full`; Wasistant's 8 px badge
rule is verified via the existing consumer `className="rounded-md"` override.
Optional upstream radius/variant follow-up remains non-blocking.

### 7. `public-pages` Spanish labels — expected upstream friction

`PublicPageLayout` still hardcodes `aria-label="Páginas públicas"` and meta
prefixes (`Actualizado:`, `Vigente:`, `Versión:`). The block works for legal
pages with the current ES-first composition; strict EN localization is a
known upstream/consumer follow-up and not a blocker for #157.

### 8. `AuthBlock` contract differences — expected wrapper composition

`AuthBlock` login always renders remember-me; change-password mode omits the
Wasisant email field. Wasistant continues to compose its own auth wrappers
from installed auth primitives (#153), so this is a documented consumer
adaptation rather than a blocker.

## Final disposition

- **GO** for milestone #8 (#176) route migration using the validated ACME-UI
  slice and canonical `@ab/ui` theme.
- Non-blocking follow-ups:
  - consumer wrappers for shell/header/auth/legal navigation as tracked in
    #155/#156/#157/#159/#160/#165/#166;
  - `public-pages` localization and optional badge radius upstream follow-ups;
  - document/track the `header`/`navbar`/`footer` CLI target-path friction if
    those blocks are used later.
- No Stitch runs or route migrations were performed during this spike.
