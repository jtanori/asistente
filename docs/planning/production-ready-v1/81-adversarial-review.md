# Adversarial review — Plan #81 (recuperación de conflictos 409 en conocimiento)

**Plan revisado:** `docs/planning/production-ready-v1/81-conflict-recovery.md`  
**Fecha:** 2026-12-24  
**Base:** `main` en `02cf3cf` (después de #80)  
**Tipo:** revisión adversarial previa a implementación (UI, carreras, sesión, drafts, tests, alcance).  
**Veredicto:** **Aprobado para implementación tras incorporar las correcciones de este documento.**

---

## Findings y disposiciones

| ID | Severidad | Finding | Disposición | Ajuste en el plan |
|---|---|---|---|---|
| 81-1 | **Major** | Un `409` de conocimiento es también el status que usa `session_changed`; tratarlos igual mostraría el panel de conflicto de FAQ durante un cambio de sesión y podría filtrar/mezclar estado. | **Fixed** | Helper `isKnowledgeConflictError` exige `body.error === "conflict"`; `session_changed` queda solo en `SessionGuardProvider`. Test/implementación mantienen el flujo global. |
| 81-2 | **Major** | Refrescar la versión actual de forma asíncrona podría pisar el formulario si el operador cancela, cambia de FAQ o cambia de sesión mientras el GET está en vuelo. | **Fixed** | El panel solo se activa si el formulario actual sigue siendo el mismo `itemId`; se usa `itemsSeq`/`mountedRef`; no se reemplaza el contenido local salvo acción explícita de descartar. |
| 81-3 | **Major** | Si el “adoptar” hiciera un reintento automático se violaría “sin reintento silencioso” y podría sobrescribir cambios de otro operador sin revisión. | **Fixed** | “Usar revisión actual con mi texto” solo actualiza `updatedAt` y conserva el texto; el operador debe pulsar Guardar de nuevo. El E2E verifica que no hay segundo `PATCH` antes de Guardar. |
| 81-4 | **Major** | Si la FAQ fue archivada por otro operador, `GET knowledge` (activas) no la devuelve y el panel no tendría versión actual. | **Fixed** | Fallback a `GET knowledge?status=archived` con deduplicación; si tampoco aparece, error seguro y refresco de lista sin inventar revisión. |
| 81-5 | **Major** | Un `PATCH` programático que cambia el estado del form podría chocar con el guard `formRef.current !== submittedForm` y abortar silenciosamente el guardado. | **Fixed** | Sincronizar `formRef.current` al aplicar versión actual/adoptar revisión; conservar el guard anti-carrera para edición normal. |
| 81-6 | **Minor** | El borrador en sessionStorage podría borrarse al recibir 409 y perder el texto local si el operador recarga. | **Fixed** | En 409 no se llama a `clearKnowledgeDraft*`; el borrador sigue escribiéndose mientras `dirty`; solo se limpia al descartar/cargar versión actual o guardar. |
| 81-7 | **Minor** | Si el operador sigue escribiendo mientras el guardado falla, usar `submittedForm` en vez del texto actual perdería esas ediciones al adoptar. | **Fixed** | Al adoptar se toma `formRef.current` vigente del mismo item y solo se reemplaza `updatedAt`; el texto más reciente se conserva. |
| 81-8 | **Minor** | Estado de conflicto colgado al cambiar de FAQ, aplicar gap, cancelar o archivar. | **Fixed** | Limpiar `conflict` en `discardForm`, `edit`, `applyGapAsQuestion` y al archivar el item en edición. |
| 81-9 | **Minor** | Accesibilidad: mostrar solo color o un mensaje efímero no comunica el conflicto. | **Fixed** | Panel con `role="alert"`, título/mensaje explícitos, resumen textual de la versión actual y botones con nombre accesible. |
| 81-10 | **Minor** | ¿Cambia el API o se relaja `expectedUpdatedAt`? | **Rejected (scope)** | No; el API mantiene validación estricta. Solo se añade UX de recuperación en dashboard. |
| 81-11 | **Minor** | ¿Se arregla también el 409 de publicar u otros formularios (#79)? | **Deferred (scope)** | Publicar ya refresca y requiere re-clic; #79 cubre Back/Forward. Este PR se limita al editor de Conocimiento de #81. |
| 81-12 | **Minor** | Un mock E2E que ignore query strings podría ocultar el fallback de archivadas. | **Accepted / nota** | Los E2E nuevos prueban el camino activo con `GET knowledge`; el fallback archivadas se mantiene simple y no se simula en mock salvo si se añade caso dedicado. CI cubre regresiones existentes. |

---

## Revisión por dimensiones

### Alcance
- Solo `knowledge-tab.tsx`, E2E de `assistant.spec.ts` y docs de planificación.
- Sin cambios de API/schema/auth; sin tocar #79 ni i18n #117.

### Seguridad / sesión
- No se confunde `session_changed` con `conflict`.
- No se reintenta escritura sin acción del operador; no hay sobrescritura silenciosa.
- No se expone información de otro tenant: `/api/backend` y API siguen tenant-scoped; el GET de conflicto usa los mismos endpoints autenticados.

### Edge cases
- Carrera con cancelar/cambiar FAQ/desmontar: se comprueba item y montaje antes de activar panel.
- FAQ archivada: fallback a archived.
- Edición concurrente mientras el GET está en vuelo: se conserva texto actual del form del mismo item.
- Error de red/500 durante el GET de conflicto: se muestra mensaje seguro sin borrar texto.
- Doble submit: `pending` deshabilita botones; guard de `formRef` conserva protección.

### Tests
- E2E: conflicto de edición → preserva local, muestra versión actual, sin segundo PATCH; descartar carga versión actual; adoptar conserva texto y el siguiente Guardar envía `expectedUpdatedAt` nuevo.
- Regresiones existentes de CRUD/publicar/archivar/gaps se mantienen.

### Docs
- Plan + adversarial review en `docs/planning/production-ready-v1/`.

---

## Conclusión

El enfoque es acotado, no cambia contratos del API y cubre la recuperación
explícita de conflictos sin reintentos silenciosos ni pérdida de borradores.
**Listo para implementación.**


---

## Revisión post-implementación — CodeRabbit round 1 (PR #120)

| ID | Severidad | Finding | Disposición | Evidencia |
|---|---|---|---|---|
| CR-81-1 | **Minor** | El lookup de conflicto usando `GET knowledge` (límite 500) + `status=archived` no encuentra una FAQ activa que quedó fuera de las primeras 500 filas tras una edición concurrente. | **Deferred → #121** | Requiere una lectura tenant-scoped por id o filtro aditivo (cambio de contrato API no declarado en el plan); se crea follow-up #121. En este PR se corrige el mensaje para conservar el texto local y no afirmar que la FAQ ya no existe; no se amplía el API sin aprobación de alcance. |
| CR-81-2 | **Major** | El fallback de archivadas fusionaba todas las FAQ archivadas en la lista activa; las vistas las etiquetaban como “Publicada” y ofrecían Editar/Archivar sobre registros de recuperación. | **Fixed** | `fetchKnowledgeConflictSnapshot` ya no fusiona archivadas en `items` (solo devuelve `current` para el panel); ambas vistas usan `statusLabel(item.status)` (Borrador/Publicada/Archivada). |
| CR-81-3 | **Minor** | El GET de conflicto no tenía timeout; una petición colgada dejaba `pending=true` y el formulario/botones deshabilitados indefinidamente. | **Fixed** | `fetchKnowledgeConflictSnapshot` recibe `AbortSignal`; el flujo usa `AbortController` con timeout de 10s y mensaje distinto para abort/timeout, preservando el texto local y liberando `pending` en `finally`. |

Sin cambios de alcance/API; el flujo normal de conflicto y el E2E siguen cubiertos por CI.
