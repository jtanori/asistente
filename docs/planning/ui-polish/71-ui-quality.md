# #71 — Calidad UI transversal: estados, accesibilidad y responsive

## Objetivo y alcance

Pase final de calidad sobre todas las pantallas nuevas de UI Polish (#23, #24,
#25, #69, #66, #67): unificar feedback de carga/error/éxito/ vacío con
reintento y regiones accesibles, revisar teclado/foco/contraste, eliminar deuda
inline y verificar responsive real en móvil. No añade features de producto ni
cambia API/esquema.

## Dependencias, estado actual y no-alcance

- Se ejecuta **después** de #23, #24, #25, #69, #66 y #67 y **antes** de #53.
- **Estado actual (re-auditado 2026-12-24):** #23/#24 implementados (#75/#77).
  Ya existen `AppShellProvider`, `AppHeader` con nav/menú de cuenta,
  `UnsavedChangesProvider` + `GuardedLink` con `<dialog>` nativo, tabs de
  Asistente con `aria-current`, `role="log" aria-live="polite"` en el hilo de
  conversación, panel de contexto con `<dialog>` en móvil, y
  `--text-muted: #6B6F78` ya corregido. `--text-faint: #7B7F88` sigue midiendo
  3.75:1 sobre canvas / 4.01:1 sobre blanco y se usa en placeholders/disabled
  (ver punto 2). El único `style={{...}}` inline encontrado está en
  `cambiar-password/page.tsx`. No existen aún los componentes `components/ui/*`
  ni `ui-quality.spec.ts`.
- No rediseña la dirección visual ni introduce librería UI nueva.
- No implementa un audit WCAG formal externo; cubre checklist práctica y
  pruebas automatizadas donde es posible.
- No cambia auth, legal público ni `/settings/legal` salvo correcciones
  visuales mínimas que no alteren flujos.

## Inventario de problemas a cerrar (auditoría #18 P2/P3)

1. **Feedback heterogéneo:** `Cargando…` suelto, `.error-box` sin reintento,
   avisos de éxito inconsistentes, falta `aria-live`.
2. **Accesibilidad:** foco poco gestionado en menús/sheets/tabs, contraste de
   `--text-faint`/deshabilitados, semántica de regiones.
3. **Responsive:** tablas con `min-width: 560px`, Bandeja/Asistente/
   Configuración en 360–390 px, targets táctiles y overflow.
4. **Deuda visual:** estilos inline (`cambiar-password`), clases ad-hoc nuevas.
5. **Recuperación de errores:** errores sin acción de reintento o sin mensaje
   claro; estados vacíos poco útiles.

## Implementación

### 1. Patrón compartido de feedback (`components/ui/*`)

Crear componentes cliente pequeños y reutilizables en
`apps/dashboard/components/ui/` (sin dependencias nuevas):

- `ErrorState({ title?, message, onRetry?, retryLabel? })`:
  `role="alert"`, mensaje visible, botón **Reintentar** si `onRetry`, foco
  opcional; compatible visual con `.error-box` (hoy usado en múltiples
  pantallas; conservar clases donde los tests existentes las buscan).
- `EmptyState({ title, description?, action? })`: mensaje claro orientado a
  siguiente paso.
- `LoadingState({ label?, variant? })`: `aria-busy="true"` en contenedor o
  texto con `role="status"`; skeleton/spinner CSS opcional respetando
  `prefers-reduced-motion`.
- `InlineNotice({ tone: "success"|"info"|"warning"|"error", children })`:
  `role="status"`/`aria-live="polite"` para éxito/info; `role="alert"` para
  error; estilos con tokens.
- `FormErrorSummary({ issues, onFocusField? })`: `role="alert"` con lista
  mapeada a labels legibles (reutilizable en #25/#67/#24) y foco al resumen/
  primer campo inválido.
- `VisuallyHidden`/`useAnnounce` si hace falta anunciar cambios dinámicos sin
  duplicar regiones.

Reglas de uso:

- Reemplazar en las pantallas de #23–#67 los textos sueltos y cajas ad-hoc por
  estos componentes, conservando las clases `.error-box` donde tests existentes
  las esperen o actualizando tests justificadamente.
- Cargar datos: mostrar `LoadingState` solo en carga inicial; en refrescos
  posteriores mantener contenido y mostrar indicador discreto (no parpadeo).
- Error de carga: `ErrorState` con `onRetry` que vuelve a ejecutar el fetch.
- Acciones (guardar/publicar/takeover/enviar/probar): mostrar éxito en
  `role=status` (o `InlineNotice tone=success`); error en `role=alert` cerca de
  la acción; deshabilitar mientras pending con label de progreso.
- No anunciar cada polling de 5 s como nuevo si no hay mensajes nuevos; usar
  `role="log"`/`aria-live` solo para hilo/estado cuando corresponda y evitar
  re-anunciar todo el hilo en cada refresh (comparar última longitud/id).

### 2. Accesibilidad y teclado

- **Shell/nav:**
  - `<header>` con marca, `<nav aria-label="Secciones">`, `aria-current="page"`
    en destino activo (ya implementado en #23/#24); **falta** skip link “Saltar
    al contenido” al inicio; `<main id="contenido">` ya existe en el layout.
  - Menú de cuenta: botón con `aria-haspopup="menu"`/`aria-expanded`,
    `role="menu"` (ya implementado), cierre con Escape/click fuera y retorno de
    foco al botón (verificar y cubrir con E2E); orden de tab lógico.
  - Bottom nav móvil: `aria-label`, textos con nombre accesible, target >=44
    px, `aria-current` (revisar los existentes en #71).
- **Bandeja:**
  - Lista de conversaciones como botones/enlaces con foco visible y
    `aria-current` en seleccionada; filtros con `aria-pressed` o links.
  - Hilo: `role="log"`/`aria-live="polite"` ya existe en
    `conversation-thread.tsx`; revisar que no re-anuncie todo el hilo en cada
    polling y anunciar solo mensajes nuevos/errores; cada mensaje con
    etiqueta de remitente/hora legible.
  - Sheet de contexto ya usa `<dialog>` nativo (`showModal`) en `inbox-screen.tsx`;
    verificar `aria-labelledby`, cierre Escape/backdrop/botón y retorno de foco;
    en desktop panel normal.
  - Composer: label, `aria-describedby` para ayuda/error, Enter/Shift+Enter
    según decisión documentada, foco no atrapado.
- **Asistente/tabs:** tabs ya implementados como enlaces/URL-state (`nav
  aria-label` + `aria-current` en `assistant-screen.tsx`); mantener ese patrón
  (no migrar a `role=tablist`); añadir tab Probar en #66 y verificar foco
  visible. Formularios #25/#67 y tarjeta health #69 deben seguir las reglas
  ARIA de abajo.
- **Diálogo de cambios sin guardar:** `<dialog>` nativo ya implementado en
  `UnsavedChangesProvider`; al extenderlo en #25/#67 verificar foco
  atrapado/retornado, Escape = seguir editando, acciones extra y que los tests
  de `KnowledgeTab` sigan pasando.
- **Formularios (#25/#67):** cada input/select/textarea con `<label htmlFor>`;
  fieldsets con legend; errores `aria-invalid` y `aria-describedby`; summary
  con `role=alert`; no depender solo del color para errores/estados.
- **Contraste:** calcular ratios de tokens Warm Precision (texto normal >=4.5:1,
  texto grande/UI >=3:1, estados deshabilitados revisados). Valores medidos al
  2026-12-24: `#22252B` sobre `#F8F7F5` = 14.34:1; `#C8103E` sobre blanco =
  5.83:1; `--text-muted: #6B6F78` = 4.70:1 sobre canvas / 5.04:1 sobre blanco
  (ya aplicado); `--danger #B42318` = 6.14:1, `--attention #B45309` = 4.69:1,
  `--ok #15803D` = 4.68:1 sobre canvas. **Pendiente:** `--text-faint: #7B7F88`
  = 3.75:1 sobre canvas / 4.01:1 sobre blanco (no cumple AA) y se usa en
  placeholders y texto de botones deshabilitados; ajustar texto informativo a
  >=4.5:1 (p. ej. `#6B6F78`) y documentar el criterio de deshabilitados. El
  acento Crimson no se usa para errores. Añadir prueba E2E que calcule
  contraste de pares clave desde `getComputedStyle` (helper JS puro sin nuevas
  dependencias).
- **Movimiento:** respetar `prefers-reduced-motion` ya existente; no añadir
  animaciones bloqueantes.

### 3. Responsive real

- Probar 360×800 y 390×844 (además de desktop 1280/1440):
  - Bandeja: lista→hilo, volver, contexto sheet, composer visible y usable con
    teclado móvil; Clientes en cards; sin scroll horizontal.
  - Asistente tabs/Resumen/Conocimiento: cards/tablas apiladas; gaps y formulario
    usables; sin acciones críticas ocultas.
  - Configuración estructurada: fieldsets apilados, inputs full width, modo
    JSON usable (monospace con scroll interno, no página), botones guardar/
    publicar accesibles.
  - Preview/Onboarding: composer/hilo y stepper/wizard apilados; sin overflow.
  - `/settings/legal` y páginas públicas: sin regresiones de layout.
- Reemplazar tablas anchas por patrón cards/apilado en móvil donde aplique
  (usar CSS `@media` o componente dual); no ocultar columnas críticas sin
  alternativa accesible.
- Evitar `overflow-x` global; verificar
  `document.documentElement.scrollWidth <= window.innerWidth` en E2E en rutas
  clave.

### 4. Deuda visual y consistencia

- Eliminar `style={{ marginTop: 0 }}` en `cambiar-password/page.tsx` y
  cualquier `style` inline en nuevas pantallas; mover a clases en
  `globals.css`.
- Revisar clases ad-hoc nuevas: reutilizar tokens/componentes; documentar en
  `globals.css` secciones claras.
- Revisar estados disabled/hover/focus/active en botones, links, inputs y
  selects; consistencia de radios, sombras y espaciado.

## Archivos y componentes

Nuevos:

- `apps/dashboard/components/ui/error-state.tsx`, `empty-state.tsx`,
  `loading-state.tsx`, `inline-notice.tsx`, `form-error-summary.tsx`,
  `index.ts`.
- `apps/dashboard/e2e/ui-quality.spec.ts` (estados, teclado/foco, contraste,
  responsive 360/390).
- `apps/dashboard/lib/contrast.ts` (helper de cálculo de contraste para test o
  script; puro).

Modificados:

- `apps/dashboard/app/globals.css` — clases de estados, focus, responsive,
  tokens ajustados.
- Pantallas/componentes de #23/#24/#25/#66/#67/#69 para usar patrones y quitar
  estilos ad-hoc.
- `apps/dashboard/app/cambiar-password/page.tsx` — quitar inline style.
- Tests existentes que dependan de `.error-box`/textos: adaptar sin perder
  cobertura (mantener selectores estables donde sea posible).

## Pruebas y evidencia

E2E `ui-quality.spec.ts` con mocks:

- **Estados:** cada pantalla clave (Bandeja, Asistente/Resumen, Conocimiento,
  Configuración, Preview, Onboarding, Health) muestra loading, error con
  botón Reintentar que recupera al segundo intento, éxito accesible
  (`role=status`/alert). Probar al menos Bandeja, Configuración, Preview y
  Onboarding; si alguna no aplica, justificar.
- **Teclado/foco:** tabular por shell/nav/menú cuenta (abrir/Escape/foco
  vuelve), sheet de contexto (abrir/Escape/foco vuelve), tabs de Asistente
  (URL/aria-current), formularios (labels/errores con aria-invalid). No
  necesariamente automatizar todo el teclado por cada pantalla, pero sí
  asserts de atributos/roles y focus visible.
- **Contraste:** test calcula ratios de tokens principales/fondo y falla si
  <4.5 para texto normal; incluir estados de error/atención/ok y texto muted.
- **Responsive:** viewport 360×800 y 390×844; rutas `/`,
  `/?tab=clientes`, `/asistente?tab=resumen`, `?tab=conocimiento`,
  `?tab=configuracion`, `?tab=probar`, `/asistente/onboarding`: sin overflow
  horizontal; acciones críticas visibles; sheet/composer usables.
- **Regresiones:** `inbox.spec.ts`, `assistant.spec.ts`,
  `conversation-thread.spec.ts`, `legal-pages.spec.ts`,
  `check-dashboard-routes.sh` siguen pasando; `/settings/legal` sin cambios
  funcionales; actualizar los mocks de `/api/backend/**` con health/preview si
  aún no están en cada spec.
- **Gate:** `pnpm verify`; probar que el test de contraste/overflow/retry falla
  antes de la corrección correspondiente (evidencia de gate rojo→verde).

## Riesgos y mitigaciones

- **Scope creep:** solo calidad/estados/a11y/responsive; no añadir features ni
  rediseñar flujos. Cualquier bug funcional encontrado se registra como issue
  aparte salvo que rompa un criterio de #23–#67.
- **Regresiones por refactor de estados:** hacerlo después de las features para
  tocar UI ya estable; mantener tests E2E de features existentes.
- **Contraste sin librería de a11y:** helper propio de contraste + revisión
  manual/guiada por tokens; no añadir axe si audit-gate/tiempo no lo justifica
  (evaluar si se añade como devDependency solo con aprobación y allowlist).
- **`aria-live` ruidoso en polling:** anunciar solo mensajes nuevos/estado
  relevante, no el hilo completo en cada refresco.
- **Sheet/dialog en móvil:** usar `<dialog>` nativo para foco/Escape robusto;
  probar en Playwright que abre/cierra y no deja scroll de fondo.
