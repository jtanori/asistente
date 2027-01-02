# @ab/ui — Wasistant consumer theme

Canonical Wasistant light theme for ACME-UI-derived components, now using the
frozen **Warm Coral Hospitality** system (`#312`/`#315`/`#316`):
Warm Sand default rail `#E9DED3`, warm paper canvas `#F7F5F2`, ink `#292522`,
unified coral/terracotta brand ramp (`#C84B2C` solid, `#B13E22` hover/focus,
`#96331B` pressed), independent semantic statuses, 2 px/2 px focus geometry,
Plus Jakarta Sans and the compact ACME radius scale.

- `src/theme.css` — the single production consumer theme entrypoint.
- `acme-contract.json` — pinned ACME-UI contract snapshot (`83b29a9`,
  `contractsVersion` 3.0.0) extended with Wasistant frozen semantic tokens; the
  parity gate enforces **150 required tokens, 115 required mappings, 10
  keyframes and 74 contrast pairs**.
- `scripts/check-token-parity.mjs` — parity, contrast, raw-color and ambiguous
  frozen-name gate.
- `scripts/check-token-parity.test.mjs` — canonical palette checks and
  failure-mode tests for the gate.

## Commands

```bash
pnpm --filter @ab/ui check:parity
pnpm --filter @ab/ui test
```

## Frozen Warm Coral contract

- Brand ramp: solid `#C84B2C`, hover `#B13E22`, pressed `#96331B`, soft
  `#FDECE7`, soft border `#F6C7BA`, focus ring `#B13E22` with the frozen 2 px
  outline / 2 px offset. Focus contrast is ≥3:1 on Warm Sand (4.43:1), Hover,
  Inset, Canvas and White.
- Surfaces: Warm Sand rail `#E9DED3`, canvas `#F7F5F2`, white elevated surface
  `#FFFFFF`, inset `#F2EDE7`, hover `#EFE9E2`, hairline `#E4DCD3`, strong border
  `#CFC3B6`, rail divider `#D6C8BA`. Soft Charcoal `#292522` nav aliases remain
  future opt-in tokens only; there is no shipped `.dark` theme.
- Text: primary `#292522`, secondary `#5C544D`, muted `#6B6158`, accessible
  link/brand text `#96331B`. Muted text meets AA on canvas, surface, Warm Sand,
  hover and inset.
- Statuses (independent of coral): success solid/dot `#1F8A5B` / text
  `#166542` / soft `#EAF6F0`; warning `#C98216` / `#8A5600` / `#FDF5E3`; danger
  `#C92A2A` / `#961C1C` / `#FDECEC`; info `#2B6CB0` / `#1E4E8C` / `#EBF3FB`;
  human ownership `#4338CA` / `#3730A3` / `#EEF2FF`.
- Typography remains Plus Jakarta Sans with the frozen scale exposed as
  `--text-display`, `--text-heading-1/2/3`, `--text-body`, `--text-body-sm`,
  `--text-caption`, `--text-overline` in `@theme`. Radii are unchanged:
  xs 4 px (checkbox), sm 6 px, md 8 px (badges), lg 8 px (buttons/inputs),
  xl 12 px (cards/surfaces).

### Compatibility notes / translation table

ACME surface/status names and frozen design utility names differ in a few
places. Use the production names below in screen work:

| Frozen design name | Production token / class | Reason |
| --- | --- | --- |
| `muted` text | `muted-foreground` / `text-muted-foreground` | ACME `--color-muted` is a surface token (`#F2EDE7`) |
| `secondary` text | `secondary-text` / `text-secondary-text` | ACME `--color-secondary` is a surface token (`#F2EDE7`) |
| `success` solid/dot | `success-solid` / `bg-success-solid` | ACME `--color-success` maps to AA text/solid `#166542`; white on `#1F8A5B` fails AA |
| `success` text | `success-text` / `text-success-text` | `#166542` |
| `focus-ring` | `focus-ring` / `ring-focus-ring` / `--ring` | `#B13E22`, 2 px outline/offset |
| `brand-terracotta*` | aliases of the frozen brand ramp | Existing marketing/auth consumers stay valid; `brand-terracotta-decorative` (`#B85C4A`) is decorative-only and never text |

The parity gate rejects bare `text-muted` and `text-secondary` usages in
components and keeps the pinned ACME required tokens/mappings resolvable.
The local `--background`/`--foreground` contrast pair uses **13.5:1** rather
than the previous 15:1 target because the approved frozen pair `#292522` on
`#F7F5F2` is 13.96:1, still well above WCAG AAA (7:1). All AA (4.5:1) and
graphical (3:1) pairs remain enforced. Upstream `check-theme.mjs --light-only`
is not vendored/rerun for this palette; do not claim it passes unless it is
actually run.

## Scope and contract

- The theme is **light-only**. ACME-UI's `.dark` theme is intentionally not
  shipped; required tokens must resolve from non-dark declarations and a
  `.dark` block fails the gate.
- Raw color values belong only in `src/theme.css`. Component/wrapper files
  under `src/` and `apps/dashboard/components/` must consume semantic tokens;
  the parity gate fails on raw colors outside the theme.
- `--brand-terracotta-decorative` (`#B85C4A`) is decorative-only; use
  accessible brand/link/foreground tokens for text and actions.
- When updating ACME-UI, resync `acme-contract.json` to the new pinned commit
  while preserving the frozen Warm Coral additions/deviations note and rerun
  the parity gate and tests. See
  `docs/design/wasistant-acme-adoption-plan.md` and the frozen authority
  `docs/design/stitch-warm-coral-final/DESIGN.md`.
- This package owns the theme only at this stage; installed ACME registry
  components and consumer wrappers are updated in follow-up work (#310/#311 and
  screen-family issues).
