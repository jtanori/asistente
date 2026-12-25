# Adversarial review — Plan #104 (postgres driver 4.x)

**Plan revisado:** `docs/planning/production-ready-v1/104-postgres-driver.md`  
**Fecha:** 2026-12-25  
**Base:** `main` en `7a25578` (después de #121)  
**Tipo:** revisión adversarial previa (driver mayor, drizzle, transacciones, lockfile, shutdown).  
**Veredicto:** **Aprobado para implementación tras incorporar las correcciones de este documento.**

---

## Findings y disposiciones

| ID | Severidad | Finding | Disposición | Ajuste en el plan |
|---|---|---|---|---|
| 104-1 | **Major** | `postgres@4` es salto mayor y podría romper Drizzle/transacciones/savepoints (usados por auditoría #80 y websocket/inbox). | **Fixed** | Peer drizzle `postgres >=3`; override workspace unifica variante; verificación con integración real `knowledge-audit.integration.test.ts` (8 tests, nested transactions/savepoints) + suite completa en CI. |
| 104-2 | **Major** | Cambiar solo `package.json` sin lockfile consistente rompería `pnpm install --frozen-lockfile` en CI. | **Fixed** | `pnpm --filter @ab/database add postgres@^4.3.0` actualiza manifest + lockfile; CI frozen lockfile valida; `pnpm list postgres -r` confirma 4.3.0. |
| 104-3 | **Major** | `postgres@4` requiere Node >=18; el baseline ya es Node 24 LTS (#103), compatible. | **Fixed** | Verificado metadata del paquete (`engines.node >=18`) y baseline CI/Docker Node 24. |
| 104-4 | **Major** | Cambios de comportamiento en `end({ timeout: 5 })` o pool/prepare podrían afectar shutdown/requests. | **Fixed** | API usada (`postgres(url)`, `client.end({timeout})`, `drizzle(client)`) sigue soportada en v4; `shutdown.test.ts` y suite de integración en CI validan; se ajusta si falla. |
| 104-5 | **Major** | `apps/api` y raíz resolvían `drizzle-orm` contra peer `postgres@3.4.11` mientras `@ab/database` contra 4.3.0: TypeScript veía dos identidades `SQL/PgColumn` y falló `pnpm --filter @ab/api typecheck` en `eq(tables.tenantId, ...)`. | **Fixed** | Override workspace `postgres: 4.3.0` en `pnpm-workspace.yaml` + `pnpm install`; lock deja una sola variante `drizzle-orm@0.45.2(...)(postgres@4.3.0)`; typecheck API/database en verde. |
| 104-6 | **Minor** | `@types/node` snapshot transitivo cambió en lockfile (22.19.15→22.20.8 en `@types/pg`). | **Accepted** | Resolución normal de pnpm al actualizar lockfile; manifests directos sin cambio y typecheck/CI validan. |
| 104-7 | **Minor** | No hay tests unitarios de `createDb` que cubran opciones v4. | **Fixed** | Tests de integración real (migraciones, queries, transacciones/savepoints, cierre de pool) en CI son la evidencia primaria. |
| 104-8 | **Minor** | ¿Requiere cambios de código/tipos? | **Fixed (no)** | Mismo `postgres(url)`/tipos `ReturnType<typeof postgres>`; typecheck API/database sin errores; se ajusta si CI muestra lo contrario. |
| 104-9 | **Minor** | Máquina local Node 22 vs engines >=24; integración local focalizada. | **Accepted** | Warning de engine esperado; CI Node 24 corre gate completo e integración/binding. |

---

## Revisión por dimensiones

### Compatibilidad
- Drizzle 0.45.2 soporta peer `postgres >=3`; v4.3.0 cumple Node >=18 y
  baseline Node 24. Uso mínimo del driver.

### Datos / transacciones
- Savepoints, triggers y `migrate` cubiertos por integración focalizada y CI.

### Lockfile / suministro
- Manifest + lockfile actualizados con pnpm 12.30.1; sin dependencias nuevas
  inesperadas; CI `--frozen-lockfile`.

### Operación
- Shutdown/cierre de cliente validado en CI; Railway deploy desde main.

---

## Conclusión

Actualización mayor acotada a un paquete con uso simple y bien cubierto por
pruebas reales de Postgres. **Listo para implementación.**
