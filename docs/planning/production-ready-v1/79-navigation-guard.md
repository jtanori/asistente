# #79 — Navigation guard completo para Back/Forward

**Fecha:** 2026-12-25  
**Estado:** Plan aprobado (ver `79-adversarial-review.md`), decisión en ADR-005 e implementado; verificación en el PR.  
**Issue:** #79 (`feat(dashboard): navigation guard completo para Back/Forward`)  
**Milestone:** Production Ready V1  
**Base verificada:** `main` en `92dd802` (después de #72).

---

## 1. Estado actual verificado

- `apps/dashboard/components/guarded-link.tsx`: usa `Link onNavigate` y cancela navegación de links con `confirmDiscard`; conserva SPA `router.push/replace`.
- `apps/dashboard/components/unsaved-changes-provider.tsx`:
  - `useUnsavedChangesGuard` registra `{ dirty, onDiscard, saveDraft }`;
  - `confirmDiscard` abre un `<dialog>` modal con “Seguir editando”, “Guardar borrador y salir/probar” y “Descartar y salir/probar”;
  - `beforeunload` cubre recarga/cierre;
  - **no escucha `popstate`** ni mantiene índice/token de historial.
- `apps/dashboard/components/app-header.tsx`: logout usa `confirmDiscard` + `hardNavigate`.
- Formularios registrados: `Knowledge` (sin `saveDraft`; draft en `sessionStorage`), `Settings` (`saveDraft`), `Onboarding` (`saveDraft`).
- E2E actual `assistant.spec.ts` “browser back preserves the unsaved knowledge draft in sessionStorage” espera hoy que Back navegue fuera sin preguntar; con #79 debe actualizarse a la nueva política de confirmación.
- `next` del dashboard: 15.5.31 (root 16.4.6; no se cambia).

## 2. Decisión y alcance

- **No** se agrega `next-navigation-guard`; decisión y tradeoffs en
  `docs/architecture/adr-005-navigation-guard.md` (licencia MIT, última versión
  0.2.0 de jun-2025, peer Next ^14/^15, interceptor global de links con fallback
  a navegación dura, probable fricción con Next 16 root y con `GuardedLink`).
- Se porta de forma acotada el patrón de índice/token de historial:
  - `lib/history-tracking.ts` (nuevo) mantiene `token` e `index` en
    `history.state` con un patch único de `history.pushState`/`replaceState`.
  - `UnsavedChangesProvider` intercepta `popstate` antes que el router de Next
    (layout effect), restaura la entrada renderizada si hay cambios sucios y
    reutiliza el diálogo existente.
- Se conservan `GuardedLink`, `beforeunload`, el draft de `sessionStorage` y las
  acciones `saveDraft`/`onDiscard` actuales.
- No cambian API, auth, schema ni contratos de negocio.

## 3. Comportamiento

| Acción | Comportamiento |
|---|---|
| Back/Forward sin formularios sucios | Navegación normal de Next; sin diálogo; índice renderizado se actualiza. |
| Back/Forward con formulario sucio | Se intercepta `popstate`, se restaura la URL/entrada actual antes de mostrar el diálogo “Cambios sin guardar”; el DOM/formulario no se desmonta. |
| “Seguir editando” o Escape | Solo cierra el diálogo; URL e inputs quedan intactos; datos del formulario conservados. |
| “Descartar y salir” | Ejecuta `onDiscard` de los guards sucios y navega al destino con `history.go(targetIndex - renderedIndex)`; sin entrada duplicada. |
| “Guardar borrador y salir” | Espera `saveDraft()`; si falla, permanece en la página y cierra el diálogo; si guarda, navega al destino. |
| Forward history | La marca inicial y dirty usan solo `replaceState`/estado en memoria; nunca `pushState` mientras se registra dirty, por lo que Forward no se trunca. Aceptar Back/Forward usa `history.go`, sin perder la entrada inversa. |
| Traversal adicional mientras hay diálogo/restauración | Se detiene y se regresa a la entrada renderizada. |
| Link sucio | Sin cambios: `GuardedLink` + `confirmDiscard`; al aceptar `router.push/replace` incrementa/actualiza índice vía patch. |
| Recarga/cierre | `beforeunload` nativo existente. |

## 4. Diseño técnico

### `apps/dashboard/lib/history-tracking.ts`
- `ensureHistoryTracking()` idempotente:
  - captura `pushState`/`replaceState` originales;
  - lee token/índice existentes o crea token aleatorio + índice 0;
  - parchea `window.history.pushState` (incrementa índice y añade claves al
    state) y `replaceState` (conserva índice y añade claves);
  - si la entrada actual no tiene marca, la escribe con `replaceState`
    original (no altera longitud/Forward).
- `readHistoryToken`/`readHistoryIndex`/`createHistoryToken` para el provider.
- Preserva `history.state` de Next (spread) y el `url`/título original.

### `UnsavedChangesProvider`
- `PendingAction` añade `onCancel?: () => void`.
- `confirmDiscard(action, { target?, onCancel? })`.
- Refs:
  - `blockedTraversalRef`: `{ targetIndex, target }` del traversal interceptado;
  - `restoringTraversalRef`: restauración en curso;
  - `allowedTraversalIndexRef`: índice one-shot permitido tras aceptar.
- Layout effect (isomórfico) registra listener `popstate`:
  - token/índice inválido → adopta la entrada y deja pasar;
  - índice permitido one-shot → limpia refs, actualiza `rendered.index` y deja
    pasar a Next;
  - `delta === 0` (popstate de restauración) → `stopImmediatePropagation`; si hay
    traversal bloqueado pendiente, abre el diálogo existente con
    `target` destino, `saveDraft` encontrado y `onCancel` que limpia refs;
  - si hay traversal bloqueado/restauración en curso → bloquea y llama
    `history.go(rendered.index - nextIndex)`;
  - sin cambios sucios → actualiza `rendered.index` y deja pasar;
  - sucio → `stopImmediatePropagation`, guarda `{targetIndex,target}` y restaura
    con `history.go(-delta)`; al llegar el popstate delta 0 se abre el diálogo.
- Acción aceptar: `allowedTraversalIndexRef = targetIndex` y
  `history.go(targetIndex - rendered.index)`.
- `keepEditing` y fallo de `saveDraft` invocan `pending.onCancel?.()`.
- `discardAndContinue`/`saveAndContinue` mantienen su lógica actual y luego
  ejecutan `action`.
- `pending.target` permite reutilizar el texto “Guardar borrador y probar” si el
  destino es `tab=probar`.

## 5. Archivos previstos

### Nuevos
- `apps/dashboard/lib/history-tracking.ts`
- `docs/architecture/adr-005-navigation-guard.md`
- `docs/planning/production-ready-v1/79-navigation-guard.md`
- `docs/planning/production-ready-v1/79-adversarial-review.md`

### Modificados
- `apps/dashboard/components/unsaved-changes-provider.tsx`
- `apps/dashboard/e2e/assistant.spec.ts` (reemplazar test de Back actual por E2E
  de guard; añadir Back/Forward, Escape, cancelar, aceptar, Forward con dirty,
  save draft desde historial y navegación normal sin dirty).

### Sin cambios
- API, schema/migraciones, auth/session guard, `GuardedLink`, formularios y
  contratos; sin dependencias nuevas/lockfile.

## 6. Tests E2E (`assistant.spec.ts`)

- Reemplazar “browser back preserves the unsaved knowledge draft in sessionStorage”
  por:
  1. **Back sucio + Escape/Seguir editando/Descartar + Forward:**
     - Resumen → Conocimiento, escribir pregunta;
     - `goBack()` → diálogo visible, URL sigue en `tab=conocimiento`, input
       conservado; Escape cierra, URL/input intactos;
     - `goBack()` → “Seguir editando” conserva URL/input;
     - `goBack()` → “Descartar y salir” navega a `/asistente` (Resumen);
     - `goForward()` regresa a Conocimiento (sin entrada muerta/duplicada).
  2. **Forward no se trunca al registrar dirty:**
     - Resumen → Conocimiento → Configuración (sin dirty), `goBack()` a
       Conocimiento (Forward = Configuración);
     - escribir en Pregunta (dirty), `goForward()` → diálogo, URL/input en
       Conocimiento tras cancelar; segundo `goForward()` → aceptar y llegar a
       Configuración.
  3. **Save draft desde Back:**
     - Resumen → Configuración, editar nombre, `goBack()` → diálogo,
       “Guardar borrador y salir” → guarda draft y navega a Resumen.
  4. **Navegación normal sin dirty:** Back/Forward entre pestañas sin diálogo.
- Mantener tests existentes de links, beforeunload, save draft/probar, sesión.

## 7. Criterios de aceptación → evidencia

| Criterio | Evidencia |
|---|---|
| Decisión documentada con tradeoffs | ADR-005 (librería vs port acotado, licencia/mantenimiento/compat/lockfile). |
| Back/Forward con cambios pide confirmación sin perder formulario al cancelar | Listener popstate intercepta y restaura antes del diálogo; E2E Back/Forward + cancelar/Escape. |
| Escape y “Seguir editando” preservan URL y datos; Forward no se trunca al registrar dirty | Refs/E2E 1 y 2. |
| Guardar/descartar deja historial consistente sin duplicados/pasos muertos | Aceptar usa `history.go(targetIndex - rendered.index)`; E2E Forward/Back y save draft. |
| Tests E2E cubren escenarios; CI verde | E2E nuevos + CI completa. |

## 8. Riesgos y mitigaciones

- **Next procesa popstate antes:** listener en layout effect antes del `useEffect`
  del router; stopImmediatePropagation. Verificado por E2E.
- **Restauración genera loops:** delta 0 se consume sin propagar; índice
  permitido one-shot.
- **Forward truncado:** solo `replaceState` para marcar estado; dirty no toca
  historial.
- **Diálogo cerrado deja refs colgadas:** `onCancel` limpia blocked/restoring;
  aceptar limpia en popstate admitido.
- **Back/Forward rápido:** traversal extra mientras bloqueado se regresa a la
  entrada renderizada.
- **Save draft lento/fallido:** `saving` bloquea controles; si falla no navega y
  cierra diálogo; no se pierde el formulario.
- **E2E local:** CI es autoridad (máquina local restringida).
