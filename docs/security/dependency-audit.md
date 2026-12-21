# Dependency audit — production dependencies

Source: `pnpm audit --prod` (2026-12-21), pnpm 12.30.1, Node 22.

```
$ pnpm audit --prod
5 vulnerabilities found
Severity: 2 moderate | 3 high | 0 critical

--- moderate | postcss | PostCSS has XSS via Unescaped </style> in its CSS Stringify Output
     https://github.com/advisories/GHSA-qx2v-qp2m-jg93
     paths: ['apps__dashboard>next>postcss']
--- high | postcss | Arbitrary file read and information disclosure via attacker-controlled
              sourceMappingURL in CSS comments
     https://github.com/advisories/GHSA-6g55-p6wh-862q
     paths: ['apps__dashboard>next>postcss']
--- moderate | postcss | Incomplete fix of GHSA-6g55-p6wh-862q — attacker-controlled
              sourceMappingURL reads arbitrary .map files when `from` is unset
     https://github.com/advisories/GHSA-fxqj-rqcc-2cmp
     paths: ['apps__dashboard>next>postcss']
--- high | postcss | Path Traversal in Previous Source Map Auto-Loading (sourceMappingURL)
              leads to Arbitrary .map File Disclosure
     https://github.com/advisories/GHSA-r28c-9q8g-f849
     paths: ['apps__dashboard>next>postcss']
--- high | zod | Zod can exhaust memory while validating oversized constrained collections
     https://github.com/advisories/GHSA-mrhx-c7xc-m3w5
     paths: ['apps__api>zod', 'packages__ai>zod']

metadata: {'info': 0, 'low': 0, 'moderate': 2, 'high': 3, 'critical': 0}
```

> History: the **critical** advisory from the audit pass (`tar`, via
> `bcrypt → @mapbox/node-pre-gyp`) is gone after replacing `bcrypt` with
> `bcryptjs`. 31 vulnerabilities → 5.

## Triage

| Package | Advisories | Dependency path | Exploitability in this deployment | Decision | Review trigger |
|---|---|---|---|---|---|
| `postcss` | 2 high, 2 moderate (source-map / `</style>` injection) | `apps/dashboard → next → postcss` | **Build time only.** postcss runs while compiling our own first-party CSS. There is no path for an attacker to supply a stylesheet, a `from` option, or a `sourceMappingURL` — the dashboard never processes user- or customer-provided CSS. Not reachable at runtime (Next serves pre-built assets). | **Accept** | Next.js upgrade (pick up the patched transitive postcss), or any future build step that ingests untrusted CSS |
| `zod` | 1 high (memory exhaustion on oversized constrained collections) | `apps/api → zod`, `packages/ai → zod` | **Partially reachable, mitigated.** An unauthenticated caller could post a large payload to a zod-validated route. Mitigations already in place: Fastify `bodyLimit: 100 KiB` (C/M5) bounds any input; `/auth/login` and `/auth/change-password` are rate-limited at 10/min/IP; every other validated route sits behind JWT authentication; the webhook is HMAC-verified before any zod parse of its shape. Residual risk: a 100 KiB constrained array is still work for the validator, but bounded and cheap. | **Accept for the pilot** — fix at the next zod bump (3.23.8 → 3.25.x is peer-compatible with `openai@^4`; no code change expected) | Any report of CPU/memory spikes on validated endpoints, or the next `pnpm audit` run |

## Standing rules

- `pnpm audit --prod` runs in CI (`.github/workflows/ci.yml`); a **critical** or
  **high** advisory that is *reachable at runtime* blocks the pipeline rather than
  being documented here.
- Runtime-reachable input is bounded by design: `bodyLimit` 100 KiB, rate-limited
  auth, signature-verified webhook, JWT on `/api/*`.
- Re-run this file's audit block after every dependency change and update the
  table in the same commit.
