# Adversarial review — Plan #103 (Node LTS baseline)

**Plan revisado:** `docs/planning/production-ready-v1/103-node-runtime.md`  
**Fecha:** 2026-12-25  
**Base:** `main` en `be4b5fe` (después de #79)  
**Tipo:** revisión adversarial previa (runtime, CI, Docker, engines, despliegue, alcance).  
**Veredicto:** **Aprobado para implementación tras incorporar las correcciones de este documento.**

---

## Findings y disposiciones

| ID | Severidad | Finding | Disposición | Ajuste en el plan |
|---|---|---|---|---|
| 103-1 | **Major** | Elegir Node 26 por el bump automático de Dependabot podría romper toolchain/Playwright/Next no validado y no está claro que sea LTS en el momento de la release. | **Fixed** | Se elige Node 24 LTS con soporte hasta 2028 y compatibilidad conocida; se documenta que #89/#94 (26-alpine) quedan reemplazados/cerrados. |
| 103-2 | **Major** | Cambiar solo Dockerfiles y no CI/engines dejaría divergencia (CI en 20, Docker en 24, `pnpm install` local permitiendo 20). | **Fixed** | Se actualizan ambos Dockerfiles, los 3 `node-version` de workflows (`ci.yml` x2, `screenshots.yml`), `package.json engines.node >=24.0.0` y docs (README, AGENTS, local-setup). |
| 103-3 | **Major** | CI en Node 24 podría fallar en build/E2E/integración por APIs o binarios; el PR no debe declararse listo sin gate completo. | **Fixed** | Verificación por `pnpm verify` completo en CI del PR; deploy Railway en main queda pendiente de validación tras merge. |
| 103-4 | **Major** | `pnpm@12.30.1` global en imagen Alpine podría no ser compatible con Node 24 o romper permisos de usuario `node`. | **Fixed** | Se conserva el mecanismo existente (`npm install -g pnpm@12.30.1` en `/usr/local`, usuario `node`); CI/`pnpm verify` valida; deploy en main queda pendiente tras merge; sin cambios de estructura. |
| 103-5 | **Minor** | Comentarios `Node 20 (CI)` en `env.ts`/`load-env.ts` quedan obsoletos; el fallback de `process.loadEnvFile` sigue siendo útil para runtimes <21.7. | **Fixed** | Se actualizan comentarios a "pre-21.7" sin retirar el fallback. |
| 103-6 | **Minor** | `docs/CLOSE-OUT-REPORT.md` y `docs/security/dependency-audit.md` mencionan Node 20/22 histórico. | **Accepted** | Son reportes/histórico de la release previa; se actualizan solo docs operativos actuales (README, AGENTS, local-setup). No se falsifica el histórico. |
| 103-7 | **Minor** | Máquina local/sandbox tiene Node 22 (<24) y no puede correr Docker ni gate completo. | **Accepted / documentado** | `.agent-local.md`: checks focalizados localmente; CI corre Node 24 con gate completo y deploy; se documenta requisito ≥24 en docs. |
| 103-8 | **Minor** | ¿Se debe añadir `.nvmrc`? | **Rejected (scope)** | No pedido por la aceptación; se mantiene diff acotado. Puede añadirse en follow-up si se adopta nvm en el equipo. |
| 103-9 | **Minor** | El deploy Railway no se puede validar en PR (solo main). | **Accepted** | Se documenta; CI main ejecuta `deploy-railway` y el job usa Node 24/CLI; la imagen se construye con Dockerfile actualizado. |
| 103-10 | **Minor** | No hay cambio de dependencias/lockfile; el issue lo pide fuera de alcance. | **Fixed** | Sin cambios npm/lockfile; `pnpm install --frozen-lockfile` en CI sigue válido. |

---

## Revisión por dimensiones

### Alcance
- Solo runtime/config/docs/CI; sin lógica de negocio, API, schema ni dependencias.

### Compatibilidad y seguridad
- Node 24 LTS actualizado con parches de seguridad; se mantienen versiones
  exactas de pnpm y mecanismo de instalación.
- Gate completo (incluido audit/secret scan) en Node 24 antes de merge.

### Despliegue
- Dockerfiles usan `node:24-alpine` en API y dashboard; Railway build context
  sin cambios; deploy en main **pendiente de validación tras el merge**.

### Tests
- `pnpm verify` completo en CI del PR (Node 24); deploy main pendiente de
  validación tras el merge; consistencia grep sin referencias activas a
  `node:20` en Docker/CI.

---

## Conclusión

El cambio es acotado, coherente en CI/Docker/engines y verificable con el gate
completo. **Listo para implementación.**


---

## Revisión post-implementación — CodeRabbit round 1 (PR #124)

| ID | Severidad | Finding | Disposición | Evidencia |
|---|---|---|---|---|
| CR-103-1 | **Minor** | `103-adversarial-review.md` afirmaba “deploy en main validado” cuando la validación Railway queda pendiente hasta el merge. | **Fixed** | Texto actualizado a “pendiente de validación tras el merge” en dimensiones y tabla; el estado real se registra en el PR/main. |
