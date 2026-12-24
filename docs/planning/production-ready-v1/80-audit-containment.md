# #80 — Política de auditoría/contención ante fallo de insert de auditoría en conocimiento

**Fecha:** 2026-12-24  
**Estado:** Plan híbrido B aprobado (ver `80-adversarial-review.md`) e implementado; verificación en el PR.  
**Issue:** #80 (`fix(api): definir política de auditoría/contención ante fallo de insert de auditoría en conocimiento`)  
**Milestone:** Production Ready V1  
**Base verificada:** `main` en `bb64839` (después de #78).

---

## 1. Estado real verificado hoy

En `apps/api/src/routes/api.ts`:

- `POST /api/knowledge` (líneas ~560-590): inserta la FAQ y llama `writeAudit(tx, ...)` dentro de la **misma transacción**.
- `PATCH /api/knowledge/:id` (líneas ~599-690): bloquea/valida la fila, actualiza y llama `writeAudit(tx, ...)` en la misma transacción. Acepta `status` `draft|published` (no `archived` en el schema de entrada).
- `DELETE /api/knowledge/:id` (líneas ~736-759): actualiza `status='archived'` y llama `writeAudit(tx, ...)` en la misma transacción.

`apps/api/src/audit.ts` solo ejecuta un `insert` en `audit_logs` (sin outbox/retry). `audit_logs` está definido en `packages/database/src/schema.ts` (~320). Existe `events` (event_key único, payload JSONB, type) y `Notifier`, pero `NotifierEventType` solo contempla `handoff.requested|lead.created|alert.raised` y hace webhook+evento; el sweeper actual solo reprocesa mensajes entrantes. No hay worker de auditoría ni tabla outbox.

### Consecuencia actual
Si el insert de auditoría falla en una operación de contención, PostgreSQL revierte toda la transacción. En particular, **Archivar se revierte**: la FAQ sigue `published`/`draft` y el asistente la sigue usando, sin evento/alerta de reconciliación.

### Alcance real de estados
- La UI actual expone **Archivar** (`DELETE`), que pasa a `archived`.
- `PATCH` acepta `status: "draft" | "published"`, por lo que permite publicar (`draft -> published`) o despublicar (`published -> draft`).
- No existe ruta/acción UI de desarchivar, aunque el enum de DB incluye `archived`; la política debe cubrir transiciones futuras que toquen `archived` sin implementar UI nueva.

---

## 2. Decisión de política: híbrido B (contención primero + alerta/reconciliación)

### 2.1 Regla

| Operación | Clasificación | Comportamiento si falla la auditoría |
|---|---|---|
| `DELETE /knowledge/:id` (archivar) | **Contención crítica** | La mutación **se confirma** aunque falle `audit_logs`; se registra evento durable `audit.write_failed` en `events` y se emite log `[ALERT] audit.write_failed`; el operador verifica/reconcilia con runbook. |
| `PATCH` **solo de status** que retira visibilidad o toca `archived` (p. ej. `published -> draft`, `published -> archived`, `archived -> draft`) | **Contención/administrativa crítica** | Mismo tratamiento fail-open controlado que archivar. |
| `POST /knowledge` (crear) | **No contención** | **Fail-closed**: rollback completo; no se crea la FAQ sin auditoría. Se registra `[ALERT] audit.write_failed` seguro y se devuelve error. |
| `PATCH` de contenido, **contenido + status mixto**, o `draft -> published` (publicar) | **No contención** | **Fail-closed**: rollback completo; no se edita/publica sin auditoría. Se registra `[ALERT] audit.write_failed` seguro y se devuelve error. |

Regla puente para el futuro: cualquier transición de estado que **reduzca exposición** (`published -> draft/archived`) o **administre archivado** (`archived -> draft`) debe usar la ruta fail-open controlada; crear/editar/publicar mantiene fail-closed. El helper de clasificación debe ser puro y testeado para que futuras rutas no diverjan.

### 2.2 Qué significa fail-open controlado (no silencioso)

Para operaciones de contención:

1. La mutación de la FAQ y el intento de auditoría se ejecutan en una transacción, pero el insert de auditoría se aísla en un **SAVEPOINT**:
   - si `writeAudit` tiene éxito: se libera el savepoint y se confirma la mutación con su fila de auditoría normal;
   - si `writeAudit` falla: se hace `ROLLBACK TO SAVEPOINT` (la transacción principal sigue viva), se intenta registrar un evento durable `audit.write_failed` en `events` con otro savepoint, y **se confirma la mutación de contención** igualmente.
2. El evento fallback contiene solo metadatos operativos, nunca contenido de la FAQ:
   - `tenantId`, `actorUserId`, `action` original (`knowledge.archived` / `knowledge.updated`), `entityType`, `entityId`, `fields` (nombres de campos, no valores), `reason: "audit_insert_failed"`, `errorName` seguro, `occurredAt`, `requestId`;
   - `event_key` único con nonce por intento (`audit.write_failed:${action}:${entityId}:${uuid}`), porque `x-request-id` es controlado por el cliente y no sirve como ancla de idempotencia; `requestId` se conserva en el payload para correlación.
3. Si el propio insert del evento fallback falla, **no se revierte la contención**: se registra log estructurado `[ALERT] audit.write_failed` con `tenantId`, `action`, `entityId`, `actorUserId`, `errorName` (sin contenido/PII) y se devuelve éxito de la operación de contención. El runbook define la verificación manual.
4. Si la base de datos está completamente caída, la mutación misma no puede confirmarse; esta política **no promete disponibilidad durante una caída total de DB**. Solo resuelve el fallo específico de auditoría cuando la escritura de negocio sí puede confirmarse.

### 2.3 Por qué no outbox (opción A) en este issue

- Un outbox transaccional con garantía de entrega requiere tabla/migración nueva, worker/reintentos, idempotencia de entrega y observabilidad adicional; es una superficie mayor para Production Ready V1.
- La opción híbrida B elimina el riesgo operativo inmediato (FAQ archivada/perdida de contención) sin migración y conserva el fail-closed para las operaciones que no son de contención.
- Queda documentado como evolución futura si se exige entrega garantizada de todas las filas de `audit_logs` (follow-up separado, no bloquea #80).

---

## 3. Diseño técnico

### 3.1 Nuevo helper `apps/api/src/services/knowledge-audit.ts`

Responsabilidades:

- `isContainmentKnowledgeChange(currentStatus, patch): boolean` — función pura:
  - `true` si el `patch.status` solicitado cambia el estado y el nuevo estado es `draft` o `archived`, o si el estado actual/nuevo involucra `archived` en una transición administrativa;
  - `false` si no hay cambio de estado, si `status` pasa de `draft` a `published`, o si solo se editan campos de contenido.
  - Se usa también para `DELETE` (siempre contención).
- `writeAuditInSavepoint(tx, entry)`:
  - ejecuta `SAVEPOINT ab_audit_write`, `await writeAudit(tx, entry)`, `RELEASE SAVEPOINT ab_audit_write`;
  - ante error ejecuta `ROLLBACK TO SAVEPOINT ab_audit_write` y devuelve `{ ok: false, errorName }` sin abortar la transacción principal;
  - no expone el mensaje crudo de DB en respuestas/logs (solo `errorName` seguro).
- `recordAuditFailureEventInSavepoint(tx, failure)`:
  - usa otro savepoint (`ab_audit_failure_event`), inserta en `events` el evento `audit.write_failed` con payload sanitizado y `eventKey` indicado por la ruta;
  - si falla el insert del evento, hace rollback del savepoint y devuelve `{ ok: false, errorName }` para que la ruta emita el log de alerta; nunca lanza hacia afuera después de una contención confirmada.
- `logAuditFailure(logger, failure)`:
  - log estructurado con etiqueta `[ALERT] audit.write_failed` y solo metadatos seguros.

`apps/api/src/audit.ts` sigue siendo la escritura canónica de `audit_logs`; no se cambia su contrato ni se agregan columnas.

### 3.2 Flujo por endpoint

**`DELETE /knowledge/:id` (archivar, contención):**

```text
db.transaction(tx):
  UPDATE knowledge_items SET status='archived', updated_at=now()
    WHERE id=? AND tenant_id=?
  if no row -> not_found
  auditResult = writeAuditInSavepoint(tx, knowledge.archived)
  if auditResult.ok -> return { archived, auditFailed: false }
  failure = { ...metadata, action:'knowledge.archived', entityId:id, requestId: request.id }
  eventResult = recordAuditFailureEventInSavepoint(tx, failure)
  return { archived, auditFailed: true, failure, eventRecorded: eventResult.ok }
después del commit:
  if auditFailed:
    logger.warn/error([ALERT] audit.write_failed, metadata seguro)
  return { ok:true, status:'archived' }  // sin cambio de contrato
```

**`PATCH /knowledge/:id`:**

- Mantener bloqueo/validación de revisión y reglas actuales.
- Si `isContainmentKnowledgeChange(existing.status, patch)` es true: usar el flujo fail-open controlado (mismo savepoint/fallback) y confirmar la transición de estado.
- En caso contrario (contenido, `draft -> published`, etc.): mantener la transacción actual combinando update + `writeAudit`; si falla auditoría, rollback completo, log seguro `[ALERT] audit.write_failed` y propagar error (fail-closed).

**`POST /knowledge` (crear):**

- Mantener fail-closed actual (insert + `writeAudit` en la misma transacción). Si falla auditoría, rollback completo, log seguro y error. No se registra fallback event porque no hay mutación confirmada (el log de alerta ayuda a diagnóstico; no se crea estado sin auditoría).

### 3.3 Contrato HTTP y UI

- No cambia el contrato de éxito de las rutas.
- En contención con auditoría degradada la respuesta sigue siendo éxito (`200 { ok:true, status:'archived' }` / `{ok:true}` en PATCH de contención), porque el negocio/seguridad requiere que la contención quede aplicada.
- En fail-closed se mantiene el error actual (500/error de servidor) sin inventar códigos nuevos salvo que el plan de implementación lo justifique; no se cambia UI en este issue.
- El operador no depende de la UI para saber del fallo: `events` + log `[ALERT]` + runbook son la fuente operativa.

---

## 4. Verificación y reconciliación operativa

Actualizar `docs/deployment/operations-runbook.md` y `docs/operations/useful-queries.md` con:

1. **Verificar que la FAQ quedó fuera de recuperación:**
   ```sql
   select id, status, updated_at
   from knowledge_items
   where tenant_id = '<tenant>' and id = '<knowledge-id>';
   ```
   `status = 'archived'` significa que no es elegible para respuestas del asistente (el pipeline consulta `knowledgeItems` con `status = 'published'`); un `draft` despublicado tampoco es elegible.
2. **Verificar el fallo de auditoría fallback:**
   ```sql
   select id, event_key, type, payload, occurred_at
   from events
   where tenant_id = '<tenant>'
     and type = 'audit.write_failed'
     and payload->>'entityId' = '<knowledge-id>'
   order by occurred_at desc;
   ```
   y buscar `[ALERT] audit.write_failed` en logs del servicio `api`.
3. **Reconciliación:** si se requiere la fila canónica en `audit_logs` tras un evento fallback, el runbook documenta los datos a usar (action, actorUserId, entityType, entityId, details, ocurrencia) para insertar/reconciliar la fila con revisión del operador; si el fallo persiste (tabla/constraint/DB), escalar y revisar permisos/salud de `audit_logs` antes de nuevas mutaciones.
4. **Nota de alcance:** la política cubre fallo de insert de auditoría con DB operativa; una caída total de Postgres bloquea cualquier mutación y se trata como incidente normal de DB.

---

## 5. Archivos previstos

### Nuevos
- `apps/api/src/services/knowledge-audit.ts` — clasificación pura, savepoints de auditoría/fallback, log seguro.
- `apps/api/test/knowledge-audit-policy.test.ts` — unit tests de clasificación y payload seguro.
- `apps/api/test/knowledge-audit.integration.test.ts` — integración con Postgres real simulando fallo de insert de auditoría (trigger temporal en `audit_logs`).
- `docs/architecture/adr-004-knowledge-audit-containment.md` — decisión de política híbrida B y trade-offs.
- `docs/planning/production-ready-v1/80-audit-containment.md` (este plan).
- `docs/planning/production-ready-v1/80-adversarial-review.md` — revisión adversarial de este plan.

### Modificados
- `apps/api/src/routes/api.ts` — aplicar política en `POST/PATCH/DELETE /knowledge`.
- `docs/deployment/operations-runbook.md` — procedimiento de verificación/reconciliación.
- `docs/operations/useful-queries.md` — consultas de `knowledge_items`, `events` y `audit.write_failed`.
- Posible ajuste mínimo de `apps/api/test/factories.ts` o helpers de test si hace falta para crear tenants/knowledge fixtures (sin cambios de contrato).

### Sin cambios
- Sin migraciones de DB/esquema; no se agrega tabla outbox.
- Sin cambios de UI (KnowledgeTab sigue mostrando éxito de Archivar; el fallback es server-side).
- Sin cambios a `writeAudit` para otras entidades (auth, handoff, legal, tenant) en este PR.

---

## 6. Tests y evidencia

### Unit (`knowledge-audit-policy.test.ts`)
- Clasificación de transiciones:
  - `published -> draft` / `published -> archived` / `archived -> draft` → contención;
  - `draft -> published` / edición de contenido / sin cambio de estado → no contención;
  - DELETE archive siempre contención.
- Payload fallback no contiene `question`, `answer`, `category`, `locale` ni mensaje crudo de error; solo metadatos permitidos.
- `eventKey` único por request/acción/entidad.

### Integración (`knowledge-audit.integration.test.ts`, Postgres real)
- Instalar temporalmente un trigger en `audit_logs` que falle **solo para el tenant/entidad de prueba** (evita interferir con otros tests paralelos), con `try/finally` para quitar trigger/función.
- **Archivar con fallo de auditoría:**
  - `DELETE /api/knowledge/:id` responde 200 `{ok:true,status:'archived'}`;
  - `knowledge_items.status === 'archived'` (contención aplicada);
  - no existe fila `knowledge.archived` en `audit_logs`;
  - existe evento `events.type='audit.write_failed'` con `entityId`, `action='knowledge.archived'`, `tenantId`, `actorUserId` y sin contenido de la pregunta;
  - log capturado contiene `[ALERT] audit.write_failed` y no contiene el texto de la pregunta/respuesta.
- **Despublicar (`published -> draft`) con fallo de auditoría:** se confirma `draft` y evento fallback.
- **Editar contenido de una FAQ con fallo de auditoría:** rollback, la fila conserva contenido previo y responde error; no hay cambio silencioso.
- **Publicar (`draft -> published`) con fallo de auditoría:** rollback, sigue `draft`; fallo controlado.
- **Crear (`POST`) con fallo de auditoría:** rollback, no se inserta fila; error.
- **Camino feliz:** archivar sin fallo escribe `audit_logs` `knowledge.archived` y no crea evento `audit.write_failed`.
- Preservar todos los tests existentes de `knowledge-publish.integration.test.ts` (revisiones/409/validaciones) y `knowledge` CRUD.

### Evidencia rojo→verde
- Antes de la implementación, el test de archivo con trigger de fallo debe fallar porque la FAQ queda `published`/no archivada (o porque no hay evento fallback).
- Después de implementar, debe pasar; documentar salida roja/verde en el PR.
- Fail-closed: test de edición/publicación con trigger debe demostrar rollback sin cambios.

### Gate
- `pnpm --filter @ab/api typecheck`
- ESLint sobre archivos modificados
- Tests unitarios/integración focalizados en local (si Postgres 55432 está disponible; si no, indicar y dejar integración a CI)
- `pnpm verify` completo en CI (autoridad)

---

## 7. Criterios de aceptación → evidencia

| Criterio del issue | Cómo se cumple |
|---|---|
| Política documentada y aprobada | ADR-004 + este plan aprobado + runbook actualizado; decisión híbrida B explícita. |
| Un fallo de auditoría no deja la contención en estado indefinido sin alerta/recuperación | Savepoint de auditoría + commit de archivo/despublicación + evento durable `audit.write_failed` + log `[ALERT]` + procedimiento de verificación/reconciliación. |
| Tests cubren fallo de auditoría en mutaciones de conocimiento | Unit de clasificación/payload + integración con trigger para archive/unpublish/edit/publish/create + camino feliz. |
| Runbook/operación actualizado si aplica | `operations-runbook.md` y `useful-queries.md` con SQL de verificación/reconciliación y límites de la política. |

---

## 8. Riesgos y mitigaciones

- **Savepoints en Drizzle/Postgres:** usar SQL explícito `SAVEPOINT`/`ROLLBACK TO SAVEPOINT`/`RELEASE SAVEPOINT`; probar en integración real contra Postgres, no solo unit mocks.
- **Fallo doble (auditoría + events):** no revertir contención; log `[ALERT] audit.write_failed` seguro y runbook manual; documentado como riesgo residual.
- **Fallo total de DB:** la mutación no puede confirmarse; no se promete contención; se trata como incidente DB normal.
- **Clasificación errónea de PATCH:** probabilidad de dejar una operación de contención en fail-closed o de fail-open una publicación; helper puro + tests por transición + tabla de política en ADR.
- **Fuga de PII al log/evento:** payload allow-list de metadatos; nunca incluir question/answer/category/locale ni error crudo; test explícito.
- **Duplicados/colisiones de eventos:** `eventKey` con nonce único por intento (no confiando en `x-request-id`), `onConflictDoNothing` defensivo y reporte de `inserted`; `requestId` queda en payload/alerta.
- **No retry automático:** aceptado para V1; el evento durable es la fuente de reconciliación; outbox queda fuera de alcance.

---

## 9. Fuera de alcance

- Outbox transaccional con worker/reintentos y migración de tabla (opción A completa).
- Reconciliación automática de filas faltantes en `audit_logs`.
- Política fail-open para entidades distintas de conocimiento (auth/handoff/legal/tenant).
- Cambios de UI/UX (por ejemplo aviso al operador en KnowledgeTab o botón de desarchivar).
- Cambios de contrato HTTP de negocio; no se agregan endpoints nuevos.

---

## 10. Orden de implementación propuesto

1. Escribir/aceptar ADR-004 con la política híbrida B y actualizar runbook/queries.
2. Implementar `knowledge-audit.ts` + tests unitarios de clasificación/payload.
3. Integrar en `DELETE /knowledge/:id`, `PATCH /knowledge/:id` (contención vs fail-closed) y mantener `POST` fail-closed.
4. Escribir integración con trigger de fallo en `audit_logs` y evidencia rojo→verde.
5. Correr checks focalizados locales y abrir PR con CI completo.
