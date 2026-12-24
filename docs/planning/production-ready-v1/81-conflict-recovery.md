# #81 — Recuperación explícita de conflictos 409 al editar conocimiento

**Fecha:** 2026-12-24  
**Estado:** Plan aprobado (ver `81-adversarial-review.md`) e implementado; verificación en el PR.  
**Issue:** #81 (`feat(dashboard): recuperación explícita de conflictos 409 al editar conocimiento`)  
**Milestone:** Production Ready V1  
**Base verificada:** `main` en `02cf3cf` (después de #80).

---

## 1. Estado real verificado hoy

En `apps/dashboard/components/assistant/knowledge-tab.tsx`:

- `submit()` envía `expectedUpdatedAt` con `form.updatedAt` en cada `PATCH /api/knowledge/:id`.
- Ante un `409` el `catch` genérico muestra `messageFromBody(...)` y llama
  `loadItems({ keepError: true })`, pero **no actualiza `form.updatedAt`** ni
  explica que otro operador cambió la FAQ.
- El texto local se conserva en el formulario y en `sessionStorage` (draft por
  tenant+usuario de #78/#24), pero cualquier reintento con `Guardar` vuelve a
  enviar la revisión obsoleta y recibe otro `409`; el operador queda atrapado
  hasta copiar el texto manualmente o descartar.
- El API ya valida `expectedUpdatedAt` y responde `409 { error: "conflict" }`
  cuando la revisión no coincide (`apps/api/src/routes/api.ts`). **No requiere
  cambios** para #81.
- La UI de publicar (`publish`) ya refresca la fila ante `409` y requiere que
  el operador vuelva a pulsar Publicar; este issue se centra en la edición del
  formulario abierto.
- Error de sesión (`409 { error: "session_changed" }`) lo gestiona
  `lib/api.ts` + `SessionGuardProvider`; no debe confundirse con conflicto de
  conocimiento.

---

## 2. Comportamiento requerido

| Situación | Comportamiento |
|---|---|
| `PATCH` de edición devuelve `409 { error: "conflict" }` | Se conserva el texto local (sin sobrescribirlo). Se obtiene la versión actual del servidor y se muestra un panel de conflicto accesible con la versión actual y acciones explícitas. No se reintenta automáticamente. |
| Operador pulsa **Usar revisión actual con mi texto** | Se adopta explícitamente el `updatedAt` de la versión actual y se conserva lo que el operador tenga escrito en ese momento; el panel se cierra y se indica que revise y guarde de nuevo. El siguiente `Guardar` envía la revisión nueva; si el servidor cambió otra vez, vuelve a aparecer el conflicto. |
| Operador pulsa **Descartar mi texto y cargar versión actual** | Se sustituye el formulario por la versión actual del servidor (incluido `updatedAt`) y se limpia el conflicto; el borrador local se limpia al dejar de estar dirty. |
| `409` de sesión (`session_changed`) | Se mantiene el flujo global actual de `SessionGuardProvider`; no se muestra el panel de conflicto de conocimiento. |
| Otro error (500/red/validación) | Se mantiene el manejo actual de error/validación; si había un conflicto abierto, el texto local no se pierde. |
| Cancelar / editar otra FAQ / usar gap | Se limpia el estado de conflicto para no mostrarlo sobre otro formulario. |
| FAQ archivada o no encontrada al refrescar | Se busca también en `knowledge?status=archived`; si no aparece, se muestra error seguro y se refresca la lista sin inventar una revisión. |

Reglas de seguridad/UX:

- Sin reintento silencioso: tras un `409` solo se hace `GET` de lectura; el
  siguiente `PATCH` requiere una acción explícita del operador (adoptar + pulsar
  Guardar, o cargar versión actual).
- El texto local nunca se sobrescribe automáticamente al detectar el `409`.
- La validación de revisión del API permanece intacta; el cliente no la relaja.
- El panel debe ser accesible: `role="alert"`, texto claro en español, botones
  con nombres explícitos, sin depender solo del color.

---

## 3. Diseño de UI/estado

En `knowledge-tab.tsx`:

- Nuevo estado `conflict: { itemId: string; serverItem: KnowledgeItem } | null`.
- Helper puro `isKnowledgeConflictError(error)` que requiere
  `error instanceof ApiError && error.status === 409` y
  `(error.body as { error?: unknown }).error === "conflict"` (excluye
  `session_changed`).
- Helper `fetchKnowledgeConflictSnapshot(itemId)`:
  1. `GET knowledge` (activas: draft/published);
  2. si no está, `GET knowledge?status=archived` y deduplica por id;
  3. devuelve `{ items, current }`.
- En `submit()`:
  - en éxito: limpiar conflicto;
  - en `catch`, si `isKnowledgeConflictError(cause)` y hay `submittedForm.id`:
    - incrementar secuencia de items, consultar snapshot y aplicar la lista
      fresca;
    - si el formulario actual sigue siendo el mismo item, setear `conflict` con
      `serverItem` y limpiar error genérico/notice;
    - si el item ya no existe, mostrar error seguro y refrescar lista;
    - si el formulario cambió/desmontó durante el fetch, no mostrar conflicto.
  - en error no-conflicto: flujo actual.
- Panel de conflicto dentro de la sección del editor, visible cuando
  `conflict?.itemId === form.id`:
  - título “Otra persona actualizó esta pregunta”;
  - mensaje de que el texto local se conserva;
  - resumen de la versión actual: pregunta, respuesta, categoría, idioma,
    estado y fecha (`formatDateTime(serverItem.updatedAt)`);
  - botón **Usar revisión actual con mi texto** (`adoptCurrentRevision`):
    actualiza solo `updatedAt` del formulario actual con el del server,
    conserva el contenido local, cierra el panel y muestra notice “Revisión
    actual adoptada. Revisa tu texto y guarda de nuevo.”;
  - botón **Descartar mi texto y cargar versión actual** (`loadServerVersion`):
    carga el item del servidor completo (incluido `updatedAt`), cierra panel y
    muestra notice “Versión actual cargada.”;
  - ambos botones deshabilitados mientras `pending`.
- Limpiar `conflict` en `discardForm`, `edit` (applyEdit), `applyGapAsQuestion`
  y al archivar el item en edición. El conflicto guarda la identidad
  tenant+usuario y deja de mostrarse si la identidad cambia (además del reset
  global de drafts de #78).
- Mantener `formRef` sincronizado al aplicar una revisión programáticamente
  para que el guard anti-carrera de `submit()` no aborte un guardado inmediato.

---

## 4. Archivos previstos

### Modificados
- `apps/dashboard/components/assistant/knowledge-tab.tsx` — estado/panel de
  conflicto y acciones explícitas.
- `apps/dashboard/e2e/assistant.spec.ts` — mock de conflicto de edición y tests
  E2E de conservar/adoptar/descartar y ausencia de reintento silencioso.

### Nuevos
- `docs/planning/production-ready-v1/81-conflict-recovery.md` (este plan).
- `docs/planning/production-ready-v1/81-adversarial-review.md` — revisión
  adversarial previa a implementar.

### Sin cambios
- API (`apps/api`), schema/migraciones, auth/session guard global, contrato de
  `PATCH`/`expectedUpdatedAt`, otros formularios (#79 fuera de alcance).

---

## 5. Tests y evidencia

### E2E (`apps/dashboard/e2e/assistant.spec.ts`)
- Mock state añade `editConflictRemaining`; en el primer `PATCH` de contenido
  simula que otra persona actualizó la FAQ (`updatedAt` nuevo y respuesta
  nueva) y responde `409 { error: "conflict" }`.
- **Descartar:** editar kn-1, cambiar respuesta, Guardar → `409`; el texto
  local sigue en el textarea, el panel muestra la versión actual del servidor,
  solo existe 1 `PATCH`; pulsar “Descartar mi texto y cargar versión actual”
  → el formulario muestra la versión actual, el panel desaparece y no hay
  `PATCH` adicional.
- **Adoptar y reintentar:** mismo `409`; pulsar “Usar revisión actual con mi
  texto” → el texto local se conserva, el panel desaparece y **no** se envía
  `PATCH` todavía; pulsar Guardar → segundo `PATCH` con
  `expectedUpdatedAt` igual al `updatedAt` nuevo del servidor y contenido
  local; responde 200, notice “Pregunta actualizada” y el estado queda
  actualizado.
- Mantener los E2E existentes de CRUD/publicar/archivar/gaps/sesión.

### Gate
- `pnpm --filter @ab/dashboard typecheck`
- ESLint sobre archivos modificados
- E2E focalizado de `assistant.spec.ts` (o al menos tests nuevos) si el
  entorno local lo permite; si no, dejarlo a CI y declararlo.
- `pnpm verify` completo en CI (autoridad).

---

## 6. Criterios de aceptación → evidencia

| Criterio del issue | Cómo se cumple |
|---|---|
| Ante 409, el texto local se conserva y el operador entiende el conflicto | Panel `role="alert"` con explicación, versión actual visible y textarea local intacto; test E2E. |
| Existe acción explícita para revisar la versión actual y adoptar la nueva revisión, o descartar | Botones “Usar revisión actual con mi texto” y “Descartar mi texto y cargar versión actual”; tests E2E para ambas rutas. |
| No hay reintentos silenciosos contra una revisión más nueva | Tras 409 solo `GET`; test verifica que no hay segundo `PATCH` hasta pulsar Guardar tras adoptar. |
| Tests cubren el flujo y CI verde | E2E nuevos en `assistant.spec.ts` + typecheck/lint local; CI completa. |

---

## 7. Riesgos / mitigaciones

- **Confundir 409 de sesión con conflicto de conocimiento:** helper explícito
  por `body.error === "conflict"`; `session_changed` sigue en el flujo global.
- **Sobrescribir texto local en carrera:** el form solo se reemplaza en la
  acción “Descartar...”; en “adoptar” solo se cambia `updatedAt`.
- **Respuesta obsoleta de GET de conflicto pisando lista más nueva:** usar
  `itemsSeq` y abortar si cambió/desmontó; no aplicar si el formulario actual
  ya es otro item.
- **FAQ archivada entre la edición y el 409:** segundo GET a
  `knowledge?status=archived`; se usa solo para el panel de conflicto, sin
  fusionar archivadas en la lista activa. Si no aparece, error seguro que
  conserva el texto local sin reintento.
- **FAQ activa fuera de las primeras 500 filas:** limitación conocida por el
  tope de `GET knowledge`; lookup directo por id queda como follow-up #121.
  Mientras tanto se conserva el texto local y se muestra error seguro.
- **Doble clic en Guardar/adoptar:** `pending` deshabilita botones; guard de
  `formRef` evita aplicar escrituras de un formulario reemplazado.
- **Draft local:** se conserva en sessionStorage; al descartar/cargar versión
  actual deja de estar dirty y se limpia; no se borra en el 409.
- **E2E local costoso:** correr solo spec focalizado si el entorno lo permite;
  CI ejecuta la suite completa.
