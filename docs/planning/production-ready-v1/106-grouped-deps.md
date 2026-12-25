# #106 — Actualizaciones agrupadas minor/patch

**Fecha:** 2026-12-25  
**Estado:** Plan aprobado (ver `106-adversarial-review.md`) e implementado; verificación en el PR.  
**Issue:** #106 (`chore(deps): apply grouped minor/patch dependency updates`)  
**Milestone:** Production Ready V1  
**Base verificada:** `main` en `88ba2d7` (después de #105).

---

## 1. Contexto

Dependabot #98 agrupó 12 actualizaciones minor/patch (cerrado; issue #106).
`postcss` 8.5.35 ya estaba resuelto en #88; `eslint` ya está en 10.17.0 (#105)
y `postgres` en 4.3.0 (#104). Actualizaciones pendientes exactas del grupo:

- React/react-dom 19.2.6 → 19.3.1 (root) y `^19.3.1` (dashboard);
- `@types/react` 19.2.14 → 19.3.4 (root) y `^19.3.4` (dashboard);
  `@types/react-dom` 19.2.3 → 19.3.0 (root) y `^19.3.0` (dashboard);
- `tailwindcss` / `@tailwindcss/postcss` 4.1.17 → 4.3.5 (root);
- `drizzle-orm` 0.45.2 → 0.45.4 (root, api, database);
- `drizzle-kit` 0.31.10 → 0.31.11 (root) y `^0.31.11` (database);
- `pg` 8.20.0 → 8.23.1 y `@types/pg` 8.18.0 → 8.23.1 (root);
- `eslint-config-next` 16.4.6 → 16.5.3 (root).

## 2. Cambio

- Aplicar esas versiones exactas en los 4 manifests (`package.json`,
  `apps/api/package.json`, `apps/dashboard/package.json`,
  `packages/database/package.json`) y regenerar `pnpm-lock.yaml` con pnpm
  12.30.1.
- Mantener `postgres` override workspace 4.3.0 (#104) y `postgres` `^4.3.0` en
  database; mantener `eslint` 10.17.0 (#105) y `postcss` 8.5.35.
- No se esperan cambios de código; si typecheck/build/lint/E2E detectan
  incompatibilidades se ajustan en el mismo PR.
- `next` root queda en 16.4.6 (Dependabot #98 no lo incluyó); `eslint-config-next`
  16.5.3 se valida con lint focalizado y CI lint completo. Dashboard mantiene
  Next 15.5.31 (su propio rango `^15.1.6`).

## 3. Verificación

- Local focalizado:
  - `pnpm exec eslint apps/dashboard/components/assistant/knowledge-tab.tsx apps/api/src/services/tenant-timezone.ts`
    (config `eslint-config-next@16.5.3` + ESLint 10 en TS/TSX);
  - `pnpm --filter @ab/api typecheck` y `pnpm --filter @ab/dashboard typecheck`;
  - `git diff --check`.
- CI (autoridad, Node 24): `pnpm verify` completo — install frozen lockfile,
  typecheck, lint, unit/integration, dashboard build, routes smoke, Playwright
  E2E, audit gate, secret scans; deploy Railway en main.

## 4. Criterios de aceptación → evidencia

| Criterio | Evidencia |
|---|---|
| Dependencias actualizadas y lockfile consistente (`pnpm install --frozen-lockfile` en CI) | Manifests + lockfile regenerado; supply-chain policies ok; CI install frozen. |
| `pnpm verify` / CI en verde (typecheck, lint, tests, build, E2E, audit, secrets) | CI del PR/main. |
| Referenciar/cerrar #98 con notas de cambios relevantes | PR/commits referencian #98 (cerrado) y notas en body. |

## 5. Riesgos y mitigaciones

- **React 19.3.1/types nuevos:** typecheck dashboard/API local y CI build/E2E
  validan.
- **Tailwind 4.3.5 + postcss:** build dashboard en CI valida; versiones
  alineadas.
- **Drizzle 0.45.4 + postgres override:** lock verificado con variante única
  `drizzle-orm@0.45.4(...)(postgres@4.3.0)`; API/database typecheck.
- **eslint-config-next 16.5.3 con Next root 16.4.6:** lint focalizado local y CI
  lint completo validan; si hay incompatibilidad se ajusta en el PR.
- **Peer warnings upstream de plugins ESLint en 10:** documentados en #105;
  lint real y CI validan.
- **Máquina local Node 22:** warning de engine (baseline >=24); CI usa Node 24.
