# @ab/ui — Wasistant consumer theme

Canonical Wasistant light theme for ACME-UI-derived components, following the
**Warm Hospitality Operations** direction (warm `#F7F8F4` canvas, ink
`#1E2126`, teal primary/AI, restrained terracotta brand accent, compact radii).
It covers all 116 required tokens in ACME's `83b29a9` theme contract
(`contractsVersion` 3.0.0) and passes official `check-theme.mjs --light-only`
(background/foreground 15.14:1). The upstream theme contract itself is unchanged
since `8448a17`; Wasistant keeps its own palette, compact radii, and light-only
policy.

- `src/theme.css` — the single production consumer theme entrypoint.
- `acme-contract.json` — pinned ACME-UI contract snapshot (`83b29a9`,
  `contractsVersion` 3.0.0) with required tokens/mappings,
  optional/excluded tokens, light-only policy, and required contrast pairs.
- `scripts/check-token-parity.mjs` — parity, contrast, and raw-color gate.
- `scripts/check-token-parity.test.mjs` — failure-mode tests for the gate.

## Commands

```bash
pnpm --filter @ab/ui check:parity
pnpm --filter @ab/ui test
```

## Scope and contract

- The theme is **light-only**. ACME-UI's `.dark` theme is intentionally not
  shipped; required tokens must resolve from non-dark declarations and a
  `.dark` block fails the gate.
- Raw color values belong only in `src/theme.css`. Component/wrapper files
  under `src/` must consume semantic tokens; the parity gate fails on raw
  colors (hex/rgb/hsl/oklch functions or Tailwind palette classes) outside the
  theme.
- The manifest's `requiredTokens` also covers Wasistant-specific `ai-soft`,
  `human-soft`, and `warning-soft` pairs used by composed surfaces; upstream
  raw palette primitives are replaced by `--ws-*` primitives and excluded.
- Terracotta tokens are **brand-only** (auth/brand highlights or secondary
  brand actions), never warning, error, AI, or operational status.
  `--brand-terracotta-decorative` (`#B85C4A`) is decorative-only; use the
  accessible `--brand-terracotta` / `--brand-terracotta-foreground` pair for
  text and actions.
- Radius scale: xs 4 px (checkbox), sm 6 px, md 8 px (badges), lg 8 px
  (buttons/inputs), xl 12 px (cards/surfaces). Typography stays Plus Jakarta
  Sans only.
- Chart tokens and landing gradients are intentionally optional/excluded until a
  real consumer exists. `--tc-resources-width` is set inline at runtime by the
  adopted `three-column` block and is recognized as a runtime custom property
  by the parity gate. Monospace UI (`font-mono`) is excluded by product direction
  (`Kbd` omitted).
- When updating ACME-UI, resync `acme-contract.json` to the new pinned commit
  and rerun the parity gate and tests. See
  `docs/design/wasistant-acme-adoption-plan.md` for the canonical strategy.
- This package owns the theme only at this stage; installed ACME registry
  components and consumer wrappers are added in follow-up work (#140+).
