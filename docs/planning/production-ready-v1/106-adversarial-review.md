# Adversarial review — Plan #106 (grupo minor/patch)

**Plan revisado:** `docs/planning/production-ready-v1/106-grouped-deps.md`  
**Fecha:** 2026-12-25  
**Base:** `main` en `88ba2d7` (después de #105)  
**Tipo:** revisión adversarial previa (compatibilidad, lockfile, React/Tailwind/ESLint/Drizzle, CI).  
**Veredicto:** **Aprobado para implementación tras incorporar las correcciones de este documento.**

---

## Findings y disposiciones

| ID | Severidad | Finding | Disposición | Ajuste en el plan |
|---|---|---|---|---|
| 106-1 | **Major** | React 19.3.1 / types 19.3.x pueden romper typecheck o runtime dashboard/Next 15.5.31. | **Fixed/mitigado** | Next 15.5.31 peer React `^19`; typecheck dashboard/API local + CI build/E2E completos validan; ajustar si falla. |
| 106-2 | **Major** | `eslint-config-next@16.5.3` va un minor por delante de root `next@16.4.6`; podría requerir coordinar versiones. | **Accepted / verificado** | Dependabot #98 actualizó solo eslint-config-next; Next root no está en el grupo. Lint focalizado con config 16.5.3 + ESLint 10 pasó; CI `pnpm lint` completo valida; si falla se coordina/ajusta en el PR. |
| 106-3 | **Major** | Drizzle 0.45.4 + postgres 4.3.0 override podrían volver a duplicar variante peer o romper tipos. | **Fixed** | Lock muestra solo `drizzle-orm@0.45.4(@types/pg@8.23.1)(pg@8.23.1)(postgres@4.3.0)` en root/api/database; typechecks y CI integración validan. |
| 106-4 | **Major** | Tailwind/PostCSS 4.3.5 podría romper build CSS del dashboard. | **Fixed/mitigado** | `tailwindcss` y `@tailwindcss/postcss` alineados 4.3.5, `postcss` 8.5.35; CI dashboard build + screenshots/E2E validan. |
| 106-5 | **Major** | Lockfile grande con múltiples transitivas; riesgo de audit/advisory o install frozen. | **Fixed** | `pnpm install` reporta supply-chain policy ok y lock generado con pnpm 12.30.1; CI `--frozen-lockfile`, `pnpm audit:gate` y secret scans validan. |
| 106-6 | **Minor** | Actualizaciones ya resueltas (`postcss`, `eslint`, `postgres`) no deben degradarse. | **Fixed** | Se mantienen `postcss 8.5.35`, `eslint 10.17.0`, `postgres ^4.3.0`/override 4.3.0. |
| 106-7 | **Minor** | `pg` y `@types/pg` deben ir alineados (8.23.1). | **Fixed** | Ambos fijados 8.23.1 en root. |
| 106-8 | **Minor** | `drizzle-kit` tiene spec exacto en root y caret en database. | **Fixed** | Root `0.31.11`, database `^0.31.11` (consistente con estilo existente). |
| 106-9 | **Minor** | Sin tests unitarios nuevos para bumps; los gates existentes cubren. | **Accepted** | Actualizaciones minor/patch; CI completo (unit/integration/build/E2E/audit) es evidencia; no cambios funcionales esperados. |
| 106-10 | **Minor** | Peer warnings upstream de plugins ESLint 10. | **Accepted / documentado** | Ya documentado en #105; no bloquea lazy install/lint; CI lint completo verde en #127. |

---

## Revisión por dimensiones

### Compatibilidad
- React/types/drizzle/pg/tailwind/eslint-config-next alineados a versiones del
  grupo; Next dashboard intacto; Next root intacto; postgres override preservado.

### Lockfile / suministro
- 4 manifests + lock regenerado; supply-chain ok; instalación frozen en CI.

### Calidad / build
- Typechecks focalizados locales + CI full (lint, typecheck, tests, build,
  routes smoke, E2E, audit, secrets).

### Riesgos residuales
- `eslint-config-next` 16.5.3 vs Next 16.4.6 root: validado por lint real/CI.
- Peer warnings upstream de plugins (ya conocidos #105).

---

## Conclusión

Grupo de actualizaciones minor/patch coherente y cubierto por gates existentes.
**Listo para implementación.**
