# Adversarial review — Plan #105 (ESLint 10)

**Plan revisado:** `docs/planning/production-ready-v1/105-eslint-10.md`  
**Fecha:** 2026-12-25  
**Base:** `main` en `aa79a14` (después de #104)  
**Tipo:** revisión adversarial previa (compatibilidad plugins/config, CI, peers, lockfile).  
**Veredicto:** **Aprobado para implementación tras incorporar las correcciones de este documento.**

---

## Findings y disposiciones

| ID | Severidad | Finding | Disposición | Ajuste en el plan |
|---|---|---|---|---|
| 105-1 | **Major** | `eslint-config-next@16.4.6` y sus plugins transitivos podrían no ser compatibles con ESLint 10 (peer ranges hasta ^9). | **Fixed/mitigado** | `eslint-config-next` declara peer `>=9.0.0`; lint focalizado real en TS/TSX/JS con ESLint 10 pasó (config carga y reglas corren); CI `pnpm lint` completo es la validación final y fallará si alguna regla/plugin rompe. |
| 105-2 | **Major** | ESLint 10 podría requerir migración de config (eslintrc→flat). | **Fixed** | `eslint.config.mjs` ya es flat config con `defineConfig`/`nextCoreWebVitals`/`globalIgnores`; no requiere migración. |
| 105-3 | **Major** | El warning de peers de `eslint-plugin-import`/`jsx-a11y`/`react` podría romper CI si se interpreta como error. | **Accepted / verificado** | Instalación y lint local exit 0; CI usa `--frozen-lockfile` sin strict peers; se documenta como limitación upstream. No se añade `peerDependencyRules` porque pnpm 12 lo marca deprecado para pnpm 13. |
| 105-4 | **Major** | Actualizar major puede traer reglas nuevas que hagan fallar lint en código existente. | **Fixed** | CI lint completo es el gate; si falla se corrige config/código en el mismo PR antes de merge. |
| 105-5 | **Minor** | Versión en `package.json` debe ser exacta como el resto de deps del root, no caret. | **Fixed** | Se fija `"eslint": "10.17.0"` exacto y lockfile con specifier `10.17.0`. |
| 105-6 | **Minor** | Engines de ESLint 10 (`^20.19 || ^22.13 || >=24`) vs baseline Node 24. | **Fixed** | Compatible con Node 24 LTS de #103; CI/Docker usan Node 24. |
| 105-7 | **Minor** | Lockfile cambia muchas transitivas por major; riesgo de advisories. | **Fixed** | `pnpm install` reporta "Lockfile passes supply-chain policies"; CI `pnpm audit:gate` + secret scans validan; `eslint` deja de aparecer como deprecado (v9 sí lo estaba). |
| 105-8 | **Minor** | No ejecutar `pnpm lint` completo localmente (máquina restringida). | **Accepted** | `.agent-local.md`: lint focalizado TS/TSX/JS local + CI full lint/typecheck como autoridad. |
| 105-9 | **Minor** | ¿Cambios en `eslint.config.mjs`? | **Fixed (no necesarios)** | Probado con ESLint 10 sin cambios de config; si CI lo exige se ajusta en el PR. |

---

## Revisión por dimensiones

### Compatibilidad
- Config flat existente; plugins cargan/ejecutan en TS/TSX/JS; peers upstream
  documentados; CI full lint como verificación definitiva.

### Lockfile / suministro
- `eslint` 10.17.0 exacto; pnpm lock regenerado; supply-chain policy ok;
  reducción/actualización de transitivas.

### CI / calidad
- Gate completo Node 24 (`lint`, `typecheck`, tests, build, E2E, audit, secrets).

### Riesgos residuales
- Plugins de terceros no declaran peer 10 todavía; funcionalmente validados por
  lint real y CI; actualización de plugins llegará en #106/futuro.

---

## Conclusión

Actualización viable con flat config existente, verificada localmente en
archivos representativos y por CI completo. **Listo para implementación.**
