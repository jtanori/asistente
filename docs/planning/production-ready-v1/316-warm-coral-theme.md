# Plan — #316 Port frozen Warm Coral Hospitality tokens to @ab/ui

## Context

- Approved frozen design source:
  - `docs/design/stitch-warm-coral-final/DESIGN.md`
  - `docs/design/stitch-warm-coral-final/tailwind.config.js`
  - `docs/design/stitch-warm-coral-final/GENERATED.md` (61 desktop screens/states)
- `packages/ui/src/theme.css` still uses the previous Warm Hospitality Operations palette (teal
  `#0f766e`, canvas `#f7f8f4`, ink `#1e2126`, old terracotta accents).
- Current `packages/ui/acme-contract.json` has **87 required tokens, 52 required theme mappings,
  10 required keyframes and 28 contrast pairs** (not "116 tokens"; old docs combined/rounded
  upstream counts). `pnpm --filter @ab/ui check:parity` prints the exact summary.
- #315 must land first (focus ring `#B13E22`) because production `--ring` / `--sidebar-ring` and
  the base focus geometry consume it.
- This issue is the theme/token foundation for #310/#311 and screen redesigns. It preserves the
  ACME pin (`83b29a9`, contractsVersion 3.0.0), light-only contract, compact radii, and parity
  gate, with one explicitly documented threshold deviation (see Contract).

## Scope amendments (approved by this plan before implementation)

1. **Production focus geometry is in scope.** Update the base `:focus-visible` rule in
   `packages/ui/src/theme.css`, `.auth-shell :focus-visible` in `apps/dashboard/app/acme.css`, and
   shared form primitives (`input.tsx`, `textarea.tsx`, `select.tsx`, `input-group.tsx`) so focus
   rings are 2 px, full-opacity ring color with 2 px offset (no `3px` / `ring/50`), matching #315.
2. **Dark/semantic brand-text token compatibility is in scope.** Add `--link` / `--color-link`
   (`#96331B`) and migrate exact `text-primary` normal-text usages on warm/soft surfaces to
   `text-link` where `#C84B2C` fails AA. This is a class-only token migration; no layout, copy or
   behavior changes. Audit dark/high-contrast exceptions before editing.
3. **Status icon contrast compatibility is in scope.** Update `apps/dashboard/components/ui/alert.tsx`
   icons to paired soft-foreground tokens (`warning-text`, `success-text`, `info-text`,
   `destroy-text`/danger text) instead of solid color on tinted soft backgrounds (e.g.
   `text-warning` on `bg-warning/10` is ~2.89:1).
4. **Contract threshold deviation:** the frozen approved ink/canvas pair `#292522` on `#F7F5F2`
   is 13.96:1, below the previous local `background`/`foreground` min of 15. Update the local
   contract pair to `min: 13.5` (still above WCAG AAA 7:1) and document it explicitly. Do **not**
   claim upstream `check-theme.mjs --light-only` passes after this change unless that script is
   available and rerun; correct README/adoption-plan claims accordingly.

## Implementation decisions

### 1. Primitive layer (`--ws-*`, lowercase hex convention)

Use lowercase hex values in `theme.css` and tests. Keep all existing primitive names, update
values to frozen tokens, and add new primitives:

| Primitive | Value / alias | Notes |
| --- | --- | --- |
| `--ws-canvas` / `--ws-workspace` | `#f7f5f2` | App canvas |
| `--ws-surface` | `#ffffff` | Elevated cards/panels |
| `--ws-ink` / `--ws-on-canvas` / `--ws-on-surface` / `--ws-on-header` | `#292522` | Primary text |
| `--ws-secondary-text` / `--ws-nav-muted` | `#5c544d` | Secondary/nav-muted text |
| `--ws-muted` | `#6b6158` | Muted/meta text (AA) |
| `--ws-border` / `--ws-border-subtle` | `#e4dcd3` | Hairline border/input |
| `--ws-border-strong` | `#cfc3b6` | Strong border/active input |
| `--ws-inset` / `--ws-secondary` / `--ws-muted-surface` | `#f2ede7` | Subtle inset/secondary surface |
| `--ws-hover` | `#efe9e2` | Hover surface |
| `--ws-selected` / `--ws-primary-soft` / `--ws-brand-terracotta-soft` / `--ws-ai-soft` | `#fdece7` | Brand soft fill |
| `--ws-primary-soft-border` / `--ws-brand-terracotta-soft-border` | `#f6c7ba` | Brand soft border (add alias if needed) |
| `--ws-primary` / `--ws-brand-terracotta` | `#c84b2c` | Brand solid / primary action |
| `--ws-primary-hover` / `--ws-brand-terracotta-hover` | `#b13e22` | Hover / focus ring source |
| `--ws-primary-pressed` / `--ws-primary-dark` / `--ws-brand-terracotta-soft-foreground` | `#96331b` | Pressed / accessible brand text |
| `--ws-primary-soft-foreground` / `--ws-link` | `#96331b` | AA brand text/link on all surfaces (5.69 min on Warm Sand) |
| `--ws-on-primary` / `--ws-on-brand-terracotta` | `#ffffff` | On brand solid (4.67 on `#c84b2c`) |
| `--ws-focus-ring` | `#b13e22` | From #315 |
| `--ws-ai-soft-foreground` / `--ws-on-ai-soft` | `#292522` | Never brand coral text on soft |
| `--ws-brand-terracotta-decorative` | `#b85c4a` | **Unchanged** existing decorative-only token (not text; do not introduce `#E06344`) |
| `--ws-success` | `#1f8a5b` | Frozen success solid/dot; exposed via `--success-solid` |
| `--ws-success-text` / `--ws-success-soft-foreground` | `#166542` | Existing soft-foreground name retained and remapped |
| `--ws-success-soft` | `#eaf6f0` | Success soft fill |
| `--ws-success-border` | `#bfe3d1` | Success soft border |
| `--ws-on-success` | `#ffffff` | Used on `--success` (`#166542`, 7.6+) not `#1f8a5b` |
| `--ws-warning` / `--ws-attention` / `--ws-amber` | `#c98216` | Warning solid/dot |
| `--ws-warning-text` / `--ws-attention-ink` | `#8a5600` | Warning text/soft foreground |
| `--ws-warning-soft` / `--ws-attention-soft` / `--ws-amber-soft` | `#fdf5e3` | Warning soft fill |
| `--ws-warning-border` | `#f1d59b` | Warning soft border |
| `--ws-warning-foreground` | `#292522` | Ink on warning solid (4.84:1); never white |
| `--ws-danger` / `--ws-destructive` | `#c92a2a` | Danger solid |
| `--ws-danger-text` / `--ws-destructive-text` | `#961c1c` | Danger text/soft foreground |
| `--ws-danger-soft` / `--ws-destructive-soft` | `#fdecec` | Danger soft fill |
| `--ws-danger-border` / `--ws-destructive-border` | `#f5c2c2` | Danger soft border |
| `--ws-on-danger` / `--ws-on-destructive` | `#ffffff` | White on danger solid (5.46:1) |
| `--ws-info` | `#2b6cb0` | Independent info solid (not human indigo) |
| `--ws-info-text` | `#1e4e8c` | Info text/soft foreground |
| `--ws-info-soft` | `#ebf3fb` | Info soft fill |
| `--ws-info-border` | `#bdd7f2` | Info soft border |
| `--ws-on-info` | `#ffffff` | White on info solid (5.42:1) |
| `--ws-human` | `#4338ca` | Human ownership solid |
| `--ws-human-text` | `#3730a3` | Human text/soft foreground |
| `--ws-human-soft` | `#eef2ff` | Human soft fill |
| `--ws-human-border` | `#c7d2fe` | Human soft border |
| `--ws-on-human` | `#ffffff` | White on human solid (7.90:1) |
| `--ws-nav` | `#e9ded3` | Warm Sand default rail |
| `--ws-on-nav` | `#292522` | Nav primary text |
| `--ws-nav-selected` / `--ws-on-nav-selected` | `#fdece7` / `#292522` | Selected nav |
| `--ws-nav-border` / `--ws-rail-divider` | `#d6c8ba` | Warm Sand dividers |
| `--ws-nav-charcoal*` | `#292522`, white, `#c7beb5`, `#3d3733` | Future-only aliases, never default |
| `--ws-header` | `#ffffff` | Header surface |

Retain all other existing primitives (`--ws-shadow-*` geometry updated to ink `41,37,34`;
motion/font/layout tokens unchanged; `--ws-topbar-height`, radii unchanged).

### 2. Exact frozen semantic aliases and `@theme inline` mappings

Declare each alias in top-level `:root` then map exactly `var(--alias)` in `@theme inline` (the
parity gate requires exact `var(--target)`):

- Surfaces/typography text: `--canvas: var(--ws-canvas)`, `--on-canvas: var(--ws-ink)`,
  `--workspace: var(--ws-canvas)`, `--header: var(--ws-header)`,
  `--on-header: var(--ws-ink)`, `--surface: var(--ws-surface)`,
  `--on-surface: var(--ws-ink)`, `--inset: var(--ws-inset)`,
  `--selected: var(--ws-selected)`, `--on-selected: var(--ws-ink)`,
  `--brand-soft: var(--ws-primary-soft)`, `--brand-soft-border: var(--ws-primary-soft-border)`,
  `--border-subtle: var(--ws-border-subtle)`, `--border-strong: var(--ws-border-strong)`,
  `--rail-divider: var(--ws-rail-divider)`, `--secondary-text: var(--ws-secondary-text)`.
- Nav: `--nav`, `--nav-surface`, `--on-nav`, `--nav-muted`, `--nav-selected`,
  `--on-nav-selected`, `--nav-border`, `--nav-charcoal`, `--on-nav-charcoal`,
  `--on-nav-charcoal-muted`, `--nav-charcoal-border`, `--nav-charcoal-hover`,
  `--nav-charcoal-selected` each `var(--ws-nav...)`-equivalent alias.
- Brand/actions: `--primary-pressed: var(--ws-primary-pressed)`,
  `--primary-dark: var(--ws-primary-pressed)`, `--on-primary: var(--ws-on-primary)`,
  `--focus-ring: var(--ws-focus-ring)`, `--link: var(--ws-link)`,
  `--on-destructive: var(--ws-on-danger)`, `--on-success: var(--ws-on-success)`.
- Statuses: `--success-solid: var(--ws-success)`,
  `--success-text: var(--ws-success-text)`, `--success-soft: var(--ws-success-soft)`,
  `--success-border: var(--ws-success-border)`,
  `--warning-text: var(--ws-warning-text)`,
  `--warning-border: var(--ws-warning-border)`,
  `--on-warning-soft: var(--ws-warning-text)`,
  `--destructive-text: var(--ws-danger-text)`,
  `--destructive-soft: var(--ws-danger-soft)`,
  `--destructive-border: var(--ws-danger-border)`, `--danger: var(--ws-danger)`,
  `--error: var(--ws-danger)`, `--info-text: var(--ws-info-text)`,
  `--info-soft: var(--ws-info-soft)`, `--info-border: var(--ws-info-border)`,
  `--on-info-soft: var(--ws-info-text)`, `--human: var(--ws-human)`,
  `--human-text: var(--ws-human-text)`, `--human-border: var(--ws-human-border)`,
  `--amber: var(--ws-warning)`, `--amber-soft: var(--ws-warning-soft)`,
  `--on-amber-soft: var(--ws-warning-text)`, `--on-ai-soft: var(--ws-ink)`,
  `--on-indigo-soft: var(--ws-human-text)`.
- Every alias gets `--color-<name>: var(--<name>)` in `@theme inline` (including
  `--color-canvas`, `--color-on-canvas`, `--color-link`, `--color-success-solid`,
  `--color-secondary-text`, `--color-nav*`, `--color-focus-ring`, `--color-on-primary`, etc.).
  Do not add `--color-on-...` aliases without declaring their target first.

Existing ACME required mappings stay exact `var(--token)`:
`--background: var(--ws-canvas)`, `--foreground: var(--ws-ink)`,
`--card`/`--popover: var(--ws-surface)`, `--primary: var(--ws-primary)`,
`--primary-foreground: var(--ws-on-primary)`, `--primary-hover: var(--ws-primary-hover)`,
`--primary-soft-foreground: var(--ws-primary-soft-foreground)`,
`--secondary: var(--ws-secondary)` (surface), `--secondary-foreground: var(--ws-ink)`,
`--muted: var(--ws-muted-surface)`, `--muted-foreground: var(--ws-muted)`,
`--accent: var(--ws-ai-soft)`, `--accent-foreground: var(--ws-ink)`,
`--destructive: var(--ws-danger)`, `--destructive-foreground: var(--ws-on-danger)`,
`--destructive-soft-foreground: var(--ws-danger-text)`,
`--success: var(--ws-success-text)` (**compatibility remap to #166542**),
`--success-foreground: var(--ws-on-success)`,
`--success-soft-foreground: var(--ws-success-soft-foreground)`,
`--warning: var(--ws-warning)`, `--warning-foreground: var(--ws-ink)`,
`--warning-soft-foreground: var(--ws-warning-text)`,
`--info: var(--ws-info)`, `--info-foreground: var(--ws-on-info)`,
`--info-soft-foreground: var(--ws-info-text)`,
`--ai-soft`/`--ai-soft-foreground: var(--ws-ai-soft)`/`var(--ws-ink)`,
`--human-soft: var(--ws-human-soft)`,
`--human-soft-foreground: var(--ws-human-text)`,
`--warning-soft: var(--ws-warning-soft)`,
`--warning-soft-foreground: var(--ws-warning-text)`,
`--border`/`--input: var(--ws-border)`, `--ring: var(--ws-focus-ring)`,
`--hover: var(--ws-hover)`, `--scrim: rgba(41, 37, 34, 0.6)`,
`--brand-terracotta*` aliases of frozen ramp (`--brand-terracotta: var(--ws-brand-terracotta)`,
`decorative` unchanged), and sidebar tokens:
`--sidebar: var(--ws-nav)`, `--sidebar-foreground: var(--ws-on-nav)`,
`--sidebar-primary: var(--ws-primary)`,
`--sidebar-primary-foreground: var(--ws-on-primary)`,
`--sidebar-accent: var(--ws-nav-selected)`,
`--sidebar-accent-foreground: var(--ws-on-nav-selected)`,
`--sidebar-border: var(--ws-nav-border)`, `--sidebar-ring: var(--ws-focus-ring)`.

Document in `theme.css`/README:
- Frozen `muted` text = production `--color-muted-foreground` (ACME `--color-muted` is surface).
- Frozen `secondary` text = production `--color-secondary-text` (ACME `--color-secondary` is
  surface).
- Frozen `success` solid/dot = production `--color-success-solid`; ACME `--color-success` is the
  darker AA text/solid `#166542` to keep white foreground and `text-success` compliant.
- Frozen `focus-ring` = production `--color-focus-ring` and `--ring`/`--color-ring`.

### 3. Typography and radii

Keep Plus Jakarta Sans. Add in an `@theme` block (not inline): `--text-display: 30px` with
`--text-display--line-height: 38px` / `--text-display--font-weight: 600`; heading-1 24/32/600;
heading-2 19/26/600; heading-3 15/22/600; body 14/20/400; body-sm 13/18/400 (frozen Secondary);
caption 12/16/500; overline 11/14/600. Do not name a font-size token `secondary` (avoids
collision with color utilities). Radii unchanged: xs 4px, sm 6px, md 8px, lg 8px, xl 12px.

Focus geometry: in `packages/ui/src/theme.css` set base `:focus-visible` to 2 px solid
`var(--ring)` with `outline-offset: 2px`; remove `/50` alpha from the global outline color; update
`apps/dashboard/app/acme.css` `.auth-shell :focus-visible` to 2 px; update
`input.tsx`/`textarea.tsx`/`select.tsx`/`input-group.tsx` focus classes from
`ring-[3px] ring-ring/50` to 2 px full-opacity `ring-ring` with 2 px offset (consistent with
existing button focus utilities). Component-level `focus-visible:ring-*` classes that already use
2 px opaque ring/offset are acceptable; any remaining `ring-[3px]`/`ring/50` focus usage is
audited and either fixed in this targeted focus migration or recorded as deferred in the PR.

### 4. Contract and tests

- Extend `packages/ui/acme-contract.json`:
  - Keep pin `83b29a9` / contractsVersion 3.0.0 and all 87 existing required tokens + 52 mappings
    + 28 pairs.
  - Add new frozen tokens/mappings to `requiredTokens` / `requiredThemeMappings` using the exact
    alias/mapping scheme above; resulting canonical manifest counts are **150 required tokens,
    115 mappings, 10 keyframes and 74 contrast pairs**; update counts in README/plans.
  - Add contrast pairs (all specified exactly):
    - text/surfaces: ink on canvas/surface/header/sidebar/hover/inset; muted on
      canvas/surface/sidebar/hover/inset >=4.5; secondary/nav-muted on nav/canvas/surface/inset
      >=4.5; link on canvas/surface/inset/hover/sidebar >=4.5.
    - focus ring on Warm Sand/Hover/Inset/Canvas/White `min: 3`.
    - brand: `primary-foreground` on `primary`/`primary-hover` >=4.5;
      `primary-soft-foreground` on brand-soft/card >=4.5; `accent-foreground` on accent;
      `ai-soft-foreground` on ai-soft; `brand-terracotta` on card and soft foreground on soft.
    - statuses: `destructive-foreground` on destructive >=4.5; `success-foreground` on success
      (remapped `#166542`) >=4.5; `warning-foreground` on warning >=4.5; `info-foreground` on
      info >=4.5; `human-foreground` on human >=4.5; `success-text` on card/success-soft,
      `warning-text` on card/warning-soft, `destructive-text` on card/destructive-soft,
      `info-text` on card/info-soft, `human-text` on card/human-soft all >=4.5; solid status dots
      (`success-solid`, `warning`, `destructive`, `info`, `human`) on white/surface `min: 3`
      where chosen, **never** add white-on-success-solid/warning-solid 4.5 pairs (known fail per
      DESIGN.md).
    - background/foreground pair min **13.5** (documented deviation from old 15; frozen pair
      13.96:1 still AAA).
  - Keep `decorativeOnlyTokens` including `--brand-terracotta-decorative` (unchanged `#b85c4a`).
- Update `packages/ui/scripts/check-token-parity.test.mjs`:
  - Canonical palette assertions use lowercase exact values (`--ws-canvas #f7f5f2`,
    `--ws-ink #292522`, `--ws-muted #6b6158`, `--ws-primary #c84b2c`, `--ws-focus-ring #b13e22`,
    statuses, radii, typography tokens, alias targets).
  - Add assertions each new manifest required token resolves and each mapping equals
    `var(--target)` (canonical gate already iterates; explicit test ensures count/list).
  - Negative-control fixture: put `--focus-ring: #e06344` in a fixture theme with contrast pairs
    against Warm Sand/Hover/Inset `min: 3` and assert `checkTheme` fails; positive fixture
    `#b13e22` passes all five surfaces.
  - Add fixture test proving a missing new frozen token/mapping fails; preserve existing generic
    fixture tests.
  - Add test/lint guard for ambiguous frozen utilities `text-muted` / `text-secondary` if added
    to scanner, or explicit test asserting components do not use those bare utilities.

### 5. Component/test/doc updates

- Focus geometry/status/link class updates:
  - `packages/ui/src/theme.css` base focus rule; `apps/dashboard/app/acme.css` auth-shell.
  - `apps/dashboard/components/ui/input.tsx`, `textarea.tsx`, `select.tsx`, `input-group.tsx`
    focus classes 2 px opaque ring/2 px offset (and any other `ring-[3px]`/`ring/50` focus rule
    found in targeted grep).
  - `apps/dashboard/components/ui/alert.tsx`: icon colors to paired soft-foreground tokens
    (`text-warning-soft-foreground`/or `text-warning-text`, `text-success-soft-foreground`,
    `text-info-soft-foreground`, `text-destructive-soft-foreground`).
  - Migrate exact normal-text `text-primary` (negative lookahead against
    `text-primary-foreground`/`text-primary-soft-foreground`/`text-primary-hover` etc.) on
    light/warm/soft surfaces to `text-link`; include `Button variant="link"`, underlined links,
    legal links, marketing eyebrows/badges currently on `bg-accent`/canvas/sand. Audit any
    dark-surface uses and keep appropriate light/brand foreground; no layout/copy/behavior
    changes.
- Update hard-coded old palette assertions:
  - `apps/dashboard/e2e/css-isolation.spec.ts`: `--ws-canvas` `#f7f5f2`; link color
    `rgb(107, 97, 88)` (`#6B6158`).
  - `apps/dashboard/e2e/auth.spec.ts`: canvas + legal link color.
  - `apps/dashboard/e2e/home.spec.ts`: canvas.
  - `apps/dashboard/e2e/ui-quality.spec.ts`: exact token/name pairs:
    `--ws-ink` on `--ws-canvas` (>=13.5/13.9), `--ws-muted` on `--ws-canvas`/`--ws-surface`
    (>=4.5), `--ws-secondary-text` on `--ws-canvas`/`--ws-surface` (>=4.5),
    `--ws-success-text` on `--ws-surface` (>=4.5), `--ws-warning-text` on `--ws-surface`
    (>=4.5), `--ws-danger-text` on `--ws-surface` (>=4.5), `--ws-info-text` on `--ws-surface`
    (>=4.5), `--ws-human-text` on `--ws-surface` (>=4.5), `--ws-link` on
    `--ws-canvas`/`--ws-surface` (>=4.5), `--ws-focus-ring` on `--ws-canvas`/`--ws-surface`
    (>=3). Add a real focus test: focus a button and an input, assert computed outline/box-shadow
    ring has 2 px width, 2 px offset, color `rgb(177, 62, 34)`, full opacity/effective contrast
    ≥3:1 (or assert `outline-width: 2px`, `outline-style: solid`, `outline-offset: 2px` where
    base outline applies and ring shadow equivalent for form/button utilities).
  - Grep all repo tests/components/docs for old palette values (`#f7f8f4`, `#1e2126`,
    `#62666f`, `rgb(98, 102, 111)`, `15.14`) and update only current-contract assertions.
- Docs:
  - `packages/ui/README.md`: Warm Coral direction, exact current/new token/mapping/pair counts,
    frozen palette/contrast values, compatibility remaps (`success` solid vs text,
    `secondary`/`muted`/link naming), focus ring `#b13e22` + 2 px geometry, light-only/radii/
    typography, and **remove/qualify** the official `check-theme.mjs --light-only` pass claim
    unless actually rerun.
  - `docs/design/wasistant-acme-adoption-plan.md`: update active current-theme/summary sections
    with new palette/counts/contrast and note the local 15→13.5 threshold deviation; stop
    claiming official 15:1 checker passes; reference frozen DESIGN.md as authority. Leave
    historical dated spike/optimization reports as historical.
  - `docs/design/wasistant-page-inventory-and-acme-specs.md`: update current brand/theme lines to
    Warm Coral Hospitality and remove stale teal/15.14 claims where describing current
    implementation.
  - Add a short translation table (frozen class → production token) to the plan/README for
    future screen issues: `text-muted` → `text-muted-foreground`,
    `text-secondary` → `text-secondary-text`, `bg-success`/`text-success` →
    `bg-success-solid`/`text-success-text`, `focus-ring` → `focus-ring`/`ring`.
- Explicitly out of scope / historical exploration: `design-system/preview/preview.css`,
  `FALLBACK_TAILWIND_CONFIG` in `stitch.mjs`, `design-system/components.md`,
  `design-system/tokens.css`, and Stitch prompt/project artifacts remain non-production
  exploration references; do not copy their old palette. Note this classification in the PR;
  a later preview-fixture cleanup can be a separate follow-up.

## Non-goals

- No screen/layout/navigation redesigns, new features, API/schema/auth/webhook changes.
- No `.dark` theme; Soft Charcoal stays future-only aliases.
- No mobile/responsive pass (#313).
- No changes to Stitch prompts/projects/screenshots (#315 owns focus-ring design update).
- No preview-fixture/tokens.css cleanup beyond documenting they are historical.

## Verification

Local targeted checks (per untracked `.agent-local.md`):

- `pnpm --filter @ab/ui check:parity`
- `pnpm --filter @ab/ui test`
- `pnpm design:test`
- `./node_modules/.bin/eslint <changed TS/MJS files>`
- `pnpm secrets`
- `git diff --check`
- `rg` audit for old palette values/raw-color/undefined token references and `text-primary` links.

CI authoritative gate: `pnpm verify` (all typecheck/lint/i18n/token parity/design/unit/API
integration/dashboard build/routes/E2E/workflow/audit/secrets). Do not claim skipped local
gates; CI must be green before merge.

## Acceptance criteria mapping

- [ ] Frozen palette/surfaces/nav/statuses/focus ring/typography/radii in
  `packages/ui/src/theme.css` and `@theme`/`@theme inline`.
- [x] All 87 existing ACME tokens/mappings plus frozen additions enforced by
  `acme-contract.json` (final: 150 tokens, 115 mappings, 74 pairs); exact counts recorded in
  docs; parity tests + negative controls pass.
- [ ] Existing consumer tokens (`--ws-*`, `--brand-terracotta*`) valid; compatibility remaps and
  frozen-to-production translation table documented.
- [ ] Focus geometry, link contrast and status icon fixes in place; E2E assertions updated.
- [ ] Dashboard E2E/unit stale palette assertions updated; no raw colors in component files.
- [ ] Docs updated with honest checker claims/threshold deviation; no component/layout/API
  behavior changes beyond class-only token migration.
- [ ] CI full verify green.

## Risks

- Global theme changes affect auth/marketing/public pages too; inspect representative routes
  and keep copy/layout untouched.
- `success` compatibility remap (`--success` #166542, `--success-solid` #1F8A5B) differs from
  frozen Tailwind key name; documented, future components should adopt soft/status tokens.
- Threshold deviation 15→13.5 is required by frozen `#292522`/`#F7F5F2`; never lower AA/3:1
  pairs. Official upstream checker claim must be corrected.
- If a text-primary/link migration touches unexpected dark-surface styling, stop and record an
  in-PR disposition/follow-up rather than shipping low-contrast text.
