# Adversarial review — #315

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Re-render step was non-reproducible: Stitch HTML is gitignored and only PNGs are in the repo. | **Fixed in plan:** documented exact local artifact paths, recorded workflow artifact download fallback (`53221418598`/`53232848981`/`53234874488`), exact `captureHtmlScreenshot` invocation, and fail-closed instruction if HTML/Chromium is unavailable. |
| 2 | Affected screens/screenshots were left open-ended ("likely 00b/representative screens"). | **Fixed in plan:** inspected saved HTML; enumerated all 8 prompts/screens with visible static focus-ring specimens/rings and mapped each source HTML + target PNG (1, 2, 15, 16, 18, 26, 32, 40). |
| 3 | Re-rendering from the updated config could change pixels beyond the focus ring; local Chromium/font/CDN drift could go unnoticed. | **Fixed in plan:** requires before/after dimension (1440 px) and visual inspection plus size/pixel-diff review; records any token-driven drift; requires recording a limitation instead of claiming re-render if unavailable. |
| 4 | Historical Stitch Canvas seed still contains old `#E06344`; #313 mobile pass could inherit it. | **Fixed in plan:** explicitly records handoff in #313/GENERATED.md that mobile pass must use updated repository `DESIGN.md` + `tailwind.config.js`; no paid Canvas mutation/generation. |
| 5 | Test could only assert docs text, not prove the contrast gate fails. | **Fixed in plan:** test computes contrast against all five surfaces, includes negative control proving `#E06344` fails Warm Sand/Hover/Inset, and asserts 2 px / 2 px offset documentation. |
| 6 | Prompt/node hashes could be accidentally changed by screenshot re-render. | **Fixed in plan:** states `PROMPTS.md` is unchanged so node IDs/prompt hashes stay unchanged; no new Stitch generation. |

## Round 2

Re-checked token choice (`#B13E22` passes all five surfaces with ≥4.43:1), exact screenshot map,
artifact reproducibility/fallback, no-Canvas-mutation boundary, test failure proof, and #313
handoff. No further findings.
