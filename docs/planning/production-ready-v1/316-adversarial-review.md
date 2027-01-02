# Adversarial review — #316

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Blocker: production focus rings still use 3 px/`/50` outline and 3 px/`/50` input/select/textarea rules; #316 only mapped `--ring`, so #315 geometry/contrast was not actually achieved. | **Fixed in plan:** explicit scope amendment to update base `:focus-visible` (2 px solid ring, 2 px offset, no `/50`), `.auth-shell`, and shared `input`/`textarea`/`select`/`input-group` focus classes; audit remaining `ring-[3px]`/`ring/50`; add E2E focus computed-style/contrast assertion. |
| 2 | Blocker: frozen `--primary` `#C84B2C` as normal text fails AA on canvas/inset/hover/sand and on brand soft (`bg-accent text-primary` 4.07:1); plan claimed no component changes. | **Fixed in plan:** added `--link`/`--color-link: #96331B` (passes AA on all supported light surfaces), scope amendment for class-only migration of exact normal-text `text-primary` on light/warm/soft surfaces to `text-link`, audit dark-surface exceptions, and contract pair `--link` on surfaces ≥4.5. |
| 3 | Blocker: #315 screenshot re-render was not reproducible from a clean checkout. | **Fixed in plan (separate #315 plan):** exact artifact paths/download fallback, renderer command, 8-screen table, and fail-closed instruction. |
| 4 | Major: lowering local background/foreground threshold 15→13.5 would make official ACME checker claim false. | **Fixed in plan:** explicit scope amendment documenting frozen `#292522`/`#F7F5F2` = 13.96:1 (still AAA), local min becomes 13.5, and README/adoption-plan must stop claiming official `check-theme.mjs --light-only` passes unless rerun; no hidden contract weakening. |
| 5 | Major: new frozen semantic mappings/aliases underspecified; parity gate needs exact `var(--target)` and top-level declarations; existing `--ws-success-soft-foreground` omitted. | **Fixed in plan:** exact alias/`@theme inline` mapping scheme added, all existing primitives retained/remapped including `--ws-success-soft-foreground`, typography `@theme` variable names/line-height/weight specified, plus tests for every new token/mapping resolution. |
| 6 | Major: frozen names (`muted`, `secondary`, `success`) diverge from ACME surface/status names, so future screens copying frozen classes get wrong colors. | **Fixed in plan:** explicit translation table (frozen → production token), documented compatibility remaps, and parity/guard test against bare `text-muted`/`text-secondary` usage; future screen issues must consume production names. |
| 7 | Major: status contrast pairs contradicted frozen guidance (white on success/warning solids fails; `text-warning` icon on soft fails ~2.89:1). | **Fixed in plan:** exact pair list separates AA text pairs from graphical `min: 3` solids; never asserts white-on-success-solid/warning-solid; remaps ACME `--success` to `#166542` with `--success-solid` `#1F8A5B`; updates Alert icons to paired soft-foreground tokens. |
| 8 | Major: plan reintroduced `#E06344` via decorative terracotta, contradicting #315 removal and frozen source. | **Fixed in plan:** keep existing `--ws-brand-terracotta-decorative: #b85c4a` unchanged; `#E06344` is not introduced anywhere in production. |
| 9 | Minor: "116 pinned required tokens" count is factually wrong (manifest has 87 tokens, 52 mappings, 28 pairs). | **Fixed in plan:** exact counts recorded; docs/README/issue acceptance to state exact counts after additions instead of 116. |
| 10 | Major: negative-control fixture could use white surface where `#E06344` passes 3:1; no production focus/rendered contrast E2E. | **Fixed in plan:** fixture explicitly tests `#E06344` against Warm Sand/Hover/Inset at `min: 3` and asserts failure; positive `#B13E22` passes all five; adds exact `ui-quality.spec.ts` pairs and real button/input focus computed-style/contrast test. |
| 11 | Minor: uppercase vs lowercase hex assertions could fail strict `parseDeclarations` comparisons. | **Fixed in plan:** lowercase canonical convention for `theme.css`, tests and plans. |
| 12 | Minor: stale preview sources (`preview.css`, fallback config, components.md, tokens.css) were unclassified. | **Fixed in plan:** explicitly classified as non-production historical exploration references and deferred; PR records classification so future screen work does not copy them. |
| 13 | Major: existing components use `text-warning`/other solid status colors as icons/text on soft fills; some fall below 3:1 graphical or 4.5 AA. | **Fixed in plan:** status icon compatibility update in `alert.tsx` plus explicit semantic text/soft pairs in contract; audit `text-warning`/solid status text usage and record/fix in-scope only where needed for contrast; no layout changes. |

## Round 2

Re-checked:
- exact token/alias/mapping scheme vs `check-token-parity.mjs` `var(--target)` requirement and top-level declarations;
- contrast math for `#B13E22` focus ring (all five surfaces), `#96331B` link on all surfaces, status solids/soft pairs, and background/foreground 13.96:1;
- link/focus/status class migration boundaries and no behavior/layout scope creep;
- contract deviation/official-checker claim correction;
- test failure proofs and exact E2E pairs;
- frozen semantic-name translation table and preview-fixture classification.

No further findings.
