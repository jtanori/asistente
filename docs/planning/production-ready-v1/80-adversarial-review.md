# Adversarial review — Plan #80 (auditoría/contención de conocimiento)

**Plan revisado:** `docs/planning/production-ready-v1/80-audit-containment.md`  
**Fecha:** 2026-12-24  
**Base:** `main` en `bb64839`  
**Tipo:** revisión adversarial antes de implementar (solidez de la política, transacciones, PII, tests, operación).  
**Veredicto:** **Aprobado para implementación tras incorporar las correcciones de este documento** (sin bloqueantes abiertos; decisiones de alcance explícitas).

---

## Findings y disposiciones

| ID | Severidad | Finding | Disposición | Ajuste en el plan |
|---|---|---|---|---|
| 80-1 | **Major** | El plan podría prometer contención ante una caída total de DB, donde la mutación de negocio tampoco puede confirmarse. | **Fixed** | Se explicita que la política solo cubre fallo específico de insert de auditoría con DB operativa; caída total de Postgres es incidente DB normal. |
| 80-2 | **Major** | Si `writeAudit` falla dentro de la transacción, PostgreSQL aborta la transacción; sin savepoint no se puede continuar y confirmar la contención. | **Fixed** | El diseño exige `SAVEPOINT`/`ROLLBACK TO SAVEPOINT`/`RELEASE SAVEPOINT` para aislar el audit y el fallback event; se prueba contra Postgres real. |
| 80-3 | **Major** | El fallback event podría fallar también (tabla `events`/DB); si se propaga el error se revierte la contención. | **Fixed** | El fallback event usa su propio savepoint; si falla, se hace rollback del savepoint, no de la contención, se emite log `[ALERT] audit.write_failed` y la operación de contención responde éxito. Riesgo residual documentado. |
| 80-4 | **Major** | Clasificar mal un `PATCH` podría hacer fail-open una publicación/edición o fail-closed una contención. | **Fixed** | Helper puro `isContainmentKnowledgeChange` con matriz explícita: `published -> draft`/`archived`, `archived -> draft` contienen; `draft -> published`, edición de contenido y sin cambio de estado son fail-closed; tests por transición. |
| 80-5 | **Major** | El evento/log de fallo podría filtrar contenido de la FAQ o PII. | **Fixed** | Payload allow-list de metadatos (ids, action, fields names, errorName, requestId, timestamps); nunca question/answer/category/locale ni error crudo; test explícito de no fuga. |
| 80-6 | **Major** | El test de fallo con trigger en `audit_logs` podría afectar otros tests concurrentes que escriben auditoría. | **Fixed** | Trigger de prueba limitado al tenant/entidad del fixture de prueba y cleanup en `finally`; pruebas de integración focalizadas. |
| 80-7 | **Minor** | El fallback event en `events` no debe pasar por `Notifier.notify` (haría webhook con timeout y owner alert). | **Fixed** | Se inserta directamente en `events` mediante helper de savepoint, con `type: "audit.write_failed"` y `event_key` único; no pasa por webhook. |
| 80-8 | **Minor** | Eventos duplicados por retry del cliente/request. | **Accepted / mitigado** | `eventKey` incluye action/entityId/requestId y se puede usar `onConflictDoNothing`; duplicados no revierten contención. |
| 80-9 | **Minor** | ¿Cómo verifica el operador que la FAQ quedó fuera de recuperación y cómo reconcilia? | **Fixed** | Runbook + useful-queries con SQL de `knowledge_items.status`, consulta de `events` `audit.write_failed`, búsqueda de `[ALERT]` y procedimiento de reconciliación manual documentado. |
| 80-10 | **Minor** | El fallback event `audit.write_failed` no existe en `NotifierEventType`; ¿requiere migración/enum? | **Fixed** | `events.type` es `text` en el schema; no hay migración; se documenta como tipo operativo nuevo solo para fallback. |
| 80-11 | **Minor** | ¿Fail-open solo para `DELETE` o también `PATCH` de despublicar/desarchivar? | **Fixed** | Se cubren transiciones de estado que retiran visibilidad o administran `archived` (`published -> draft`, `archived -> draft`); crear/editar/publicar quedan fail-closed. Desarchivar no tiene UI/ruta hoy; la regla queda preparada para futuras rutas. |
| 80-12 | **Minor** | Si se confirma contención sin fila canónica en `audit_logs`, ¿se pierde auditabilidad? | **Accepted / trade-off** | Se preserva auditabilidad mediante evento durable `audit.write_failed` con metadatos equivalentes; se documenta la reconciliación manual. Outbox con entrega garantizada queda fuera de alcance V1 (follow-up futuro). |
| 80-13 | **Minor** | `POST` fail-closed con fallo de auditoría debe dejar claro que no se crea estado y que se registra diagnóstico. | **Fixed** | Se mantiene transacción combinada; rollback total + log seguro `[ALERT]`; test de integración confirma ausencia de fila. |
| 80-14 | **Minor** | ¿Cambia el contrato/UI de archivar en fallo degradado? | **Accepted** | Contrato HTTP de éxito sin cambios; el operador se informa por event/log/runbook; no se agrega UI nueva en este issue. |
| 80-15 | **Minor** | ¿`errorName` es suficiente diagnóstico? | **Fixed** | Se permite incluir `errorName` y, si es seguro, código de error Postgres acotado; nunca mensaje crudo ni datos de fila. |
| 80-16 | **Minor** | ¿Se cambia `writeAudit` para el resto de entidades? | **Rejected (scope)** | No; solo se aplica la política a mutaciones de conocimiento. Otras entidades mantienen su comportamiento actual y podrán evaluarse en follow-ups. |

---

## Revisión por dimensiones

### 1. Alcance
- Se implementa únicamente la política híbrida B en conocimiento; sin outbox/migración/worker.
- No cambia UI/API de negocio ni permisos; no toca otras entidades.
- No modifica `writeAudit` canónico ni el esquema.

### 2. Seguridad / auditabilidad
- La contención de una FAQ (archivar/despublicar) siempre se confirma si la DB puede escribir la fila de negocio, aunque `audit_logs` falle.
- El evento fallback conserva los metadatos necesarios sin PII/contenido.
- El fail-closed de crear/editar/publicar evita cambios no auditados.
- El fallback no usa webhook externo ni bloquea la petición con timeouts de red.
- La DB sigue siendo la fuente de verdad; el evento durable es la pista de reconciliación.

### 3. Edge cases
- Fallo de auditoría en archive, unpublish y future unarchive → contención + evento.
- Fallo de auditoría en create/edit/publish → rollback completo.
- Fallo doble (audit + events) → contención + log `[ALERT]`.
- DB caída total → operación falla como incidente DB normal.
- Transacción anidada/savepoints: validado en integración real.
- Contenido/PII: allow-list y tests negativos.
- Reintentos: `eventKey` único; sin duplicados dañinos.

### 4. Tests
- Unit de clasificación y payload.
- Integración con trigger scopeado y cleanup: archive/unpublish con fallo, create/edit/publish fail-closed, camino feliz con audit normal.
- Evidencia rojo→verde: sin la implementación, archive con fallo de auditoría deja la FAQ publicada/revierte; con la implementación queda archived + evento.
- Regresiones existentes de `knowledge-publish.integration.test.ts` preservadas.

### 5. Documentación / operación
- ADR-004 documenta decisión/trade-off (híbrido B vs outbox).
- Runbook y useful-queries con verificación de estado, evento/log y reconciliación.
- Se documenta la limitación de no-retry automático y el follow-up de outbox.

### 6. Riesgos residuales
- Si fallan tanto `audit_logs` como `events`, queda solo el log estructurado; el runbook cubre la investigación manual.
- No hay reintento automático de auditoría; reconciliación humana en V1.
- Una operación de contención confirmada sin fila canónica en `audit_logs` depende del evento fallback y del runbook; aceptado explícitamente como trade-off de la opción B.

---

## Conclusión

El plan es consistente con el estado actual (`bb64839`), corrige el riesgo de contención sin introducir una migración/outbox en V1 y mantiene auditabilidad mediante eventos durables + fail-closed para operaciones no críticas. **Listo para implementación** una vez el maintainer apruebe este plan revisado.


---

## Revisión post-implementación — CodeRabbit round 1 (PR #119)

| ID | Severidad | Finding | Disposición | Evidencia |
|---|---|---|---|---|
| CR-80-1 | **Major** | Un `PATCH` mixto de contenido + status (`status: draft` + `question`/`answer`) podía confirmar el cambio de contenido sin fila canónica si fallaba la auditoría. | **Fixed** | `isContainmentKnowledgeChange` ahora exige un patch solo de `status`; test unitario de patches mixtos y test de integración de rollback completo en `knowledge-audit.integration.test.ts`. |
| CR-80-2 | **Major** | El `event_key` usaba `x-request-id` (controlado por el cliente) y podía colisionar entre dos mutaciones distintas; la segunda no insertaba evento pero logueaba `fallbackEventRecorded=true`. | **Fixed** | `eventKey` ahora incluye un nonce UUID por intento; `requestId` sigue en payload; `recordAuditFailureEventInSavepoint` retorna `inserted` desde `RETURNING` y el log expone `fallbackEventInserted`. Unit test verifica claves únicas. |
| CR-80-3 | **Minor** | El log de alerta omitía los nombres de campos cambiados, dificultando la reconciliación de `PATCH`. | **Fixed** | `logAuditFailure` incluye `fields` allow-listed (solo nombres, nunca valores) y se verifica en unit/integración. |

Sin findings nuevos de seguridad/alcance; se mantiene la política híbrida B y el
resto de disposiciones de la revisión previa.
