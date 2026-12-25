# ADR-005: Guard de navegación Back/Forward con índice de historial propio

- **Status:** accepted
- **Date:** 2026-12-25
- **Issue:** #79
- **Context:** El shell del dashboard protege formularios sucios (`Knowledge`, `Settings`, `Onboarding`) con `GuardedLink` (`Link onNavigate`), `beforeunload` y un diálogo propio en `UnsavedChangesProvider`. Eso cubre clicks en links, salida/recarga y acciones internas, pero no Back/Forward del navegador: la navegación soft de Next App Router no pasa por `GuardedLink` y el `beforeunload` no aplica a history traversal.

## Opciones evaluadas

1. **Adoptar `next-navigation-guard@0.2.0`**
   - Licencia MIT; sin dependencias runtime; peer `next ^14 || ^15`, `react ^18/19`.
   - Apto para el Next 15.5.31 del dashboard, pero no para el Next 16.4.6 del root del monorepo; agrega deuda de lockfile/peer con cada upgrade.
   - Provee provider + hook y parchea history/popstate, pero también instala un interceptor global de clicks de `<a>` que, al aceptar, intenta `window.next.router` o cae a `location.href` (navegación dura). Nuestro `GuardedLink` ya usa el hook oficial `onNavigate` de Next 15.3+ y necesita conservar navegación SPA y las acciones `saveDraft`/`onDiscard` del diálogo existente.
   - Mantenimiento observado: versión 0.2.0 publicada en junio 2025, sin releases posteriores; no hay garantía de compatibilidad con Next 16.
2. **Portar de forma acotada el patrón de índice/token de historial** (elegida)
   - Sin dependencia nueva ni cambio de lockfile.
   - Se conserva `GuardedLink` y todo el flujo de diálogo/guardado existente.
   - Superficie pequeña: marcar entradas con `token`/`index` en `history.state`, escuchar `popstate` antes que el router de Next, interceptar traversal sucio, restaurar la entrada traducida y aceptar mediante `history.go(index)` una sola vez.

## Decisión

Implementar un guard de historial propio en el dashboard:

- `lib/history-tracking.ts`: patch único de `history.pushState`/`replaceState` para mantener `token` aleatorio e `index` entero en cada entrada; la marca inicial se escribe con `replaceState` (nunca `pushState`) para no truncar Forward.
- `UnsavedChangesProvider`: layout effect (antes del `useEffect` del App Router de Next) registra un listener de `popstate` que:
  1. detecta traversals no manejados y los deja pasar;
  2. si hay formularios sucios, detiene la propagación del evento (Next no navega todavía), registra el índice destino y restaura la entrada renderizada con `history.go(-delta)`;
  3. al completarse la restauración (delta 0, sin propagar a Next), abre el diálogo existente “Cambios sin guardar”, con `saveDraft`/`onDiscard`;
  4. **Seguir editando / Escape** solo cierra el diálogo (la URL y el formulario ya quedaron en la entrada original);
  5. **Guardar borrador** espera el guardado y luego navega; si falla, permanece en la página;
  6. **Descartar** ejecuta los `onDiscard` y luego navega;
  7. la navegación aceptada se hace con `history.go(targetIndex - rendered.index)` y una marca one-shot `allowedTraversalIndex`; el `popstate` destino se deja pasar a Next sin empujar una entrada nueva (sin duplicados ni pasos muertos);
  8. traversals adicionales mientras hay un diálogo/restauración en curso se bloquean y se regresan a la entrada renderizada.

## Trade-offs y límites

- Mantenemos el código del guard (estimado ~150 LOC + tests E2E) en lugar de una dependencia de terceros con compatibilidad limitada a Next 15.
- `history.state` se extiende con claves propias `__ab_history_token`/`__ab_history_index`, preservando el estado interno de Next mediante spread.
- Entradas de historial no marcadas (p. ej. una navegación dura desde fuera del shell) se adoptan con un token nuevo y se dejan pasar; no se promete bloquear una navegación dura fuera del shell (para eso está `beforeunload`).
- El guard cubre `popstate` del shell; `GuardedLink` sigue cubriendo clicks de links y `beforeunload` cubre cierre/recarga. Si en el futuro Next expone un blocker oficial de App Router, se puede migrar y retirar este módulo.
- Tests: E2E reales con `page.goBack()`/`page.goForward()`, Escape, cancelar, aceptar, Forward tras dirty y save-draft desde historial.
