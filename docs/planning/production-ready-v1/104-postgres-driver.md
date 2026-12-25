# #104 — Actualizar driver `postgres` a 4.x

**Fecha:** 2026-12-25  
**Estado:** Plan aprobado (ver `104-adversarial-review.md`) e implementado; verificación en el PR.  
**Issue:** #104 (`chore(deps): upgrade postgres driver to 4.x`)  
**Milestone:** Production Ready V1  
**Base verificada:** `main` en `7a25578` (después de #121).

---

## 1. Contexto

`packages/database` depende de `postgres: ^3.4.5` (resuelto 3.4.11).
Dependabot abrió #100 para 4.3.0 (cerrado, issue #104 lo trackea). `drizzle-orm`
0.45.2 declara peer `postgres >=3`, por lo que 4.x está soportado. No hay
advisory de seguridad; es salto mayor con posibles cambios de comportamiento
(URL/opciones, tipos, prepare/transacciones, cierre de conexiones).

Uso actual del driver:
- `packages/database/src/client.ts`: `postgres(url)` para crear cliente,
  `drizzle(client)` y `client.end({ timeout: 5 })` en shutdown.
- `packages/database/src/migrate.ts`: `runMigrations` usa `createDb`.
- No se usan APIs avanzadas de postgres-js directamente en otros paquetes.

`postgres@4.3.0` requiere Node `>=18` (compatible con baseline Node 24 LTS).

## 2. Cambio

- Actualizar `packages/database/package.json`: `postgres` `^3.4.5` → `^4.3.0`.
- Forzar en `pnpm-workspace.yaml` (overrides) `postgres: 4.3.0` y regenerar
  `pnpm-lock.yaml` con pnpm 12.30.1: `apps/api` resolvía Drizzle contra
  `postgres@3` mientras `@ab/database` contra 4, creando dos identidades de
  tipos incompatibles (`PgColumn`/`SQL` privadas). El override deja una sola
  variante `drizzle-orm@0.45.2(...)(postgres@4.3.0)` para todos los importers.
- Sin cambios de código funcional; si typecheck/tests detectan diferencias de
  comportamiento se ajustan dentro del mismo PR.
- Nota de breaking changes/ajustes documentada en el PR.

## 3. Verificación

- Local focalizado:
  - `pnpm --filter @ab/database test` (unit tests del paquete);
  - `pnpm --filter @ab/database typecheck` y `pnpm --filter @ab/api typecheck`
    (confirman una única identidad drizzle/postgres 4);
  - test de integración API que ejercita transacciones/savepoints/triggers
    (`knowledge-audit.integration.test.ts`) contra Postgres real;
  - `git diff --check`.
- CI (autoridad): `pnpm verify` completo con Node 24 (unit + integración API
  completa contra Postgres, build dashboard, E2E, audit gate, secret scans) y
  deploy Railway en main.

## 4. Criterios de aceptación → evidencia

| Criterio | Evidencia |
|---|---|
| `postgres` actualizado a 4.x sin errores de tipos | `packages/database/package.json` `^4.3.0`; `pnpm list postgres -r` → 4.3.0; typecheck API/database. |
| Tests unitarios e integración en verde contra Postgres real | Tests focalizados locales + `pnpm verify` CI. |
| `pnpm verify` / CI en verde y notas de breaking changes/ajustes en PR | CI del PR/main + notas en PR body. |

## 5. Riesgos y mitigaciones

- **Cambios de opciones/URL en v4:** solo se pasa `url` y `end({timeout})`
  equivalente; integración real valida conexión/migraciones/transacciones.
- **Compatibilidad drizzle:** peer `>=3`; mismo `drizzle-orm` 0.45.2; tests de
  integración cubren nested transactions/savepoints.
- **Lockfile/peer resolution:** override workspace `postgres: 4.3.0` evita
  variantes mixtas 3/4 en `drizzle-orm`; `pnpm list postgres -r` confirma 4.3.0
  y lock solo contiene la variante 4.3.0; CI instala con `--frozen-lockfile`.
- **Shutdown:** `end({ timeout: 5 })` validado por suite unitaria/CI
  (`shutdown.test.ts` en CI); si v4 cambia semántica se ajusta.
- **Node local 22:** warning de engine (baseline >=24); CI usa Node 24.
