# Adversarial review — Plan #121 (GET /knowledge/:id para conflictos)

**Plan revisado:** `docs/planning/production-ready-v1/121-knowledge-get-by-id.md`  
**Fecha:** 2026-12-25  
**Base:** `main` en `bb1107a` (después de #103)  
**Tipo:** revisión adversarial previa (tenant isolation, contrato, compatibilidad, tests).  
**Veredicto:** **Aprobado para implementación tras incorporar las correcciones de este documento.**

---

## Findings y disposiciones

| ID | Severidad | Finding | Disposición | Ajuste en el plan |
|---|---|---|---|---|
| 121-1 | **Major** | Un GET por id sin filtro de tenant podría exponer una FAQ de otro negocio y distinguir 404 vs 403. | **Fixed** | Query `and(id, tenantId)` y 404 uniforme para inexistente/inválido/otro tenant; test de integración con dos tenants. |
| 121-2 | **Major** | El endpoint es un cambio de contrato público y debe mantener el contrato de item idéntico al listado; si difiere, el panel de conflicto fallaría. | **Fixed** | Helper `serializeKnowledgeItem` compartido por `GET /knowledge` y `GET /knowledge/:id`; campos y `updatedAt` ISO idénticos. |
| 121-3 | **Major** | Un id no-UUID provocaría error 500 de cast de Postgres (`22P02`). | **Fixed** | Validación `z.string().uuid()` antes de la query → 404; test de id inválido. |
| 121-4 | **Major** | En rolling deploy con API anterior, el GET directo devuelve 404; si se elimina el fallback actual, se pierde recuperación de archivadas. | **Fixed** | Se mantiene fallback `knowledge?status=archived` cuando el lookup directo no devuelve item; el camino normal usa el endpoint nuevo. |
| 121-5 | **Major** | Lanzar dos GET en paralelo podría actualizar la lista activa con datos obsoletos o mezclar archivadas. | **Fixed** | Se reutiliza `Promise.all` con la lista activa y el lookup directo; nunca se fusionan archivadas en `items`; se conserva `itemsSeq`/AbortSignal. |
| 121-6 | **Minor** | El endpoint read-only no debe permitir mutaciones ni cambiar `expectedUpdatedAt`. | **Fixed** | Solo GET; `PATCH`/`DELETE` intactos; test E2E de adoptar/reintentar sigue enviando revisión nueva. |
| 121-7 | **Minor** | ¿Se requiere migración/índice nuevo? | **Rejected (scope)** | PK `id` ya existe y query usa `id` + `tenant_id`; sin migración. |
| 121-8 | **Minor** | ¿Debe devolver archived/draft? | **Fixed (sí)** | El lookup no filtra status; el conflicto puede ser con un item archivado y el panel necesita su revisión; test 200 archived. |
| 121-9 | **Minor** | E2E local costoso/en máquina restringida. | **Accepted** | CI completa (incluido E2E) es autoridad; local typecheck/lint/unit/integración focalizada. |

---

## Revisión por dimensiones

### Seguridad / tenant
- Autenticación heredada; aislamiento estricto por `tenantId`; 404 uniforme;
  sin datos de otro tenant; solo lectura.

### Contrato / compatibilidad
- Respuesta `{ item }` aditiva y consistente con el listado; fallback mantiene
  degradación segura con API previa; sin cambios a mutaciones.

### Edge cases
- Item activo fuera de las 500 (resuelto por id), archived/draft, id inválido,
  inexistente, otro tenant, timeout del fetch, conflicto 409 concurrente.

### Tests
- Integración API 200/404/aislamiento/archived; E2E de conflicto con item
  oculto de la lista; E2E existentes de conflicto preservados.

---

## Conclusión

El endpoint acotado resuelve el gap de #81 con aislamiento tenant y sin
migración, manteniendo compatibilidad y el flujo sin reintentos silenciosos.
**Listo para implementación.**
