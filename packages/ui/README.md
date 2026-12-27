# @ab/ui — Wasistant consumer theme

Canonical Wasistant light theme for ACME-UI-derived components.

- `src/theme.css` — the single production consumer theme entrypoint.
- `acme-contract.json` — pinned ACME-UI contract snapshot (`51db31a`) with
  required tokens/mappings, optional/excluded tokens, light-only policy, and
  required contrast pairs.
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
- Chart tokens, landing gradients, and `--tc-resources-width` are intentionally
  optional/excluded until a real consumer exists. Monospace UI (`font-mono`) is
  excluded by product direction (`Kbd` omitted).
- When updating ACME-UI, resync `acme-contract.json` to the new pinned commit
  and rerun the parity gate and tests. See
  `docs/design/wasistant-acme-adoption-plan.md` for the canonical strategy.
- This package owns the theme only at this stage; installed ACME registry
  components and consumer wrappers are added in follow-up work (#140+).
