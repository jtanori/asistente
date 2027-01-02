# Wasistant × ACME-UI — full adoption review and plan

> **Planning/discussion draft.** Re-checked against ACME-UI `83b29a9`
> (`origin/main`, 2026-12-31; `contractsVersion` 3.0.0; 61 registry items),
> superseding the pinned `8448a17` baseline (`0bb0a17`, `51db31a`, `e9ef033`,
> `ed57e14`). The upstream theme contract is unchanged from `8448a17`; see
> the current re-check section below. Also checked against
> `jtanori/rust-admin` `c364e43`, the six supplied product specifications, and
> the current `apps/dashboard` checkout.
>
> This round is a review and plan only. It does **not** approve route migration,
> ACME integration, general implementation, or a render-all CI run. The next
> gate is review with the ACME maintainers and explicit user approval; only
> after that should all screens be rendered in CI and captured.
>
> **CI preparation update (2026-12-25):** the user selected the `static-design-fixtures`
> path. The CI-only HTML renderer, Playwright capture path, and two manually
> dispatched workflows are now prepared under `design-system/preview/` and
> `.github/workflows/`. Neither workflow has been launched. This is preparation
> only, not route migration, ACME integration, or approval for a render-all run.
> See `design-system/preview/README.md` for the gated launch order.
>
> **Auth/Stitch delivery update (2026-12-27, issue #153):** the user approved
> the desktop-only Stitch sequence and migrating `/login` and
> `/cambiar-password` to the centered ACME-UI auth composition. Prompt 19/20
> now reflect the centered auth page, and the current Stitch runner defaults to
> desktop-only planning. The deployed Railway registry has advanced past the
> `8448a17` plan pin: ACME's expanded `auth` block (`61cfcde`, deployed from
> `5cbec58`) adds recovery/reset/verification/change-password modes and password
> visibility controls. The dashboard installs those registry items into
> `apps/dashboard` using `@ab/ui/theme.css`; Wasistant wrapper compositions keep
> the existing email-bearing change-password contract and omit the currently
> unbacked remember-me control. This is a scoped auth migration, not a full plan
> resync; `83b29a9` (`contractsVersion` 3.0.0) is the current plan/theme-contract
> pin.
>
> **CSS/layout isolation update (2026-12-27, issue #160):** the dashboard now
> uses two top-level route-group root layouts (no `app/layout.tsx`):
> `app/(acme)/layout.tsx` owns `app/acme.css` → canonical `@ab/ui/theme.css`
> for all auth, onboarding, app and public legal routes, with localized
> marketing root layouts for public marketing pages. **Legacy retirement
> (#278, done):** `/settings` (#229), `/knowledge` (#230), `/inbox` (#272) and
> `/leads` (#278) now live under `(acme)/(app)`; the `(legacy)` route group,
> `app/(legacy)/layout.tsx` and `app/globals.css` were removed, and legacy CSS
> references/tests/README pointers were updated.
>
> **Onboarding delivery update (2026-12-27, issue #156):** `/onboarding` is
> now a focused top-level route under `app/(acme)/onboarding`, outside the
> operator shell and legacy CSS. It keeps real draft save/resume, FAQ creation,
> preview, health, publish, session/unsaved guards, and i18n; presents the
> reconciled seven-step sequence with unsupported sections visibly disabled or
> omitted; derives live / ready-not-connected / saved-incomplete completion
> states from published settings and real health; and removes the old
> `/asistente/onboarding` page without a redirect.
>
> **Public legal delivery update (2026-12-27, issue #157):**
> `/privacy-policy`, `/terms`, and `/data-rights` now live under
> `app/(acme)/(public)` and render with the ACME `public-pages` block
> (`components/public-pages-block.tsx`, installed unedited from the deployed
> registry target `/r/public-pages.json` and the canonical `@ab/ui/theme.css`).
> They keep the public `/api/public/legal` fetch with timeout, seed/snapshot
> fallback, approved-snapshot no-DRAFT behavior, and Next page metadata; DRAFT
> state renders as an ACME `Alert`; ES/EN sections expose `lang` attributes;
> `/data-rights` is informational ARCO contact/instructions with no fake form;
> and the legacy `(legacy)/(public)` layout/pages and styling are removed.
> Upstream friction recorded in `docs/design/acme-ui-spike-report.md`
> finding 7 (`PublicPageLayout` hardcoded Spanish labels/meta prefixes) is
> resolved at `83b29a9`: the synced block exposes localizable
> `PublicPagesMessages`/`navLabel`/meta-prefix props, and Wasistant legal and
> open-source pages pass ES/EN dictionary messages without editing the block.
>
> **Real-component spike gate update (2026-12-27, issue #140):** **GO**
> recorded in `docs/design/acme-ui-spike-report.md` against the deployed
> registry at upstream `14931b0` (61 items) and canonical `@ab/ui/theme.css`.
> Isolated Vite fixture: typecheck/build passed; token parity passed (87 tokens,
> 52 mappings, 10 keyframes, 28 contrast pairs); 66/66 Playwright checks passed
> for shell/sidebar, auth login/change-password, settings-layout,
> public-pages, dialog/sheet/alert-dialog/popover, tabs, input-group, and
> responsive/no-leakage checks. Non-blocking follow-ups: `header`/`navbar`/
> `footer` CLI route-group target installation friction, `public-pages`
> Spanish labels pending upstream localization, soft Badge pill radius override,
> and consumer auth/shell wrappers. The next execution sequence is tracked in
> milestone #8 / issue #176 (#155 → #160 → #156 → #157 → internal route ports).
>
> **Strategy revision (2026-12-27):** this document is the single canonical
> strategy text for ACME-UI adoption. The supporting design docs are short
> pointers here, not independent strategy sources. The next gates are the
> canonical Wasistant theme with a token-parity check (follow-up #139) and an
> isolated real-ACME component spike (follow-up #140); static fixtures and
> Stitch remain exploratory until that spike passes. Upstream handoff context is
> in https://github.com/jtanori/acme-ui/issues/146, with related tooling in
> https://github.com/jtanori/acme-ui/issues/32 and
> https://github.com/jtanori/acme-ui/issues/34, and the chrome functionality
> audit in https://github.com/jtanori/acme-ui/issues/111.

## 1. Executive recommendation

Use ACME-UI as a **foundation and source of reusable UI behavior**, not as a
collection of finished Wasistant pages.

The recommended adoption model is:

1. Keep the frozen Warm Coral Hospitality consumer theme (`#312`/`#315`/`#316`,
   `docs/design/stitch-warm-coral-final/DESIGN.md`) and restaurant-first product
   model in `packages/ui/src/theme.css`.
2. Reuse ACME primitives for controls, surfaces, forms, navigation, overlays,
   and data states.
3. Use selected blocks as structural references:
   - `master-detail` for Reservas and Conocimiento.
   - `settings` for Ajustes content/navigation/SaveBar patterns, with a
     consumer state/save adapter.
   - `auth` for auth form primitives, with custom Login and Change password
     compositions.
   - `shell` for scroll/sidebar/header structure only, with a Wasistant shell.
4. Build the product-specific compositions and integrations outside ACME:
   vertical packs, restaurant view models, routes, API clients, WhatsApp and
   webhook adapters, onboarding state, preview behavior, and screenshot mocks.
5. Do not install `dashboard`, `crud`, or `three-column` as finished product
   pages. Their demos do not match the restaurant workflows.

### The main design constraint

ACME is useful at the **primitive and archetype layers**. Wasistant needs a
consumer application layer between ACME and the real product. That layer must
own domain data and third-party behavior; ACME must not be asked to invent
restaurant, WhatsApp, reservation, or onboarding semantics.

### Adoption acquisition model — one authoritative chain

Adopt ACME-UI like an upstream library, not a bespoke design-system project:

```text
pinned ACME ref + contracts
        ↓
one Wasistant consumer theme
        ↓
installed ACME registry components
        ↓
consumer wrappers / adapters
        ↓
generated docs / previews
```

The **production design system** is the pinned ACME registry + the Wasistant
consumer theme + consumer wrappers + automated gates. The current
`design-system/` folder is a **design specification and exploration harness**,
not the production design system: it is not an installed package boundary, has
no verified parity gate, and contains exploratory recipes and fixtures.
`DESIGN.md`, `STITCH-PROMPTS.md`, `design-system/components.md`,
`design-system/preview/`, and Stitch output are exploration/reference artifacts
— never the source of truth or acceptance proof.

**Canonical theme decision:** the production theme lives in the shared `@ab/ui`
workspace package at `packages/ui/`, with `packages/ui/src/theme.css` as its
single entrypoint (#139/#143). Installed ACME registry components and Wasistant
wrappers will live in that package in later implementation work.
`design-system/tokens.css` is **not** promoted; it has been reduced to a
deprecated pointer, and its former manual subset is not a synced theme. There
must not be two parallel production themes. The legacy
`apps/dashboard/app/globals.css` was retired in #278 after all routes migrated
to ACME root layouts; the legacy crimson baseline no longer exists.

Other sources of truth are explicitly demoted:

| Artifact | Role |
| --- | --- |
| Pinned ACME contracts/tokens + `packages/ui/src/theme.css` + wrappers | Production authority. |
| `docs/design/wasistant-acme-adoption-plan.md` | Canonical strategy text. |
| `design-system/*`, `DESIGN.md`, `STITCH-PROMPTS.md` | Exploration/reference only. |
| `design-system/preview/`, Stitch output | Exploratory visual artifacts; not acceptance proof. |
| `apps/dashboard/app/globals.css` | Removed in #278; legacy baseline retired after full route migration. |

## 2. Sources and reconciliation

> **Current theme note (Warm Coral, #312/#315/#316):** The canonical production
> theme in `packages/ui/src/theme.css` now implements frozen Warm Coral
> Hospitality: Warm Sand rail `#E9DED3`, canvas `#F7F5F2`, ink `#292522`,
> primary `#C84B2C`/hover `#B13E22`/pressed `#96331B`, focus ring `#B13E22`
> (2 px/2 px), independent statuses, Plus Jakarta Sans and compact radii.
> The parity manifest enforces 150 required tokens, 115 mappings and 74
> contrast pairs. The frozen ink/canvas pair is 13.96:1; the local
> background/foreground threshold is therefore 13.5:1 (still above WCAG AAA
> 7:1) rather than the historical 15:1 target. Upstream `check-theme.mjs` is
> not vendored/rerun for this palette; historical 15.14:1 teal-palette
> references later in this document describe the pre-#316 state.


| Source | How this plan uses it |
| --- | --- |
| `STITCH-PROMPTS.md` and `DESIGN.md` | Historical exploration reference only; the frozen production design authority is `docs/design/stitch-warm-coral-final/DESIGN.md` + `tailwind.config.js` (Warm Coral Hospitality, 61 desktop screens/states). `design-system/` preview fixtures remain exploration. |
| Six files in `/tmp/arena-coding-uploads` | Detailed restaurant pack, Home, onboarding, navigation, and settings requirements. Early tour-company examples are treated as legacy mock content, not the V1 restaurant content. |
| `design-system/` | Design specification and exploration harness only: tokens spec, recipes, and static fixtures. Not an installed package, not a verified theme, and not acceptance proof. |
| `apps/dashboard` | Implementation baseline to preserve where real: session/auth, inbox, knowledge, settings draft/publish, health, preview client, onboarding, and legal pages. Legacy `globals.css` styling was removed in #278; all routes now use the ACME theme. |
| Older design-review documents | They contain conflicting Warm Precision/crimson and two-section proposals. Those alternatives are recorded as open decisions, not silently merged into this restaurant-first plan. |
| ACME-UI `83b29a9` / Railway registry | Pinned `origin/main` reference (`contractsVersion` 3.0.0; 61 registry items) and stable deployed endpoint `https://acme-ui-docs-production.up.railway.app`. The upstream contract pin is unchanged; our parity gate scans installed dashboard components and passes with the frozen Warm Coral theme (150 tokens, 115 mappings, 74 contrast pairs). The previous 15.14:1 official-checker claim is historical and not claimed for the frozen palette (see theme deviation note below). |
| `jtanori/rust-admin` `c364e43` | Tooling recipe for npm-hosted Rust/browser provisioning in restricted sandboxes; browser recipe inspected and its npm Chromium approach was verified separately. |

The earlier two-screen ACME demo smoke check covered only Login and Ajustes at
`ed57e14`. It was not a Wasistant implementation test and did not run the
all-screen CI manifest proposed below.

### Upstream re-check — `83b29a9` (current)

`origin/main` advanced 43 commits from `8448a17` to `83b29a9` (`2026-12-31`);
`contractsVersion` is `3.0.0`; the registry grew from 58 to 61 items
(`+calendar`, `+combobox`, `+public-pages`). The upstream `theme-contract.json`
is unchanged between `8448a17` and `83b29a9`.

Approved/recorded decisions:
- **Theme:** keep the current Wasistant theme (compact radii, palette, Plus Jakarta Sans, light-only). Do not adopt upstream's visual-coherence default radius/surface/shadow changes or add an editorial marketing theme now.
- **Component sync:** adopt upstream `Badge` solid + `*Soft` variants and migrate consumer usages; migrate `Select` to upstream Radix `Select`; sync `button`, `form-field`, `label`, `spinner`, `textarea`, `auth-block`, `public-pages-block` (configurable `PublicPagesMessages`/labels; wire ES/EN), and `sidebar` (submenus + `collapsible`/`popover` deps; controlled persistence via `lib/sidebar-state`).
- **New/optional items:** install `collapsible`/`popover` only for sidebar now; defer `calendar`/`combobox` until a product screen needs them; reject global command/Kbd and product blocks as pages; defer ACME `navbar`/`footer` to #258 and keep #255 editorial header/footer.
- **i18n:** adopt the additive `*Messages`/`default*Messages`/`messages?` convention for installed components/blocks; no upstream runtime/provider.
- **Docs/tooling:** registry gains enriched `/r/index.json`, `/r/contracts.json`, `/r/tokens.json`, `/r/rules.json`, `/llms.txt` and agent scenario guides; reference from adoption docs.
- **Split:** #254 is the umbrella; execution split approved into #275 (pin/parity/docs), #276 (primitives/blocks/i18n), #277 (sidebar/select forks + ADOPT/DEFER/REJECT inventory).

Local inventory/audit notes:
- Content-identical to `83b29a9`: `alert-dialog`, `alert`, `card`, `checkbox`, `dropdown-menu`, `input`, `input-group`, `separator`, `sheet`, `tabs`, `tooltip`; `acme/{empty,skeleton}` and near-identical `error-state`/`data-state`.
- Drift to sync: `button`, `form-field`, `label`, `spinner`, `textarea`, `auth-block`, `public-pages-block`, `sidebar`; local forks to reconcile: `badge` (soft state variants), `select` (native `<select>`), `sidebar` cookie edit.
- Consumer-owned compositions (documented, not upstream forks): `components/acme/page.tsx` (`PageLayout`/`PageCard`) and `components/settings/settings-layout.tsx`.
- Parity gate now scans `apps/dashboard/components`; it found/fixed `text-danger` → `text-destructive` in `conversation-thread.tsx` and a `bg-linear-to-r` gradient false-positive in the scanner.
- Breaking upstream note: `ToggleGroup` `default` variant removed (not installed); replace with `segmented`/`outline` if ever adopted.

### Inbox delivery update (2026-12-31, issue #272)

`/inbox` now lives under `app/(acme)/(app)` and uses the pinned upstream
`three-column` / `master-detail` blocks unedited as structural composition.
Consumer adapters own real data/state: conversation mapping and custom rows,
`ConversationThread` detail, `ContextPanel` resources rail (wrapped as a
`complementary` landmark), mobile list→thread switching and native context
dialog, owner filter chips/toolbar, initial loading/error retry surface, and
localized block messages. URL state (`?c=`, `?owner=`), polling/visibility
pause, optimistic lead updates, handoff/composer flows, session guard and focus
return are preserved. Inbox message/status classes use ACME semantic tokens;
`OWNER_DOT_CLASS` now emits token utilities instead of legacy globals classes.

### Registry inventory — ADOPT / DEFER / REJECT (`83b29a9`, 61 items)

The upstream registry has 61 items (55 `registry:ui`/`lib`/`theme` +
6 `registry:block`). This is the complete disposition inventory; items not
installed stay out of `apps/dashboard` until a product issue adopts them.

**ADOPTED (installed and kept in sync with `83b29a9`)**

- Foundations: `theme-base` (consumer theme in `packages/ui`), `utils`
  (`@/lib/utils`).
- Primitives: `button`, `input`, `textarea`, `label`, `badge`, `spinner`,
  `skeleton`, `separator`, `checkbox`, `input-group`, `form-field`, `select`,
  `card`, `popover`, `tooltip`, `alert-dialog`, `alert`, `dropdown-menu`,
  `sheet`, `tabs`, `collapsible`, `sidebar`.
- Data-state helpers: `empty`, `error-state`, `data-state`, `skeleton`.
- Blocks/compositions adopted with consumer adapters: `auth` (`auth-block.tsx`
  + `auth-shell.tsx`), `public-pages` (`public-pages-block.tsx`), `shell`
  (`WasistantShell`; upstream `header`/`navbar`/`footer` intentionally not
  used), `page` (`components/acme/page.tsx` consumer `PageLayout`/`PageCard`),
  `settings-layout` (`components/settings/settings-layout.tsx` consumer
  composition).
- Sidebar/select reconciliation (#277): `select.tsx` is now the upstream Radix
  `Select` (native `<select>` fork removed); `SidebarMenuCollapsible` /
  `SidebarMenuSub*` and flyouts are available from the synced `sidebar.tsx`,
  with `collapsible`/`popover` dependencies. Only local deviation in
  `sidebar.tsx`: optional chaining on four indexed focus targets so the
  dashboard's `noUncheckedIndexedAccess` typecheck passes. `WasistantShell`
  owns controlled desktop state and persists `sidebar_state` via
  `lib/sidebar-state`; `SelectField` is a consumer adapter over the Radix
  primitive.

**DEFER (not installed yet; adopt when a screen needs it)**

- `calendar`, `combobox`, `command`, `kbd`, `breadcrumb`, `avatar`, `switch`,
  `dialog`, `table`, `sonner`, `radio-group`, `pagination`,
  `navigation-menu`, `form`, `toggle`, `toggle-group`, `slider`, `progress`,
  `scroll-area`, `accordion`.
- `master-detail`, `three-column`: **adopted in #272** as pinned unedited
  structural blocks (`components/master-detail-block.tsx`,
  `components/three-column-block.tsx`) with local shims for registry deps
  (`ui/data-state`, `ui/skeleton`, `ui/empty` re-exporting synced `acme/*`
  components; `formatMessage` in `lib/utils`; parity gate recognizes the block's runtime
  `--tc-resources-width` custom property) and consumer adapters for real
  inbox data/state: custom conversation rows, thread detail, `ContextPanel`
  resources rail, mobile context dialog, and consumer-owned initial error/retry
  state. Never install as finished product pages. See the inbox delivery update
  below.
- `navbar`, `footer`: deferred; the public/marketing experience uses the
  editorial header/footer from #255/#258.

**REJECT (as finished product pages or global chrome)**

- `dashboard`, `crud`, `empty-first`, `settings` block: reject as finished
  pages; Wasistant owns real data, workflows and consumer compositions.
- `header` block: reject for the custom shell; `WasistantShell` composes the
  synced sidebar and local account/health chrome.
- `shell` block itself is not installed wholesale; only `sidebar` and the
  use of ACME primitives are adopted.

### Previous upstream re-check — `8448a17`

`origin/main` advanced from `0bb0a17` to `8448a17` through three commits; the
Railway endpoint serves all 58 items of the local `8448a17` registry build
(58/58 JSON items compared equal). Changes since `0bb0a17`:

- **Consumer token contract + checker (`1e80d56`, #152/#169):** publishes
  `packages/tokens/theme-contract.json` (116 required tokens/mappings,
  optional tokens, contrast pairs), `scripts/check-theme.mjs`, and
  `packages/registry/themes/example-brand.css`; ACME's verify now checks the
  contract. Our `@ab/ui` theme contains **all 116 required tokens**. The
  official `check-theme.mjs --light-only` requires
  `--background`/`--foreground` >= 15:1; after darkening ink from `#22252B` to
  `#1E2126` on canvas `#F7F8F4`, the pair is 15.14:1 and the official checker
  passes. Our parity manifest now enforces the same 15:1 threshold.
- **`SettingsLayout` extracted (`8448a17`, #150/#170):** new registry
  primitive `settings-layout` (item count 57 → 58); `SettingsBlock` now
  composes it. Consumers can render `SettingsLayout` directly with custom
  `sections`, controlled `dirty`/`saving`/`onSave`/`onDiscard`, labels, and
  optional danger sections — resolving the earlier custom settings
  layout/save-bar ask. Wasistant still maps its own `TenantConfig`/draft-publish
  state into it.
- **Consumer installation fixture (`25e9f8d`, #153/#167):** ACME's
  `pnpm test:consumer` now builds a Vite/React fixture, installs registry
  items, checks no `next/*` imports, required theme tokens, typecheck, and
  build. This partly addresses the optional upstream tooling ask.
- **Unchanged:** `settings` fixed `SettingsValues`/demo storage (though
  `SettingsLayout` is now the custom path), `dashboard`, `master-detail`,
  `three-column`, `empty-first`, `badge` soft `rounded-full`, shell
  `SiteHeader` search/`Kbd`/56 px; base tokens/components otherwise unchanged.
- **Verification:** Railway 58/58 JSON match; registry build at `8448a17`
  produced 58 items; our `@ab/ui` parity scan against latest components passed
  (87 tokens, 52 mappings, 10 keyframes, 28 contrast pairs, 0 errors); official
  `check-theme.mjs --light-only` passes with ink `#1E2126` on `#F7F8F4`
  (15.14:1).

### Previous upstream re-check — `0bb0a17`

`origin/main` advanced from `51db31a` to `0bb0a17` through six commits. The
stable Railway registry endpoint serves the same 57 registry items as the local
`0bb0a17` build (all 57 JSON items compared equal). Relevant changes:

- **Dependency namespacing (`0bb0a17`, #164/#166):** every transitive
  `registryDependencies` entry is now namespaced as `@acme/*`. Direct
  `shadcn` installs from the Railway endpoint resolve dependencies from ACME;
  the local proxy workaround from the #140 spike is no longer needed.
- **Router-neutral shell/crud (#147/#162):** `shell` uses consumer-supplied
  `linkComponent`/`activePath`/`pathname` with no `next/*` imports; its layout
  installs as a framework-neutral component (`shell-layout.tsx`). `crud`
  exports pure `CrudPage`; the URL/Next adapter and seeded demo moved to docs
  block demos.
- **Controlled sidebar state (#148/#161):** `SidebarProvider` and
  `ShellLayout` accept controlled `open`/`onOpenChange` and
  `mobileOpen`/`onMobileOpenChange`; without callbacks controlled state is
  read-only.
- **Honest, configurable chrome (#149/#159):** `header` accepts `className`,
  optional `notifications`, real `userMenuItems`, and renders controls only
  when handlers exist; `navbar` accepts `brandHref`; `footer` newsletter only
  renders with `onSubscribe` and exposes pending/done/error states.
- **Auth contract clarity (#151/#158):** stale password-visibility/InputGroup
  follow-up note fixed; change-password flow explicitly documented as a
  consumer composition.
- **Stable deployment (#163/#165):** Railway-hosted registry URL available for
  consumer pulls (`https://acme-ui-docs-production.up.railway.app/r/`).
- **Unchanged:** `settings` still uses fixed `SettingsValues`/dirty/save
  (including demo density/storage); `dashboard`, `master-detail`,
  `three-column`, `empty-first`, and `badge` (soft variants still
  `rounded-full`) are unchanged; no token/theme files changed; registry count
  remains 57 and no new primitives/blocks were added.
- **Verification:** local registry build at `0bb0a17` produced 57 items; all 57
  Railway JSON items matched exactly; direct `shadcn` dry-runs for
  `@acme/auth`, `@acme/button`, and `@acme/shell` succeeded without the proxy;
  our `@ab/ui` parity gate passed scanning the latest components (87 tokens,
  52 mappings, 10 keyframes, 28 contrast pairs, 0 errors).

### Previous upstream re-check — `51db31a`

`origin/main` advanced from `e9ef033` to `51db31a` through PRs #140, #144, and
#145 (five non-merge commits). The registry grew from 51 to 57 items with six
new primitives: `toggle`, `toggle-group`, `slider`, `progress`, `alert`, and
`scroll-area`. The existing block and primitive updates are:

- `auth`: adds `formError?`, rendered once above the form as a destructive
  `Alert` (`role="alert"`) for server/rate-limit/form-level errors. It still has
  only login/register modes, remains a centered card, and has no
  current/new/confirmation password flow. Its contract also still carries the
  stale note about a password-visibility follow-up even though `input-group`
  exists.
- `crud`: replaces the segmented status `Tabs` with `ToggleGroup type="single"`
  because the filter has no tabpanel (so it exposes radio semantics and roving
  tabindex instead), and batches URL state updates. The default `UsersPage`
  entry point still imports `next/navigation` and remains users-specific.
- `dashboard`: adds optional `kpis[].goal?` (`Progress` plus a visible
  `current de target` label) and places the activity feed in a fixed-height
  `ScrollArea`. Its KPI/chart/activity/invoice model is still generic, so
  Wasistant must supply real metrics and goals and must not invent trend data.
- `settings`: moves the appearance picker to `ToggleGroup type="single"`, adds
  a `density` field (0–100, default 50) with `Slider`, and shows a billing
  `Progress` with hardcoded demo storage numbers. `sections?` still replaces
  only presentation; dirty tracking and `onSave` still watch the fixed
  `SettingsValues`, so Wasistant still needs a consumer-owned values/dirty/save
  adapter.
- `sidebar`: separates desktop `open` from `mobileOpen`/`setMobileOpen`; the
  mobile drawer starts closed, is `inert` while closed, closes on Escape,
  backdrop click, or resize to desktop, and uses a ref-counted body scroll
  lock. Only desktop state persists in the cookie. The demo shell files still
  import `next/navigation`.

`navbar`, `header`, `footer`, `shell`, `master-detail`, `three-column`, and
`empty-first` are unchanged from `e9ef033`; their previously recorded
limitations remain in force.

An isolated ACME docs build at `51db31a` passed, generating 57 registry items
and 88 static pages. ACME's `check:all` (types, registry validation at 57 items,
and contrast) and `check:styles` (18/18 checks) also passed. These are ACME-only
source/build checks; no new block demo was treated as a Wasistant screen and no
Wasisant CI render was run.

### Pinning and resync procedure

- Pin the upstream ACME revision (`83b29a9`, `contractsVersion` 3.0.0) and
  record the upstream contract/docs revision used by the parity manifest; do
  not rely on a moving `main`.
- For the stable endpoint, build the pinned registry locally and compare all
  `/r/*.json` items against
  `https://acme-ui-docs-production.up.railway.app/r/`; update the pin and docs
  when ACME publishes changes.
- Record any upstream contract version or breaking-change metadata available
  from ACME; if none is published for a change, record the commit and the
  affected contract files.
- When ACME `main` moves, compare changed tokens/contracts/components/blocks,
  update the pinned inventory and parity manifest, and rerun token parity and
  the real-component spike where the component set is affected.
- Treat a stale pin as a visible drift item, not a silent documentation edit.
  Automate this check once the `@ab/ui` package and parity gate exist.
- ACME's token rules may be unchanged since `ed57e14`, but Wasistant's manual
  `design-system/tokens.css` is **not** a synced bridge and does not cover the
  full ACME contract.

## 3. Current baseline to preserve

| Area | Current implementation to reuse or reconcile | Required product work |
| --- | --- | --- |
| Shell/navigation | The current `(app)` layout uses `AppHeader`; its primary nav/bottom nav contains only Bandeja and Asistente, plus health and account actions. | There is no complete ten-destination sidebar or dedicated Inicio/Menu/Ajustes navigation yet. Reconcile the existing session/health/account behavior with the proposed shell rather than treating the header as the target design. |
| Authentication | `/login`, `/cambiar-password`, `/api/session`, and the backend change-password proxy; `mustChangePassword` routing exists. | Preserve the separate password event. Add the required confirmation field, validation, pending/error/success behavior, and correct post-login destination. Do not copy the demo credentials or autosave passwords. |
| Bandeja | `/` renders `InboxScreen`; conversation list/detail, owner filters, takeover/release, messages, polling, leads, and context components exist. `/conversations` redirects to `/`, and `/conversations/[id]` redirects to `/?c=<id>`. | Adapt the existing operational behavior into the new three-panel restaurant inbox and route contract. Do not create a second reservation inbox. |
| Asistente | `/asistente` has `resumen`, `conocimiento`, `configuracion`, and `probar` tabs. Knowledge CRUD/gaps, settings draft/publish, health, and an `assistant/preview` client exist. | Reconcile these capabilities with the new Asistente tabs and restaurant pack; verify the real preview backend contract before adding restaurant scenarios. |
| Configuration | `TenantConfig` already covers business name/timezone/languages, assistant tone/fallback/reply length, modules, lead fields, handoff/webhooks, notifications, owner-alert template fields, and retention. | Reuse the structured model and advanced JSON escape hatch. Add restaurant pack fields and a settings adapter rather than replacing real behavior with a demo form. |
| Preview | The current UI calls `assistant/preview`; its examples mention check-in and `PreviewLead` currently models name/service/date/partySize. | Preserve the safe simulator and metadata. Map the restaurant pack's time/date/party-size and scenario metadata to the real backend contract; do not assume the existing four lead fields cover the pack. |
| Onboarding | `/onboarding` is a focused route under the `(acme)` root layout (issue #156), outside the operator shell. It keeps draft save/resume, FAQ creation, preview, health, and publish mechanics. | Reconcile further step fields as their gap issues land (#167 vertical/hours, #169 catalog, #168 paired translations, #171 safety/preview scenarios); preserve resume/no-password-autosave and separate setup, publication, connection, and activation. |
| WhatsApp/health | `dashboard/health` and health UI are already consumed by the shell/onboarding. Owner-alert template name/language fields and 24-hour error handling exist in the current client/tests. | Do not claim these are absent. Verify the real channel, template approval/send, activation, and concierge flows; never infer a connected state from a mock. |
| Legal and roles | Public legal pages and protected `/settings/legal` exist; user/platform roles are represented. | Keep legal pages and role-aware account/setup/publish permissions unchanged unless a separate requirement says otherwise. |

### Important baseline corrections

- The current `/` is **Bandeja**, not a dedicated Inicio page.
- Before #156 the wizard's seven steps were
  `meet → teach → communicate → capabilities → connect → try → publish`; #156
  reconciled them to
  `business → schedule → menu → knowledge → behavior → try → review`, with
  unsupported sections visibly disabled until their gap issues land.
- The current settings editor is not merely raw JSON; it already has structured
  fields plus an advanced JSON option.
- The current preview UI calls `assistant/preview`; the earlier assumption that
  no preview client exists is outdated. The external service contract still
  needs verification.

## 4. Route and page/view contract

The ten logical route groups remain proposals until the route decision is
approved. `/app/*` is a target naming option, not a completed migration.

| ID | Current baseline | Logical target and local boundaries | ACME starting point | Wasistant-specific work |
| --- | --- | --- | --- | --- |
| `AUTH-LOGIN` | `/login` | `/login`; outside the operational sidebar. No registration/OAuth/forgot-password unless a real flow exists. | `blocks/auth` primitives; centered Card/FormField/Input/InputGroup/Button/Alert composition. | Centered Wasistant auth screen with session adapter and accessible pending/error states; installed in `apps/dashboard` under `@ab/ui/theme.css` (issue #153). |
| `AUTH-PASSWORD` | `/cambiar-password` | Separate auth event; focused centered card, not an onboarding step. | Auth primitives and `InputGroup` password fields. | Email + current/new/confirmation fields, validation, pending/error/success, no autosave, no onboarding restart, post-change session routing (installed in `apps/dashboard`, issue #153). |
| `HOME` | No dedicated current Home; `/` is Bandeja | Proposed `/app` or an explicitly retained logical Inicio route. Fixed alert, human-attention, vertical queue, metrics, knowledge, and secondary-card slots. | Page/Card/Badge/DataState/Skeleton; `dashboard` only as a primitive reference. | Restaurant shift-control composition, real metric definitions, setup/resume, conditional alerts, and mobile ordering. |
| `INBOX` | `/`, `/conversations` → `/`, `/conversations/[id]` → `/?c=<id>` | Proposed `/app/inbox`; selection such as `?c=` and filters such as `?owner=`. Thread/context are views or sheets, not new sidebar destinations. | `master-detail`/`three-column` as structural references; existing inbox components as behavioral reference. | Real chat thread, composer/takeover states, customer context, URL adapter, polling, and mobile list → thread → context sheet. |
| `LEADS` | `/leads` → `/?tab=clientes` | Proposed `/app/leads`; Reservas/Solicitudes list, board, and detail are local views. Incomplete requests remain separate and quieter. | `master-detail` plus `crud` table/filter/pagination/confirmation patterns. | Reservation status/timestamps, staff actions, detail review, optional board, mobile detail sheet, and pack-driven vocabulary. |
| `CATALOG` | No catalog route found | Proposed `/app/catalog`; categories, dishes, editor, availability/review state are local views. | `crud`/Table/FormField/Input/Textarea/Select/Switch patterns. | Pack-driven restaurant fields, allergen review, seasonal review, empty/skipped states, and import only when a real importer exists. |
| `KNOWLEDGE` | `/knowledge` → `/asistente?tab=conocimiento` | Proposed `/app/knowledge`; tabs `preguntas`, `informacion`, `por-ensenar`. | `master-detail`, Tabs, FormField, Input/Textarea/Badge. | Bilingual ES/EN editing, placeholders resolved at answer time, draft/published/missing-translation states, and knowledge-gap prefill. |
| `ASSISTANT` | `/asistente?tab=configuracion`; other tabs are Resumen/Probar | Proposed `/app/assistant`; local tabs `personalidad`, `reservas`, `atencion-humana`, `si-no-sabe`. Preview is an overlay/view, not another route. | Settings form/save patterns, Card/Switch/Select, Sheet/Popover. | Tone/length/language cards, pack-driven reservation fields, safety rules, draft/published phone preview, and no duplicate Ajustes forms. |
| `SETTINGS` | `/settings` → `/asistente?tab=configuracion` | Proposed `/app/settings`; local sections `negocio`, `whatsapp`, `avisos`, `integraciones`, `estado`, `cuenta`, `avanzado`. | `settings` anchor nav/cards/`sections?`/SaveBar reference. | Consumer-owned values/dirty/save adapter, real WhatsApp health, integrations, service status, account/legal links, roles, and advanced settings. |
| `ONBOARDING` | `/onboarding`, focused route under the `(acme)` root layout (issue #156) | Focused top-level `/onboarding` route; steps 1–7 are states of one route, normally `?step=1`…`7`. | `OnboardingBlock` progress reference; ACME `Card`/`Button`/`Badge`/`Alert`/`FormField` primitives with the canonical `@ab/ui` theme. | Implemented focused shell, existing draft save/resume/FAQ/preview/publish/health, live/ready-not-connected/saved-incomplete completion states, and visibly disabled unsupported steps; future gap issues fill vertical pack, hours, catalog, paired translations, safety rules, and restaurant preview scenarios. |

Legal pages (`/privacy-policy`, `/terms`, `/data-rights`) are public ACME
routes under `(acme)/(public)` (issue #157); `/settings/legal` remains a
protected editor page until #166. The following are overlays or local views,
**not** additional route groups: Probar asistente, publish review, assistant status popover,
simulator, reservation/context details, mobile context sheets, and
publish-versus-activate review.

### Route decisions still requiring approval

- Adopt `/app/*` with legacy redirects, or retain current URLs and treat the new
  names as logical labels only.
- Choose the normal post-login destination. The later Home specification says
  Inicio; the current application lands on Bandeja. Deep links must still win.
- Onboarding target is `/onboarding` (implemented in #156, no legacy redirect).
- Preserve `/login`, `/cambiar-password`, and legal routes during any future
  migration.

## 5. ACME block and component reuse matrix

| ACME item | What is useful now | Limitation found at `8448a17`/`83b29a9` | Recommended handling |
| --- | --- | --- | --- |
| `shell` | Router-neutral `ShellLayout` (`linkComponent`/`activePath`/`pathname`), data-driven sidebar/header, controlled sidebar props, and closed/`inert` mobile drawer behavior. | Still Acme demo nav content, 56 px `SiteHeader` that always renders search/`Kbd`, and no Wasistant status/publish/account actions. | Use shell primitives or a thin Wasistant wrapper; no upstream router adapter needed. Build the custom 64 px header without search/`Kbd`. |
| `navbar` | Public marketing navigation with data-driven links, configurable `brandHref`, CTA slots, and mobile `Sheet`. | Still a public marketing block, not the authenticated app header; default links/CTAs are demo values, and the brand keeps the `banner` landmark. | Reuse only for a real public marketing page; consumer supplies destinations and avoids a second banner landmark. Do not use as the operational sidebar. |
| `header` | Authenticated header primitives with configurable `className`, optional/real `notifications`, `userMenuItems`, breadcrumbs, and handler-gated controls. | Default height remains 56 px; passing `onOpenSearch` renders search/`Kbd`; it is not a finished Wasistant status/test/publish header. | Adapt with `className` for 64 px or compose primitives; omit search/notifications for Wasistant V1 and keep no dead controls. |
| `footer` | Public footer with consumer-controlled links/social/legal content and optional newsletter that renders only with `onSubscribe` (pending/done/error; no fake success). | Still a marketing footer, not an authenticated app footer; default content is demo-specific. | Use only for a real public footer with real subscription callbacks; otherwise omit. |
| `dashboard` | Page/Card/Badge/DataState/Skeleton patterns, optional KPI `goal?` with `Progress` plus visible numeric pair, and fixed-height `ScrollArea` for activity. | Generic KPI, chart, activity, and invoice model still does not represent restaurant shift control; goals and trend data must come from real metrics and must not be invented. | Do not use as Inicio. Build fixed Wasistant slots and use only defined metrics; reuse `Progress`/`ScrollArea` primitives where the real content supports them. |
| `crud` | Pure `CrudPage` filter/status/page callbacks, `ToggleGroup` segmented status filter, table states, pagination, bulk actions, and AlertDialog patterns; URL/Next demo lives in docs. | Seeded demo/users-specific content; no Next imports in block but consumer still owns URL routing and mobile cards. | Use patterns, not the demo; wire URL state in a Wasistant consumer adapter and prefer `ToggleGroup` for non-tab filters. |
| `master-detail` | Controlled selection, `renderItem`/`renderDetail`, list header/count/action slots, empty states. | Selection URL and mobile detail behavior belong to the consumer; default stacked mobile layout is not enough for the product workflows. | Strongest structural starter for Reservas and Conocimiento; add consumer URL and mobile sheet adapters. |
| `three-column` | Composition of master-detail plus a resources rail and configurable desktop width. | Resources are hidden below `xl`; it is not a chat thread/composer or complete mobile inbox. | Layout reference only; build the actual Bandeja grid and mobile behavior. |
| `settings` / `settings-layout` | `SettingsLayout` provides reusable anchor nav/scrollspy/cards/sticky SaveBar with consumer-controlled `sections`, `dirty`, `saving`, `onSave`, `onDiscard`, labels, and danger sections; `SettingsBlock` composes it for the default demo. | `SettingsBlock` still uses fixed `SettingsValues`/demo storage; `SettingsLayout` owns no values/persistence/routing. | Use `SettingsLayout` directly for Wasistant Ajustes with a consumer `TenantConfig`/draft-publish state adapter; do not copy demo density/storage values. |
| `auth` | Expanded auth block now includes login/register/recovery/reset-password/verification/change-password modes, password visibility via `InputGroup`, field errors, pending button, brand/legal slots, and `formError?` destructive `Alert` (`61cfcde`/`5cbec58`). | `AuthBlock` login always renders remember-me and change-password omits email; both conflict with the existing Wasistant session/change-password contract unless wrapped or composed. | Use installed auth primitives in Wasistant consumer compositions (issue #153); add no OAuth/registration/remember-me behavior that the backend does not implement. |
| `empty-first` | DataState and contextual Empty/ErrorState composition. | Its setup/checklist content is a demo, not a product archetype. | Reuse primitives for new-account, configured-empty, no-results, and error states. |

### Primitive inventory and deliberate omissions

Useful current primitives include Button, Card, Badge, Avatar, Input,
Textarea, Label, FormField, InputGroup, Select, Checkbox, Switch, Tabs, Table,
Sidebar, Page, Sheet, Dialog, AlertDialog, Popover, DropdownMenu, Tooltip,
DataState, Skeleton, Empty, ErrorState, SettingsLayout, and Sonner. Newer
additions include `accordion`, `alert`, `collapsible`, `command`, `form` (React
Hook Form binding), `input-group`, `navigation-menu`, `pagination`, `progress`,
`radio-group`, `scroll-area`, `slider`, `toggle`, and `toggle-group`.

Use them only where they serve the product:

- `InputGroup`: composite fields/password adornments with accessible button
  behavior; `AuthBlock` does not apply it automatically.
- `form`: optional React Hook Form binding; the consumer supplies any zod
  resolver. `FormField` remains the presentational label/error recipe.
- `accordion`/`collapsible`: advanced settings or optional sections, not a
  reason to hide required safety information.
- `radio-group`: visible single-choice groups such as tone or appearance.
- `alert`: inline info/success/warning/destructive notices. Use for
  form-level server errors or page status, not field errors (use `FormField`)
  or brief confirmations (use Sonner); warning/destructive announce as alerts,
  so keep at most one urgent alert visible at a time.
- `progress`: real determinate/indeterminate progress with an accessible name
  and visible numeric context where applicable; never invent a percentage or
  use it to replace real metric values.
- `slider`: bounded numeric controls such as response length; show the current
  value in text, give every thumb an accessible name, and keep `step`
  consistent with the displayed precision.
- `toggle`/`toggle-group`: pressed-state actions and segmented filters or
  choices where there is no tabpanel. `ToggleGroup type="single"` exposes
  radio semantics; use `Tabs` when content panels actually change.
- `scroll-area`: fixed-height keyboard-reachable scroll regions for feeds,
  lists, or thread panes; it does not supply the chat composer or replace the
  page's explicit scroll structure.
- `command`/`navigation-menu`: do **not** introduce global ⌘K search or extra
  top-level navigation merely because they exist; Wasistant V1 excludes them.
- Upstream `83b29a9` now provides `calendar` (accessible date/range/time
  recipes) and `combobox` (single/multiple select with search), plus an
  advanced data-table recipe. For Wasistant these are **deferred** until a
  real product screen needs them; do not install or invent a fake control
  early, and keep the documented Wasistant deferral decision.

Wasistant uses its compact Warm Hospitality Operations radius scale: 12 px
cards (`rounded-xl`/`--radius-xl`), 8 px controls (`rounded-lg`), 8 px badges
(`rounded-md`, not pill-shaped), and 4 px Checkbox (`rounded-xs`). ACME's
default blue/Inter theme and demo content are not the Wasistant brand.

### Token bridge status and parity gate

`design-system/tokens.css` is a deprecated pointer; the canonical theme lives
at `packages/ui/src/theme.css` (`@ab/ui`) and already adds the previously
missing scrim/soft-foreground tokens and mappings. ACME base token files are
unchanged, and our parity gate passes against the latest component set.
Upstream publishes `theme-contract.json` + `check-theme.mjs` (contract unchanged through `83b29a9`);
the frozen Warm Coral theme in `packages/ui/src/theme.css` extends the pinned
contract with Wasistant surface/nav/status/link/focus tokens and the parity gate
enforces 150 required tokens, 115 mappings and 74 contrast pairs. The approved
frozen ink `#292522` on canvas `#F7F5F2` is 13.96:1 (still > AAA 7:1); the local
background/foreground pair minimum is 13.5:1. Upstream `check-theme.mjs` is not
vendored/rerun here, so no official-checker pass is claimed for this palette.
The historical manual subset that omitted `--scrim`/`--color-scrim` and
soft-foreground pairs is recorded only as the reason the gate exists.

Before relying on any installed ACME component, the canonical theme in
`packages/ui/src/theme.css` must pass a parity gate:

- **Required surface:** every semantic token and `@theme inline` mapping
  referenced by the installed ACME component set, including soft-foreground
  pairs and `--scrim`/`--color-scrim`; plus non-color tokens used by those
  components: radii, z-index tiers, shadows, motion tokens, fonts, and required
  sidebar/shell tokens.
- **Required vs optional:** tokens consumed by installed components/wrappers are
  required; chart tokens and landing gradients are optional/excluded until a
  real consumer exists; sidebar/shell tokens become required when the shell
  wrapper is installed.
- **Light-only `.dark` contract:** Wasistant intentionally does not ship ACME's
  `.dark` theme. The gate must prove required light-theme tokens resolve from
  non-dark declarations without depending on `.dark`, and that components do not
  rely on dark-only declarations.
- **Failure conditions:** fail on any component reference to an undefined token,
  a missing `@theme inline` mapping for a consumed semantic token, or raw colors
  used outside the canonical theme.
- **Contrast:** added/remapped tokens must pass ACME-style contrast checks for
  required foreground pairs.
- Never describe the theme as “synced” until this gate passes.

## 6. Third-party integration and standard-library contract

### Recommended boundary

A reusable standard library should provide **typed, framework-neutral UI
building blocks and extension slots**. It should not own Wasistant's APIs,
tenant packs, WhatsApp connection, or restaurant rules.

| Concern | Standard-library handling requested | Wasistant fallback if upstream does not change |
| --- | --- | --- |
| Framework/router coupling | Core blocks have no Next/router imports; router adapters live in a separate consumer/example package. Resolved for `shell`/`crud` at `0bb0a17`. | Use primitives or a custom shell/route adapter; do not copy the demo entry points. |
| Controlled state | Blocks accept `value`/`onValueChange`, `items`/`onItemsChange`, and explicit callbacks rather than owning product state. `SidebarProvider` controlled state landed at `0bb0a17`. | Wasistant route/form/state adapters own all state. |
| Arbitrary settings sections | Settings supports consumer values, dirty state, save/discard slots, and section renderers. | Consumer settings adapter maps the real config model and draft/publish operations. |
| Domain content and layout | Blocks expose slots/render props and ship no required Acme-specific content. | Wasistant compositions own restaurant content and fixed page slots. |
| URL state | Blocks emit filter/selection/page/tab changes; the consumer reflects them in the URL. | Next route adapter owns `useSearchParams`/router behavior. |
| Third-party integrations | Explicit capability/status/action slots; no simulated success or hardcoded provider behavior. | Consumer integration adapters call real APIs and derive status from responses. |
| Accessibility/responsive behavior | Contracts and tests cover keyboard, focus, ARIA, reduced motion, target sizes, and mobile behavior. | Wasistant CI/a11y checks cover the composed screens. |
| Versioning | Documented contracts and breaking-change guidance for block API changes. | Pin the reviewed ACME revision and record consumer adapters. |

### Integration adapter shape to discuss

The following is a **Wasistant consumer contract**, not a request to hardcode
WhatsApp into ACME:

```ts
type IntegrationStatus =
  | "not_configured"
  | "pending"
  | "connected"
  | "error"
  | "unsupported";

interface IntegrationAdapter {
  id: string;
  capabilities: readonly string[];
  readStatus(context: unknown): Promise<{
    status: IntegrationStatus;
    message?: string;
    lastSuccessAt?: string | null;
    lastFailureAt?: string | null;
  }>;
  // Only expose operations that really exist:
  connect?(context: unknown): Promise<unknown>;
  disconnect?(context: unknown): Promise<unknown>;
}
```

ACME can offer generic status/action/render slots if maintainers want them;
Wasistant must supply the adapter and real data. The library should never
manufacture a `connected` state or a fake connect button.

| Integration | Required behavior | Security and honesty rule |
| --- | --- | --- |
| WhatsApp | Real configured/active/error health, manual/concierge setup where applicable, and approved-template handling for messages outside the 24-hour window. | Secrets and template approval stay server-side. Simulator never sends a real message; UI never claims connection without a real status. |
| Webhooks | Consumer-configured lead/handoff/alert destinations with real success/error states. | Verify signatures, use allowlists/rate limits/idempotency where appropriate, and never expose secrets in pack JSON, logs, or browser state. |
| OAuth/third-party brand assets | Consumer-supplied handlers and brand icons. | ACME does not invent brand icons or provider flows; unsupported providers are omitted. |
| Catalog/POS/calendar/follow-up | Only expose capabilities that exist and are approved. | Hide or clearly mark unsupported operations; no fake import, availability, payment, or integration status. |
| API/data layer | Consumer adapters translate API responses into typed view models and preserve pending/error/empty/success states. | Server validation remains authoritative; no invented metrics or reservations. |

### Vertical pack boundary

The restaurant pack belongs in **Wasistant**, not ACME. It should be a
versioned, schema-validated declarative definition with:

- vocabulary and navigation capabilities;
- business facts, service-block hours, policies, lead fields, and catalog fields;
- seed knowledge and sample tests;
- escalation/guardrail rules and settings defaults;
- stable IDs for consumer renderers/formatters, never raw HTML, React
  components, or arbitrary layout instructions.

Each tenant gets editable copies pinned to `vertical_id` and `pack_version`.
Pack upgrades must not overwrite conflicting tenant edits. A future vertical
should reuse the shell and fixed page slots; genuinely different workflows need
registered consumer widgets rather than a generic page builder.

## 7. Prioritized questions for the ACME maintainers

### A. Generic upstream blockers — resolved or not blocking

No previous P0 blocker remains open at `83b29a9`:

- **Resolved:** `shell`/`crud` router-neutral; controlled `SidebarProvider`
  state; auth contract `InputGroup`/change-password clarification; `header`
  configurable/optional controls; `navbar` brand navigation; `footer`
  subscription honesty; namespaced transitive registry dependencies;
  `SettingsLayout` with consumer-controlled sections/dirty/save bar.
- **Remaining upstream tooling ask:** docs screenshot workflow that works in
  restricted sandboxes with npm-hosted Chromium (consumer Vite/React fixture
  and a11y/bundle audits now exist upstream).
- **Resolved theme-contract contrast:** upstream `check-theme.mjs` requires
  background/foreground >= 15:1; ink darkened to `#1E2126` on `#F7F8F4`
  yields 15.14:1 and official checker passes.

### B. Local adapter/wrapper — default path, no upstream dependency

These are Wasistant adaptation problems; compose them locally from primitives
or write thin consumer wrappers rather than blocking adoption:

- Wasistant `TenantConfig`/draft-publish values mapped into `SettingsLayout`
  (layout/state/save bar are now upstream-controlled; domain mapping remains
  local);
- Wasistant 64 px shell header without search/notifications/`Kbd` or dead
  account controls (adapt `shell`/`header` with consumer wrapper);
- integration capability/status/action boundary;
- restaurant, inbox, and workflow compositions;
- badge soft-variant radius override until/unless ACME exposes a non-pill
  option (current `rounded-full` soft variants conflict with Wasistant's 8 px
  badge rule).

### C. Optional upstream nice-to-have — only if another consumer needs it

- **calendar/date-picker** — available upstream at `83b29a9`; deferred by Wasistant until a product screen needs it.
- **combobox** — available upstream at `83b29a9`; deferred by Wasistant until a product screen needs it.
- **advanced data-table recipe** — available upstream; defer until a real consumer screen needs it.
- **badge soft/pill radius variant/slot** — upstream keeps pill soft variants; Wasistant uses the documented `rounded-md` className override to preserve its 8 px badge rule.

Related upstream work already tracks token-contract/tooling and chrome audit
questions: https://github.com/jtanori/acme-ui/issues/32,
https://github.com/jtanori/acme-ui/issues/34, and
https://github.com/jtanori/acme-ui/issues/111.

### Explicitly not upstream scope for this plan

Restaurant packs, WhatsApp semantics, reservation workflows, Wasistant's
brand/theme, and its onboarding product behavior should remain in Wasistant.
They are examples of consumer adaptation, not reasons to fork ACME.

## 8. Proposed implementation sequence after approval

These are future phases, not work authorized by this document.

1. **Reconcile and approve:** brand/style, route/default-landing strategy,
   Login direction, reservation badge rule, onboarding model, integration
   capabilities, and the upstream request list.
2. **Pin and define one theme:** maintain `@ab/ui` at
   `packages/ui/src/theme.css` with the frozen Warm Coral Hospitality tokens
   (#312/#315/#316), cover the upstream `theme-contract.json` required
   token/mapping surface plus frozen Wasistant additions, keep the automated
   token-parity check, and keep the documented local 13.5:1
   background/foreground threshold passing (frozen `#292522` on `#F7F5F2` =
   13.96:1; historical 15:1 target superseded by the approved palette).
   Document required/optional exclusions, compatibility remaps and the
   light-only `.dark` contract.
3. **Real-component vertical slice gate:** in an isolated fixture app or
   disposable branch, install pinned ACME registry items from the pinned local
   `83b29a9` registry build (or from the Railway endpoint
   `https://acme-ui-docs-production.up.railway.app/r/` and verify every
   installed artifact against that pinned build before accepting the report):
   theme base/utils, `Button`, `Card`, `Badge`, `Dialog`/`Sheet`, one shell
   wrapper, one settings/auth wrapper including `SettingsLayout`; use the
   canonical theme, and validate build, token resolution, contrast,
   keyboard/focus/ARIA, responsive behavior, and token leakage. Re-test
   controlled `SidebarProvider`, router-neutral `shell`, and controlled
   `SettingsLayout`; record a go/no-go report and adaptation friction. Do not
   edit ACME source, migrate routes, replace
   `apps/dashboard/app/globals.css`, or scale fixture/Stitch work until this
   passes.
4. **Foundation:** shell adapter, route/state adapters, API adapters, and shared
   data states. Keep ACME source unmodified.
5. **Auth and restaurant foundation:** Login/Change password, vertical pack
   schema/registry and tenant copies, then Inicio/Bandeja/Reservas/Menú/
   Conocimiento compositions.
6. **Configuration and lifecycle:** Asistente, Ajustes, onboarding
   reconciliation, preview, WhatsApp/webhook adapters, roles, and completion
   states.
7. **Quality and CI:** expand the screenshot harness and mocks only after the
   spike passes, run the approved all-screen CI manifest, and upload artifacts.

Any future route migration must preserve existing URLs through explicit
redirects and must not restart onboarding after a later password reset.

## 9. Historical dashboard render plan — superseded for the selected static-fixture path

> The static fixtures and Stitch output produced from `design-system/preview/`
> are **exploratory artifacts**, not acceptance proof or a design-system source
> of truth. Do not expand their catalog until the real-component spike in
> section 8 passes.

### Current harness and gaps

The repository already has:

- `apps/dashboard/playwright.screenshots.config.ts` with a Next server on port
  3010 and `PLAYWRIGHT_WEBSERVER_COMMAND` override.
- `apps/dashboard/e2e-screenshots/full-pages.spec.ts` with mocked backend
  responses and full-page captures.
- `.github/workflows/screenshots.yml`, currently manually dispatched and
  limited to login/legal/inbox/assistant screens.

The current mocks are not a complete restaurant manifest: they do not cover all
new routes, onboarding steps, settings sections, integration states, or preview
calls. The workflow also uses the normal Playwright CDN installation step,
which is not reliable in this restricted sandbox.

### Required CI approach after approval

1. Build the dashboard and start it with the existing web-server override.
2. Use deterministic restaurant fixtures and a fixed clock/timezone. Mock all
   backend calls, including `assistant/preview`; never call real WhatsApp or
   production APIs and never include secrets.
3. Cover the approved manifest at desktop and mobile widths:
   - Login and Change password auth states.
   - Inicio default/new-account/attention/disconnected states.
   - Bandeja list/detail and mobile thread/context.
   - Reservas list/board/detail and incomplete-request state.
   - Menú list/editor/empty or skipped state.
   - Conocimiento questions/information/Por Enseñar and bilingual editor.
   - Asistente configuration and draft/published preview.
   - Ajustes' seven sections, dirty/save, health/error, and account/legal states.
   - Onboarding steps 1–7 and live/not-connected/saved-incomplete completion
     states.
   - Legal pages and the approved overlays (simulator, status, publish review).
4. Capture full-page screenshots and fail CI on missing routes, unmocked API
   calls, browser errors, or unexpected overflow.
5. Upload the screenshot artifact for review; do not treat generated images as
   a substitute for interaction/accessibility tests.

### Browser provisioning in restricted CI

`jtanori/rust-admin` documents this from **its own repository root**:

```bash
eval "$(./scripts/sandbox_browser.sh --env)"
"$CHROMIUM_PATH" --version
```

The script provisions `@sparticuz/chromium` and `puppeteer-core` into
`/tmp/rust-admin-browser` and exports `CHROMIUM_PATH` and `LD_LIBRARY_PATH`.
It is not a script in this Wasistant repository. A restricted Wasistant CI job
must either vendor an equivalent npm-based step or use the documented approach
with Playwright's `executablePath`; it must not rely on the blocked Playwright
CDN. The Rust bootstrap command is separate and was not needed for UI review:

```bash
eval "$(./scripts/bootstrap_rust_npm.sh --env)"
```

No all-screen CI render has been run in this round.

## 10. Decisions to close before implementation/CI

| Decision | Recommended starting point | Status |
| --- | --- | --- |
| Brand/style | Frozen Warm Coral Hospitality (#312/#315/#316): Warm Sand rail `#E9DED3`, canvas `#F7F5F2`, unified coral ramp `#C84B2C`/`#B13E22`/`#96331B`, independent statuses, focus `#B13E22`, compact radii; historical teal two-section/crimson proposals retired. | Frozen/implemented in #316 |
| Authoritative chain and terminology | Pinned ACME + `packages/ui/src/theme.css` + wrappers are production authority; `design-system/` and previews are exploration. | Recorded; implementation via #139/#140 |
| Token parity | Canonical `@ab/ui` theme + parity gate implemented; extends pinned ACME `83b29a9` with frozen Warm Coral tokens (150 required tokens, 115 mappings, 74 pairs); shared ink `#292522` on canvas `#F7F5F2` = 13.96:1 with documented local min 13.5 and no official-checker pass claim unless rerun; gate scans installed dashboard components and rejects bare `text-muted`/`text-secondary`. Never call `design-system/tokens.css` synced. | Implemented #275; frozen palette #316 |
| Real-component spike | Isolated fixture/branch with pinned ACME items from Railway endpoint and canonical theme; record go/no-go and friction. | **GO** recorded in `docs/design/acme-ui-spike-report.md` (#140) against deployed upstream `14931b0` (historical; theme contract unchanged through `83b29a9`); 66/66 browser checks, parity/build pass; follow-up friction recorded |
| Routes/default landing | Choose `/app/*` plus legacy redirects or retained URLs; choose Inicio versus Bandeja as the normal post-login destination. | Open |
| Login composition | Prompt 19 and `/login` now use the centered ACME-UI auth composition (issue #153); the old split-teal proposal is retired. | Centered auth implemented |
| Public legal pages | `/privacy-policy`, `/terms`, `/data-rights` render unauthenticated through ACME `PublicPageLayout`/`PublicDocumentPage` under `(acme)/(public)`, preserving legal fetch/fallback/DRAFT/ES-EN behavior with informational ARCO contact and no fake form. | Implemented in #157; ES/EN nav label and meta prefixes localized via `PublicPagesMessages` in #276 |
| Reservation queues | Keep complete requests in Reservas and separate human-reply needs in Bandeja; resolve the pack JSON's conflicting `attentionQueue` note. | Open |
| Menu/import/content | Catalog is optional in V1; import is phase 2 only when real. Confirm seed ownership and native ES/EN review. | Open |
| Onboarding | Reconcile the existing seven steps with the restaurant sequence and preserve resume/publication/activation distinctions. | Implemented in #156: `/onboarding` under `(acme)`, reconciled steps with unsupported sections disabled, real completion states; gap fields remain in #167/#168/#169/#171 |
| WhatsApp/integrations | Confirm manual/concierge versus self-serve capabilities and the real 24-hour template flow. | Open |
| ACME upstream scope | Router/registry/sidebar/chrome/settings-layout/public-pages localization/calendar/combobox now available at `83b29a9`; theme contrast resolved (ink `#1E2126`, 15.14:1); remaining asks are local adapters and optional recipes. | Updated at `83b29a9`; execution split #275/#276/#277 |
| CI manifest / Stitch expansion | Approve the route/state/viewport list and mocked fixtures, but keep catalog expansion paused until the real-component spike passes; focused Stitch download validation has succeeded. | Gated on spike re-run |

## 11. Planning deliverable and next gate

This document is the canonical strategy and full review to take to the ACME
maintainers. It records what can be reused, what must be adapted, and which
standard-library changes would reduce third-party integration work.

The canonical theme/parity gate (#139) and real-component spike (#140) are
done; the official theme-contract check passes after darkening ink to
`#1E2126` (15.14:1), and the updated spike recorded **GO** in
`docs/design/acme-ui-spike-report.md` against deployed upstream `14931b0`
(61 items; typecheck/build, parity, and 66/66 browser checks passed). The next
execution gate is milestone #8 / tracking issue #176: auth gate/final route
contract (#155), CSS/theme isolation (#160), onboarding (#156), and public
legal pages (#157) are done; internal route ports are next in the recorded
order. Static fixtures/Stitch remain exploratory and manual; do not launch
Stitch runs from this gate.

## Warm Coral local-ownership notes (2026-01-02)

ACME-UI remains the standard/starting library; installed primitives and blocks are consumer-owned once adopted. Warm Coral local adaptations:

- Focus geometry: 2 px full-opacity `--ring` + 2 px offset in `@ab/ui/theme.css`, `.auth-shell`, and shared form primitives (upstream candidate: standardize 2 px focus contract).
- Shared primitives: Badge soft variants use semantic `*-soft`/`*-border` tokens and 8 px radius; Alert/InlineNotice/Button use semantic token pairs and `primary-hover`.
- New Wasistant compositions in `components/ui/status.tsx`: OperationalStatusBadge, ConfigurationStatusBadge, SevereAllergyBadge, OwnershipIndicator, AttentionBanner (composed on ACME Badge/Alert; domain-specific, not upstream primitives). Ownership dots use Info/Warning/Human indigo; severe allergy uses Danger soft tokens.
- Shell/layout foundations (#341): shell header/sidebar surfaces and 3 px active indicator, account/health token alignment, master-detail/three-column inset/card surfaces composed from ACME blocks.
- Sync rule: keep these intentional local adaptations when reconciling ACME updates; propose generic improvements upstream instead of creating duplicate primitives.
