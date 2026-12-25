# #103 — Baseline de Node.js a LTS soportado

**Fecha:** 2026-12-25  
**Estado:** Plan aprobado (ver `103-adversarial-review.md`) e implementado; verificación en el PR.  
**Issue:** #103 (`chore(runtime): upgrade Node baseline to a supported LTS (CI, Dockerfiles, engines)`)  
**Milestone:** Production Ready V1  
**Base verificada:** `main` en `be4b5fe` (después de #79).

---

## 1. Estado actual

- `apps/api/Dockerfile` y `apps/dashboard/Dockerfile`: `FROM node:20-alpine`.
- `.github/workflows/ci.yml` (verify y deploy-railway) y
  `.github/workflows/screenshots.yml`: `actions/setup-node@v7` con
  `node-version: 20`.
- `package.json`: `"engines": { "node": ">=20.19.0" }`.
- Node 20 salió de soporte (EOL abril 2026). Dependabot abrió #89/#94
  proponiendo `node:26-alpine`; ambos PRs están cerrados y este issue pide
  elegir una LTS soportada y alinear runtime.
- Documentación desactualizada: `README.md` (≥20.19),
  `AGENTS.md` (≥20.19), `docs/deployment/local-setup.md` (≥20, CI usa 20).
- `apps/api/src/env.ts` / `scripts/load-env.ts` conservan un fallback para
  `process.loadEnvFile` escuchando a "Node 20"; el fallback sigue siendo inocuo
  en Node 24.

---

## 2. Decisión: Node 24 LTS

Se elige **Node 24** (`node:24-alpine`, `node-version: 24`,
`engines.node: ">=24.0.0"`):

- Es una línea LTS soportada (mantenimiento hasta abril 2028), con adopción
  amplia en Next 15.5.31, Playwright, pnpm 12.30.1, Drizzle y toolchain actual.
- Node 26 es más nuevo y menos validado con la combinación actual de
  dependencias/CI; los PRs de Dependabot #89/#94 (26-alpine) ya están cerrados.
- Node 22 (sandbox local) queda por debajo del nuevo mínimo; `engines` es la
  fuente de verdad y CI/Docker usan 24. Documentar el requisito permite al
  desarrollador local cambiar a 24; no se cambia código por versión.

Nota: no se agrega `.nvmrc` para mantener el cambio acotado a lo pedido
(manifests/CI/Docker/docs); puede añadirse si el equipo lo requiere.

---

## 3. Cambios previstos

### Modificados
- `apps/api/Dockerfile`: `FROM node:24-alpine AS base`.
- `apps/dashboard/Dockerfile`: `FROM node:24-alpine AS base`.
- `.github/workflows/ci.yml`: `node-version: 24` en jobs `verify` y
  `deploy-railway`.
- `.github/workflows/screenshots.yml`: `node-version: 24`.
- `package.json`: `engines.node` → `">=24.0.0"`.
- `README.md`, `AGENTS.md`, `docs/deployment/local-setup.md`: requisito Node 24
  LTS / CI usa 24.
- Comentarios en `apps/api/src/env.ts` y `apps/api/scripts/load-env.ts`:
  referirse a runtimes previos a 21.7 en vez de "Node 20 (CI)".
- `docs/planning/production-ready-v1/103-node-runtime.md` +
  `103-adversarial-review.md`.

### Sin cambios
- Dependencias npm/lockfile, código funcional, schema, Railway config,
  `scripts/verify.sh` y pasos del gate.

---

## 4. Verificación

- Local: `node --check scripts/*.mjs` (si aplica), `pnpm typecheck` focalizado
  o no ejecutado si la máquina está restringida; `git diff --check`; revisión
  de consistencia (`grep` sin `node:20`/`node-version: 20` en Docker/CI).
- CI (autoridad): `pnpm verify` completo en Node 24 (typecheck, lint, tests,
  dashboard build, routes smoke, Playwright E2E, workflow checks, audit gate,
  secret scan, gitleaks); deploy Railway en main queda pendiente de validación
  tras el merge.
- No se ejecuta Docker build local (sin Docker en sandbox de máquina
  restringida); CI/validación de Dockerfile por CI/Railway.

## 5. Criterios de aceptación → evidencia

| Criterio | Evidencia |
|---|---|
| Dockerfiles, CI y engines usan la misma versión LTS soportada | `node:24-alpine` en ambos Dockerfiles, `node-version: 24` en workflows, `engines.node >=24.0.0`. |
| `pnpm verify` / CI en verde (build, E2E, integración) | Gate completo en CI del PR + main. |
| Deploy de Railway validado o documentado | CI main `deploy-railway` (cuando aplique) y documentación de que la imagen usa Node 24; sin cambio de config Railway. |
| Referenciar/cerrar #89 y #94 | PR body y commits referencian #89/#94 (ya cerrados); baseline Node 24 los reemplaza. |

## 6. Riesgos y mitigaciones

- **Incompatibilidad de toolchain con Node 24:** CI completo corre build,
  Playwright, integración y audit; si falla se ajusta dependencia/código dentro
  del mismo PR o se reevalúa Node 26 con evidencia.
- **Imagen Alpine + pnpm:** se mantiene `npm install -g pnpm@12.30.1` y
  `corepack enable`; Node 24 alpine incluye npm/corepack compatibles.
- **Diferencia local (Node 22) vs CI (24):** se documenta el requisito; no se
  cambia lógica. La verificación local de typecheck/lint no depende de APIs
  nuevas de Node 24.
- **Deploy Railway:** no cambia `railway.json`/Docker build context; el deploy
  valida la imagen Node 24 en main.
