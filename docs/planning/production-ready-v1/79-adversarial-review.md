# Adversarial review — Plan #79 (navigation guard Back/Forward)

**Plan revisado:** `docs/planning/production-ready-v1/79-navigation-guard.md`  
**ADR:** `docs/architecture/adr-005-navigation-guard.md`  
**Fecha:** 2026-12-25  
**Base:** `main` en `92dd802` (después de #72)  
**Tipo:** revisión adversarial previa (historial, Next App Router, carreras, diálogo, E2E, dependencia).  
**Veredicto:** **Aprobado para implementación tras incorporar las correcciones de este documento.**

---

## Findings y disposiciones

| ID | Severidad | Finding | Disposición | Ajuste en el plan |
|---|---|---|---|---|
| 79-1 | **Major** | `popstate` no es cancelable; si Next lo procesa primero, la página cambia y el formulario se pierde aunque se muestre un diálogo. | **Fixed** | Listener en layout effect isomórfico (antes del `useEffect` del App Router), `event.stopImmediatePropagation()`, restauración con `history.go(-delta)` antes de abrir el diálogo; E2E verifica DOM/inputs tras Back/Forward cancelado. |
| 79-2 | **Major** | Marcar la entrada actual con `pushState` o cualquier push al registrar dirty truncaría Forward. | **Fixed** | Solo `replaceState` para escribir la marca inicial; registrar dirty no toca history; patched `pushState` solo en navegaciones reales; E2E de Forward preservado tras dirty. |
| 79-3 | **Major** | Aceptar Back/Forward con `router.push`/`replace` crearía entradas duplicadas o pasos muertos. | **Fixed** | Aceptar usa `history.go(targetIndex - rendered.index)` con `allowedTraversalIndexRef` one-shot; no se empuja entrada; E2E Back aceptar + Forward de vuelta. |
| 79-4 | **Major** | El `popstate` de restauración podría ser procesado por Next o re-interceptado generando bucles. | **Fixed** | En `delta === 0` se hace `stopImmediatePropagation` y solo se abre el diálogo si hay traversal pendiente; el índice permitido se consume una vez y se limpian refs. |
| 79-5 | **Major** | “Guardar borrador y salir” desde Back/Forward debe esperar el guardado y no navegar si falla, sin dejar el diálogo colgado. | **Fixed** | Reutiliza `saveDraft` existente; `saving` deshabilita controles; si falla, cierra diálogo vía `onCancel` (URL ya restaurada) y conserva formulario. E2E de save draft desde Back. |
| 79-6 | **Major** | Escape/“Seguir editando” debe cerrar sin mover historial ni dejar `blockedTraversalRef` colgado. | **Fixed** | `PendingAction.onCancel` limpia blocked/restoring; como la URL ya se restauró antes de abrir el diálogo, cancelar no necesita `history.go`; E2E Escape + Seguir editando. |
| 79-7 | **Major** | Back/Forward rápido mientras hay diálogo/restauración puede mover el browser a otra entrada y desincronizar el índice. | **Fixed** | Si existe blocked/restoring o traversal permitido pendiente, se detiene y se ejecuta `history.go(rendered.index - nextIndex)` para volver a la entrada renderizada. |
| 79-8 | **Major** | El patch de history podría romper el estado interno de Next o su propio patch de history ejecutado en `useEffect`. | **Fixed** | Layout effect instala el patch antes del `useEffect` de Next; se hace spread de `history.state` preservando claves internas, se delegan `unused`/`url` y el `popstate` permitido sigue llegando a Next. Verificado por E2E (navegación normal + guard). |
| 79-9 | **Minor** | `next-navigation-guard@0.2.0` tiene peer Next ^14/^15, sin release posterior a jun-2025, interceptor global de `<a>` con fallback a navegación dura y choca con `GuardedLink`. | **Fixed (decisión)** | ADR-005 documenta rechazo de la dependencia y port acotado; sin lockfile nuevo. |
| 79-10 | **Minor** | Entradas de historial no marcadas (navegación dura previa) tienen token/índice desconocidos. | **Accepted / documentado** | Se adoptan con token nuevo/índice 0 y se dejan pasar; el bloqueo de navegación dura fuera del shell corresponde a `beforeunload`, documentado en ADR-005. |
| 79-11 | **Minor** | El test E2E existente de Back sin diálogo contradice la nueva política de #79. | **Fixed** | Se reemplaza por E2E de guard Back/Forward, Escape, Seguir editando, Descartar, save draft y navegación normal sin dirty. |
| 79-12 | **Minor** | `history.go` es asíncrono; el diálogo podría abrirse antes de que la URL esté restaurada. | **Fixed** | El diálogo se abre únicamente en el `popstate` de restauración delta 0; E2E espera URL original al ver el diálogo. |
| 79-13 | **Minor** | Páginas públicas/login no tienen provider de cambios sin guardar y no deben romperse. | **Rejected (scope)** | El patch de historial solo se instala al montar `(app)` provider; público/login quedan fuera. |
| 79-14 | **Minor** | ¿Se cubre `tab=probar` con el label de guardar borrador? | **Fixed** | `target` del traversal se pasa a `confirmDiscard`, por lo que `targetIsProbar` sigue funcionando. |
| 79-15 | **Minor** | E2E locales costosos/en máquina restringida. | **Accepted** | `.agent-local.md`: CI ejecuta la suite E2E completa como autoridad; local typecheck/lint focalizados. |

---

## Revisión por dimensiones

### Alcance
- Guard de historial en dashboard (`history-tracking.ts` + `UnsavedChangesProvider`)
  y E2E; sin API/schema/auth/dependencias.

### Seguridad / integridad de navegación
- No se pierde el formulario al cancelar; no hay reintento/guardado silencioso;
  dirty nunca trunca Forward; aceptar reutiliza la entrada real.
- No se expone ni persiste información sensible en `history.state` (solo token
  aleatorio e índice).

### Edge cases
- Back/Forward sin dirty, Back/Forward con dirty, Forward tras dirty, Escape,
  cerrar con “Seguir editando”, save draft exitoso/fallido, discard, traversal
  rápido, Entrada sin marca, restauración delta 0, links y logout existentes.

### Tests
- E2E de los escenarios de aceptación; tests previos de `GuardedLink`,
  beforeunload, save draft/probar y sesión preservados.

### Docs
- ADR-005 + plan + esta revisión.

---

## Conclusión

El port acotado cubre los requisitos de #79 sin dependencia nueva, preservando
SPA y el diálogo existente. **Listo para implementación.**
