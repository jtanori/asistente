# #105 — Actualizar ESLint a 10

**Fecha:** 2026-12-25  
**Estado:** Plan aprobado (ver `105-adversarial-review.md`) e implementado; verificación en el PR.  
**Issue:** #105 (`chore(deps): upgrade ESLint to 10`)  
**Milestone:** Production Ready V1  
**Base verificada:** `main` en `aa79a14` (después de #104).

---

## 1. Contexto

- Root `package.json`: `eslint` fijado `9.39.4` (devDependency);
  `eslint-config-next` `16.4.6`.
- `eslint.config.mjs` ya usa flat config (`defineConfig` + `nextCoreWebVitals` +
  `globalIgnores`), sin `.eslintrc`.
- Dependabot #101 propuso `eslint` 10.17.0 (cerrado; issue #105 lo trackea).
- `eslint-config-next@16.4.6` declara peer `eslint >=9.0.0`; sus plugins
  transitivos (`eslint-plugin-import@2.32.0`, `eslint-plugin-jsx-a11y@6.10.2`,
  `eslint-plugin-react@7.37.5`) aún listan peer máximo `^9`, aunque cargan y
  ejecutan reglas en ESLint 10 (verificado localmente en archivos TS y TSX).
- `eslint@10.17.0` engines: `^20.19 || ^22.13 || >=24` (compatible con baseline
  Node 24 LTS de #103).

## 2. Cambio

- Root `package.json`: `eslint` `9.39.4` → `10.17.0` (exacto, consistente con
  el estilo de versiones fijadas del repo).
- Regenerar `pnpm-lock.yaml` con pnpm 12.30.1 (sin cambios en
  `eslint.config.mjs` si no son necesarios).
- Sin cambios de configuración salvo que ESLint 10/CI lo exijan; evaluar
  warnings de peers de plugins como limitación upstream documentada (no se usa
  `peerDependencyRules` deprecado en pnpm 12).
- Nota de cambios/ajustes en PR.

## 3. Verificación

- Local focalizado:
  - `pnpm exec eslint apps/api/src/services/tenant-timezone.ts` y
    `pnpm exec eslint apps/dashboard/components/assistant/knowledge-tab.tsx scripts/dev.mjs`
    (verifica config/plugins TS/TSX/JS bajo ESLint 10);
  - `git diff --check`.
- CI (autoridad, Node 24): `pnpm verify` completo — `pnpm lint` sobre todo el
  repo, `pnpm typecheck`, unit/integration, build, E2E, audit gate, secrets.
- Deploy Railway en main.

## 4. Criterios de aceptación → evidencia

| Criterio | Evidencia |
|---|---|
| `pnpm lint` y `pnpm typecheck` en verde con ESLint 10 | ESLint 10.17.0 en manifest/lock; lint focalizado local; CI verify (lint + typecheck completos) en Node 24. |
| Configuración migrada/documentada si hay cambios incompatibles | Config flat existente funciona sin cambios; warning de peers upstream de plugins documentado en PR/adversarial review. |
| `pnpm verify` / CI en verde; referenciar/cerrar #101 | CI del PR/main; PR/commit referencia #101 (cerrado). |

## 5. Riesgos y mitigaciones

- **Plugins con peer máximo ^9:** no bloquean instalación/lint (`strict-peer`
  off); lint focalizado TS/TSX/JS pasó; CI lint completo valida; cuando los
  plugins publiquen soporte 10 se actualizarán en #106/futuro. No se añade
  configuración deprecada.
- **Reglas nuevas/removed en ESLint 10:** el gate CI completo fallará si hay
  regresiones; se ajustaría config/código en el mismo PR.
- **Lockfile grande:** cambio de major con múltiples transitivas; CI
  `--frozen-lockfile` + audit gate validan.
- **Node local 22:** warning de engine (baseline >=24); CI usa Node 24.
