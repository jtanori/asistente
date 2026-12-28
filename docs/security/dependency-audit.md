# Dependency audit — production dependencies

Source: `pnpm audit --prod` / `pnpm audit:gate` (2026-12-28), pnpm 12.30.1, Node 22.

```
$ pnpm audit --prod
No known vulnerabilities found
```

Full audit (`pnpm audit`, production + development dependencies) also reports
0 advisories after the same upgrades.

2026-12-28: added `@radix-ui/react-tabs` and `@radix-ui/react-alert-dialog`
for the ACME legal editor components; `pnpm audit:gate` reports 0 advisories.

> History: `bcrypt → @mapbox/node-pre-gyp → tar` critical was removed by
> replacing `bcrypt` with `bcryptjs` (31 → 5 advisories). The remaining 5
> production advisories (4 postcss, 1 zod) and the development-tooling
> advisories (vitest/@vitest/mocker, tinypool, esbuild) were resolved in #88
> by upgrading zod to 4.6.7 (with openai ^6.49.0 for zod-4 peer compatibility;
> openai 7 requires Node 22+, so the Node runtime upgrade stays in #103),
> vitest to 4.1.12, postcss to 8.5.35 (root + pnpm-workspace overrides for
> transitive Next pins), and overriding `@esbuild-kit/core-utils`'s esbuild
> pin to 0.25.12. Root `engines.node` was tightened to `>=20.19.0` to match
> Vite 7.3.8's minimum supported Node 20 line.

## Resolved advisories

| Package | Advisories | Resolution |
|---|---|---|
| `zod` | GHSA-mrhx-c7xc-m3w5 (high, memory exhaustion on oversized constrained collections) | Upgraded `zod` 3.23.8 → 4.6.7 in `packages/config`, `packages/ai` and `apps/api`; `openai` 4.104.0 → 6.49.0 because openai 4 peers on zod 3 and openai 7 requires Node 22+ (runtime upgrade tracked in #103). Unit tests and typecheck cover the Zod 4 behavior. |
| `postcss` | GHSA-qx2v-qp2m-jg93 (moderate), GHSA-6g55-p6wh-862q (high), GHSA-fxqj-rqcc-2cmp (moderate), GHSA-r28c-9q8g-f849 (high) | Root `postcss` 8.5.23 → 8.5.35 plus a `pnpm-workspace.yaml` override to 8.5.35 for transitive copies pinned by Next (`next@15` pinned 8.4.31, `next@16` pinned 8.5.23). |
| `vitest` / `@vitest/mocker` | GHSA-82fw-gwwq-j7x9 (moderate), GHSA-qxg6-89mg-rqv8 (moderate) | Upgraded `vitest` 3.2.7 → 4.1.12 in all workspaces (4.1.12 is the first patched version for GHSA-qxg6-89mg-rqv8). Test typing updated for Vitest 4. |
| `tinypool` | GHSA-5gmw-xhrv-c9v3 (critical), GHSA-85c8-ppgw-ccpr (critical) | Removed from the dependency graph by the Vitest 4 upgrade (Vitest 3 was the only path to tinypool 1.1.1). |
| `esbuild` | GHSA-67mh-4wv8-2f99 (moderate, dev server request leak) | Overrode the transitive `@esbuild-kit/core-utils > esbuild` pin 0.18.20 → 0.25.12 (used by drizzle-kit; fixed in 0.25.0). |

## Standing rules

- `pnpm audit --prod` runs in CI (`pnpm audit:gate`, `.github/workflows/ci.yml`);
  a **critical** or **high** advisory that is reachable at runtime blocks the
  pipeline rather than being documented here.
- The allow-list in `scripts/audit-gate.mjs` is empty today. Any new advisory
  must be triaged in this file with rationale and a review trigger before
  adding it to the allow-list; silence is not acceptance.
- Runtime-reachable input is still bounded by design: `bodyLimit` 100 KiB,
  rate-limited auth, signature-verified webhook, JWT on `/api/*`.
- Re-run this file's audit block after every dependency change and update the
  table in the same commit.
