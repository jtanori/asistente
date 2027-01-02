# Plan — #315 Warm Coral focus-ring contrast on light surfaces

## Context

- #314 (merged) froze the Warm Coral Hospitality desktop system in
  `docs/design/stitch-warm-coral-final/`.
- CodeRabbit on #314 flagged focus ring `#E06344`:
  - White `#FFFFFF`: 3.48:1 (pass).
  - Canvas `#F7F5F2`: 3.20:1 (pass).
  - Warm Sand `#E9DED3`: 2.63:1 (fail 3:1).
  - Hover `#EFE9E2`: 2.89:1 (fail 3:1).
  - Inset `#F2EDE7`: 2.99:1 (fail 3:1).
- #315 owns the design-token decision and design-source update. #316 consumes the final token
  in the production theme.

## Decision

Use **`#B13E22`** (frozen Brand hover from the unified coral ramp) as the single focus-ring token:

| Light surface | Ratio with `#B13E22` |
| --- | --- |
| Warm Sand `#E9DED3` | 4.43:1 |
| Hover `#EFE9E2` | 4.86:1 |
| Inset `#F2EDE7` | 5.04:1 |
| Canvas `#F7F5F2` | 5.39:1 |
| White `#FFFFFF` | 5.86:1 |

Rationale: passes 3:1 on every supported surface with margin, stays inside the approved frozen
ramp, and avoids introducing a new hue. Keep frozen geometry: **2 px focus outline with 2 px
offset**. (`#C84B2C` also passes at 3.52:1 minimum; `#B13E22` gives the stronger margin and is
already an approved ramp token.)

## Scope

- `docs/design/stitch-warm-coral-final/DESIGN.md`
  - Section 1 brand-ramp sentence: focus ring `#B13E22`.
  - Section 2.4 Focus ring row: `#B13E22`; note ≥3:1 on all supported light surfaces
    (minimum 4.43:1 on Warm Sand); keep 2 px outline / 2 px offset.
  - Account-control row: visible focus ring `#B13E22`.
  - All other focus-ring `#E06344` occurrences in the frozen folder.
- `docs/design/stitch-warm-coral-final/README.md` — frozen decisions focus-ring bullet.
- `docs/design/stitch-warm-coral-final/tailwind.config.js` — `"focus-ring": "#B13E22"`.
- `docs/design/stitch-warm-coral-final/GENERATED.md` — post-freeze note: token update,
  re-rendered files, source artifact paths/commands, no prompt/node-ID changes.
- `design-system/preview/stitch.test.mjs` — regression test:
  - asserts tailwind config `focus-ring` is `#B13E22` (case-insensitive or exact lowercase);
  - computes contrast ≥3:1 against Warm Sand `#E9DED3`, Hover `#EFE9E2`, Inset `#F2EDE7`,
    Canvas `#F7F5F2`, White `#FFFFFF`, and includes a negative control that `#E06344` fails at
    least one supported surface (Warm Sand/Hover/Inset);
  - asserts frozen DESIGN.md documents the 2 px outline / 2 px offset rule and does not retain
    `#E06344` as the focus-ring value.
- Re-rendered screenshots from existing Stitch HTML using the updated Tailwind config (no new
  Stitch generation; node IDs/prompt hashes unchanged). Static inspection of the downloaded HTML
  found visible focus-ring specimens/rings on these 8 screens:

| Prompt | Source HTML artifact | Target screenshot |
| --- | --- | --- |
| 1 | `artifacts/warm-coral-final/html/prompt-01-desktop-node_15843710062382451437.html` | `docs/design/stitch-warm-coral-final/screenshots/00a-design-system-foundations.png` |
| 2 | `artifacts/warm-coral-final/html/prompt-02-desktop-node_7267519240814633116.html` | `docs/design/stitch-warm-coral-final/screenshots/00b-shell-interaction-patterns.png` |
| 15 | `artifacts/warm-coral-final-a/html/prompt-15-desktop-node_712219750783450413.html` | `docs/design/stitch-warm-coral-final/screenshots/secondary/15-05-conocimiento-por-ensenar-descartar-dialog.png` |
| 16 | `artifacts/warm-coral-final-a/html/prompt-16-desktop-node_4006120054061466695.html` | `docs/design/stitch-warm-coral-final/screenshots/secondary/16-05-conocimiento-por-ensenar-vincular-dialog.png` |
| 18 | `artifacts/warm-coral-final-a/html/prompt-18-desktop-node_16596717498873687522.html` | `docs/design/stitch-warm-coral-final/screenshots/secondary/18-05-conocimiento-preguntas-nueva-pregunta.png` |
| 26 | `artifacts/warm-coral-final-a/html/prompt-26-desktop-node_14624739957774514671.html` | `docs/design/stitch-warm-coral-final/screenshots/secondary/26-08-ajustes-contenido-legal-aprobar-dialog.png` |
| 32 | `artifacts/warm-coral-final-a/html/prompt-32-desktop-node_13320821778240833036.html` | `docs/design/stitch-warm-coral-final/screenshots/secondary/32-08-ajustes-sistema-cambio-de-paquete-dialog.png` |
| 40 | `artifacts/warm-coral-final-b/html/prompt-40-desktop-node_18173824519984233248.html` | `docs/design/stitch-warm-coral-final/screenshots/secondary/40-04-catalogo-dialogos-y-estados.png` |

- `docs/planning/production-ready-v1/315-focus-ring-contrast.md` and
  `315-adversarial-review.md`.

## Non-goals

- No `packages/ui/src/theme.css` token/geometry changes — #316.
- No Stitch project mutation or paid generation; no prompt text changes.
- No mobile/responsive pass (#313).
- No change to focus behavior, keyboard handling, outline offset/width, radii, or other tokens.
- No component/screen implementation changes.

## Reproducible re-render procedure

The Stitch HTML is intentionally gitignored under `artifacts/`. The exact local inputs exist in
this workspace; on a clean machine retrieve the recorded workflow artifacts first
(`gh run download 53221418598 -n stitch-designs -D artifacts/warm-coral-final`,
`53232848981` → `artifacts/warm-coral-final-a`, `53234874488` → `artifacts/warm-coral-final-b`)
with GitHub auth/network. If an artifact cannot be retrieved, stop and report the missing input;
do not run a new Stitch generation and do not claim the screenshots were re-rendered.

Use the exported renderer with the updated token config (same procedure as the Stitch workflow;
no temporary HTML committed):

```bash
node --input-type=module - <<'NODE'
import { readFileSync } from "node:fs";
import { captureHtmlScreenshot } from "./design-system/preview/stitch.mjs";
const tailwindConfig = readFileSync("docs/design/stitch-warm-coral-final/tailwind.config.js", "utf8");
const jobs = [
  ["artifacts/warm-coral-final/html/prompt-01-desktop-node_15843710062382451437.html", "docs/design/stitch-warm-coral-final/screenshots/00a-design-system-foundations.png"],
  // ...the remaining 7 mappings from the table above
];
for (const [htmlPath, imagePath] of jobs) {
  await captureHtmlScreenshot(htmlPath, imagePath, { tailwindConfig });
}
NODE
```

Before/after inspection: verify each PNG is 1440 px wide, non-empty, and visibly reflects the
`#B13E22` focus specimens; compare file sizes/pixel changes and note any non-focus-ring pixel
drift caused by the shared token config. Keep only the re-rendered PNGs (`artifacts/` stays
ignored).

## Implementation steps

1. Update `DESIGN.md`, `README.md`, `tailwind.config.js` to `#B13E22`; update all focus-ring
   wording and contrast claim.
2. Run `rg "#E06344" docs/design/stitch-warm-coral-final` and confirm no stale focus-ring value
   remains.
3. Add the contrast/token test to `design-system/preview/stitch.test.mjs`. Prove it fails when
   `#E06344` is temporarily restored, then restore `#B13E22`.
4. Re-render the 8 screenshots using the procedure above; inspect dimensions and contents.
5. Update `GENERATED.md` with a concise post-freeze note (token change, re-rendered screens,
   source artifact runs, no node/prompt changes). Add the #313 handoff note: mobile pass must use
   updated repository `DESIGN.md` + `tailwind.config.js` (the historical Stitch Canvas seed still
   has the old focus ring).
6. Local verification:
   - `pnpm design:test`
   - `./node_modules/.bin/eslint design-system/preview/stitch.test.mjs`
   - `pnpm secrets`
   - `git diff --check`
   - `git status --short` / inspect PNG diffs.
7. Open/merge the #315 PR; CI runs full `pnpm verify`. Start #316 only after #315 lands.

## Acceptance criteria mapping

- [ ] Accessible focus-ring token decided/documented (`#B13E22`) in DESIGN.md/README.
- [ ] `tailwind.config.js` updated.
- [ ] Affected Stitch foundations/representative screens re-rendered from existing Stitch HTML
  with the updated token config; `GENERATED.md` records the process.
- [ ] 2 px outline / 2 px offset retained.
- [ ] Regression test proves `#E06344` fails on Warm Sand/Hover/Inset and `#B13E22` passes all
  five surfaces.

## Risks

- Local Chromium/fonts/CDN rendering may drift pixels beyond the focus ring. Inspect outputs;
  if Chromium is unavailable, record the limitation rather than claiming re-render verification.
- Do not mutate the frozen Stitch Canvas project; repo docs/config + re-rendered screenshots are
  the design source of truth, and #316 maps the same token into production. The old Canvas seed
  must not be used for #313 without syncing to the updated repo files.
