# #24 — Pantalla Asistente con pestañas Resumen / Conocimiento / Configuración

## Objetivo y alcance

Consolidar Panel, Conocimiento y Configuración en una sola pantalla
`/asistente` con pestañas navegables por URL, reutilizando los endpoints
existentes. Añade la superficie de **knowledge gaps** (#48) en Conocimiento y
acciones de atención en Resumen. No cambia API ni esquema.

## Dependencias y no-alcance

- Depende de #23 (shell, tokens, provider `/me`, layout de 2 destinos).
- #25 reemplaza el contenido de la pestaña Configuración por el editor
  estructurado (en este issue se conserva la UI actual de configuración).
- #66 añadirá la pestaña `probar` bajo Asistente.
- #69 añadirá el indicador de salud en shell y Resumen (este issue deja el
  punto de integración/espacio en Resumen).
- No inventa tendencias, porcentajes, histórico ni métricas que
  `/api/dashboard/summary` no devuelva (#70).

## Rutas y pestañas

- `/asistente` → pestaña por defecto **Resumen**; query `?tab=resumen`.
- `?tab=conocimiento` → Conocimiento.
- `?tab=configuracion` → Configuración.
- Tab inválida o ausente → Resumen; tabs son enlaces/URL-state para
  recarga/atrás/adelante. En móvil, tabs en fila desplazable o segmented
  control sin ocultar scroll; en desktop fila bajo el header.
- Redirecciones legacy server-side:
  - `/knowledge` → `/asistente?tab=conocimiento`
  - `/settings` → `/asistente?tab=configuracion`
  - `/` ya no es Panel (es Bandeja #23); el antiguo componente Panel se
    traslada a Resumen y se elimina la página Panel antigua.
- `/settings/legal` sigue existiendo como ruta separada y enlace del menú de
  cuenta para `admin`/`legal`; no se mueve a tabs.
- Mantener `useSearchParams` dentro de `<Suspense>` o pasar `searchParams`
  desde page server component.

## Pestaña Resumen

Datos: `GET /api/dashboard/summary` → `openConversations`,
`automatedConversations`, `activeHandoffs`, `newLeads`, `failedMessages`,
`lastEventAt`.

UI propuesta:

- Cabecera “Asistente” + subtítulo orientado a negocio; estado de salud de
  #69 se insertará aquí cuando exista (slot `HealthSummaryCard`).
- Grid de métricas reales, cada una con etiqueta clara y acción cuando el
  destino exista:
  - **Conversaciones abiertas** → enlace a Bandeja (`/`).
  - **Con el asistente** (`automatedConversations`, conversaciones abiertas
    con `owner=automated`) → enlace `/?owner=automated`; no usar el label
    “Atendidas” que sugiere causalidad.
  - **Handoffs activos** (`activeHandoffs` = `handoff_requested` +
    `human_owned`) → sin filtro combinado en API; ofrecer acciones separadas
    **Requieren atención** (`/?owner=handoff_requested`) y **Conmigo**
    (`/?owner=human_owned`) sin afirmar que el número de cada acción es el
    total combinado.
  - **Clientes nuevos** (`newLeads`) → enlace `/?tab=clientes`.
  - **Mensajes fallidos** (`failedMessages`) → número real histórico (la query
    actual cuenta todos los fallos, no solo recientes); etiquetar/ayudar como
    “Fallos registrados (histórico)” para no alarmar por fallos ya resueltos.
    No inventar vista de fallos; cuando #69 esté, enlazar a salud/alertas
    recientes sin duplicar el contador.
- `lastEventAt` con `formatDateTime`; si es null mostrar “Sin eventos aún”.
- Botón **Actualizar** (recarga manual) y loading/error con reintento; no
  polling agresivo (opcional polling 30–60 s visibility-aware; botón siempre).
- Estado vacío honesto si configuración/sin datos: contadores en 0, sin
  gráficos falsos.

## Pestaña Conocimiento

Extraer la lógica de `app/(app)/knowledge/page.tsx` a componente reutilizable
(`components/assistant/knowledge-tab.tsx`), preservando:

- Listado `GET /api/knowledge` (no archivados), CRUD:
  - crear `POST /knowledge` con `locale`, `category`, `question`, `answer`
    (status por defecto `published` en API);
  - editar `PATCH /knowledge/:id`;
  - archivar `DELETE /knowledge/:id`.
- Validación: mostrar `issues` de API con `path: message`; estado de éxito
  visible y accesible.
- Mostrar estado (`published`/`draft`) en la tabla como badge, ya que
  `GET /knowledge` devuelve borradores y el asistente solo usa publicados;
  aclarar con nota “El asistente solo responde con preguntas publicadas”.
  Para filas `draft`, mostrar acción **Publicar** que hace
  `PATCH /knowledge/:id` con `{ status: "published" }` (soportado por
  `patchKnowledgeSchema` actual; sin API nueva). Esto permite completar #67
  (Teach requiere al menos una publicada) sin salir de la UI. Publicar una
  borrador recarga la lista y anuncia éxito/errores accesibles.
- Tabla responsive: en móvil usar cards/apilado; en desktop tabla.
- **Knowledge gaps**:
  - fetch `GET /knowledge-gaps?days=30` (selector opcional 7/30/90 días, query
    real); estados loading/error con reintento/vacío (“Sin preguntas sin
    respuesta en los últimos 30 días”).
  - Mostrar por gap: `sampleQuestion` (fallback `normalizedQuestion`),
    `count`, `locale` (ES/EN/—), `lastSeen`; orden ya viene por count desc.
  - Acción **Crear pregunta** / **Usar como pregunta** que:
    - cambia a la sección del formulario (en la misma pestaña),
    - prellena `question` con `sampleQuestion` (o normalized),
    - prellena `locale` con `gap.locale` si es `es|en` (si no, conserva),
    - deja `category` vacía o valor por defecto editable y NO guarda nada
      automáticamente; foco al campo de pregunta/categoría.
    - si `sampleQuestion` y `normalizedQuestion` son null/vacíos, deshabilitar
      la acción o mostrar texto “Pregunta sin texto” (no prellenar `undefined`).
  - No marcar gaps como resueltos (no hay API/estado para eso); al recargar
    gaps, los eventos siguen; aceptable y documentado.
- Formulario con cambios pendientes: registrar dirty en el
  `UnsavedChangesProvider` compartido; al intentar cambiar de tab/salir con
  una FAQ nueva/editada sin guardar, confirmar **Seguir editando** /
  **Descartar y salir**; `beforeunload` para recarga/cierre. (El editor de
  Configuración #25 usa el mismo mecanismo y las tabs respetan el guard.)
- Mantener compatibilidad con `e2e/legal-pages` no aplica; actualizar
  `e2e-screenshots/full-pages.spec.ts` para capturar `/asistente?tab=...`.

## Pestaña Configuración (versión #24)

- Reutilizar la UI actual de `/settings` extraída a
  `components/assistant/settings-tab.tsx`:
  - carga `GET /settings`;
  - flags actuales + textarea JSON + guardar borrador/publicar;
  - enlace Contenido legal solo si `platformRole` (preferentemente ya en menú
    de cuenta de #23; conservar acceso visible en Configuración si aplica);
  - issues de validación y avisos de borrador/publicado.
- #25 reemplazará el textarea principal por formularios estructurados; el
  componente debe quedar aislado para ese swap sin tocar Resumen/Conocimiento.
- Conservar todas las capacidades actuales: editar JSON, guardar borrador,
  publicar, ver errores.

## Archivos y componentes

Nuevos:

- `apps/dashboard/app/(app)/asistente/page.tsx` — client wrapper con tabs/
  search params (Suspense).
- `apps/dashboard/components/assistant/summary-tab.tsx`.
- `apps/dashboard/components/assistant/knowledge-tab.tsx`.
- `apps/dashboard/components/assistant/settings-tab.tsx` (versión inicial,
  refactorizada en #25).
- Páginas de redirección `apps/dashboard/app/(app)/knowledge/page.tsx`,
  `apps/dashboard/app/(app)/settings/page.tsx` → server redirects.
- `apps/dashboard/e2e/assistant.spec.ts`.

Modificados:

- `apps/dashboard/app/(app)/page.tsx` (ya no Panel; #23 Bandeja).
- `apps/dashboard/app/globals.css` — estilos tabs/summary/gaps.
- `apps/dashboard/lib/types.ts` — tipos `KnowledgeGap` si no existen.
- `apps/dashboard/e2e-screenshots/full-pages.spec.ts` — rutas `/asistente?...`
  + mocks de `/me`, `knowledge-gaps` y rutas nuevas.

## Implementación por pasos

1. Crear página `/asistente` + tabs URL-state y redirecciones `/knowledge`,
   `/settings`.
2. Extraer Knowledge actual a componente + añadir gaps y prefill.
3. Extraer Settings actual a componente aislado (sin cambiar aún el editor).
4. Implementar Resumen con Summary real + acciones a Bandeja.
5. E2E + screenshots + gate.

## Pruebas y evidencia

E2E (`assistant.spec.ts`, mocks):

- `/asistente` muestra Resumen con métricas mock y `lastEventAt`; tabs
  cambian URL/contenido y sobreviven reload; tab inválida cae a Resumen.
- Links de Resumen llevan a `/?owner=...`, `/?tab=clientes` correctos.
- Conocimiento: crear/editar/archivar con mocks; validación 422 muestra issues;
  gaps se cargan y “Usar como pregunta” prellena formulario sin POST; selector
  de días llama `knowledge-gaps?days=7/90`; estado vacío/error con retry.
- Configuración conserva JSON + guardar borrador/publicar con mocks y muestra
  errores 422 (el guard de dirty se detalla en #25).
- Conocimiento con formulario dirty: cambiar de tab/salir muestra confirmación;
  seguir editando conserva; descartar navega; sin cambios no hay diálogo.
- `/knowledge` y `/settings` redirigen a `/asistente?tab=...`; `/settings/legal`
  no redirige.
- Móvil 375px: tabs usables, sin overflow horizontal.
- Gate `pnpm verify`; probar fallo de redirección/gaps antes del fix.

## Riesgos y mitigaciones

- **Tamaño del componente**: separar por tabs y hooks para evitar un archivo
  monolítico; no compartir estado innecesario entre tabs.
- **Draft de conocimiento**: la API devuelve borradores en `status=active`;
  mostrar badge para no confundir “guardado” con “publicado”.
- **Gaps duplicados**: son eventos agregados; no prometer resolución; acción
  solo prellena.
- **Config con #25**: mantener props/estados mínimos y helpers extraídos para
  que #25 cambie solo `settings-tab.tsx` y helpers de config.
