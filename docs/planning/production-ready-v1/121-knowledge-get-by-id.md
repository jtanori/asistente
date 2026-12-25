# #121 — Lectura tenant-scoped de una FAQ por id para conflictos

**Fecha:** 2026-12-25  
**Estado:** Plan aprobado (ver `121-adversarial-review.md`) e implementado; verificación en el PR.  
**Issue:** #121 (`feat(api): resolver una FAQ por id para recuperación de conflictos de conocimiento`)  
**Milestone:** Production Ready V1  
**Base verificada:** `main` en `bb1107a` (después de #103).

---

## 1. Contexto

En la recuperación de conflictos de `PATCH /api/knowledge/:id` (#81/#120), el dashboard resolvía la revisión actual con `GET /api/knowledge` (máximo 500 activas) y fallback `GET /api/knowledge?status=archived`. Si una edición concurrente movía la FAQ fuera de las primeras 500 activas, el lookup fallaba y no se ofrecía “adoptar revisión actual”. En ese caso se conserva texto local y error seguro, pero el conflicto no se puede resolver sin copiar/recargar.

## 2. Cambio propuesto

### API
- Nuevo endpoint read-only `GET /api/knowledge/:id`:
  - autenticado por el `authenticate` existente;
  - consulta `knowledge_items` por `id` + `tenantId = auth.tenantId` (sin filtro de status: sirve draft/published/archived);
  - 404 `{ error: "not_found" }` si no existe o es de otro tenant (sin distinguir);
  - 200 `{ item: { id, locale, category, question, answer, status, updatedAt } }` con la misma serialización que `GET /api/knowledge`;
  - validación UUID del path para devolver 404 en vez de error de cast de Postgres.
- Helper `serializeKnowledgeItem(row)` reutilizado por listado y detalle (mismo contrato).

### Dashboard
- `fetchKnowledgeConflictSnapshot(itemId, signal)`:
  - en paralelo: `GET knowledge` (lista activa para refrescar la tabla) y
    `GET knowledge/:id` (lookup directo de la revisión);
  - 404 del lookup directo → `current=null`; conserva fallback actual a
    `knowledge?status=archived` solo si hace falta (compatibilidad con API
    anterior/mixed-version);
  - nunca fusiona archivadas en la lista activa.
- Se mantiene timeout/AbortController de 10s, sin reintentos automáticos y con
  las mismas acciones explícitas de #81.

### Tests
- API integración `knowledge-get.integration.test.ts`:
  - 200 para item propio en cualquier estado (incluido archived) con campos esperados;
  - 404 para item inexistente, id inválido y item de otro tenant (tenant isolation);
  - verificación de que no expone datos de otro tenant.
- E2E `assistant.spec.ts`:
  - mock añade `GET knowledge/:id` y `knowledgeHiddenIds` para simular que el
    item no está en la lista activa;
  - test: editar kn-1, ocultarlo de la lista, provocar 409, verificar que el
    panel aparece usando el lookup directo, conserva texto local y permite
    adoptar revisión + Guardar.
- Mantener tests existentes de conflicto (#81).

## 3. Archivos previstos

### Nuevos
- `apps/api/test/knowledge-get.integration.test.ts`
- `docs/planning/production-ready-v1/121-knowledge-get-by-id.md`
- `docs/planning/production-ready-v1/121-adversarial-review.md`

### Modificados
- `apps/api/src/routes/api.ts` (nuevo GET + helper serialización)
- `apps/dashboard/components/assistant/knowledge-tab.tsx` (lookup directo)
- `apps/dashboard/e2e/assistant.spec.ts` (mock + E2E)

### Sin cambios
- Esquema/migraciones, `PATCH`/`DELETE`/`POST`, auth/session guard, UI de
  conflicto, dependencias.

## 4. Riesgos y mitigaciones

- **Fuga cross-tenant:** query siempre `id + tenantId`; 404 uniforme; test de
  aislamiento.
- **Regresión en edición/conflicto:** se mantiene el flujo existente y fallback;
  E2E previos preservados.
- **API antigua en rolling deploy:** si el lookup directo devuelve 404 (ruta no
  existente), fallback a archived se mantiene; en el peor caso degrada seguro.
- **Timeout:** mismo AbortController de 10s; el lookup directo comparte signal.
- **E2E local:** CI ejecuta suite completa.
