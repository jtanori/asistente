# UI Polish — Base técnica y acuerdos compartidos

> Planificación previa a implementación. Todos los issues de UI Polish deben
> respetar estos acuerdos para evitar contratos divergentes entre PRs.
> Reconciliación de producto: `docs/design/wasistant-ui-direction-unified.md`.
>
> **Re-auditoría 2026-12-24:** #23 y #24 ya están implementados (#75/#77); los
> planes de #25/#69/#66/#67/#71 se revisaron contra el código actual. Ver
> `adversarial-review.md` (segunda pasada).

## 1. Secuencia y estado

Orden vigente (un issue por PR, rama nueva desde `main` actualizado):

1. ✅ **#23** — Bandeja + shell (implementado en #75; plan histórico).
2. ✅ **#24** — Asistente con pestañas Resumen / Conocimiento / Configuración
   (implementado en #77; plan histórico).
3. ⏭️ **#25** — Editor estructurado de configuración + helpers de config
   (siguiente).
4. **#69** — Salud de conexión (endpoint + indicador en shell/Resumen).
5. **#66** — Preview del asistente (endpoint + pestaña Probar).
6. **#67** — Onboarding guiado (reutiliza #24/#25/#66/#69).
7. **#71** — Pase final de calidad UI transversal (estados/accesibilidad/
   responsive) sobre todas las pantallas nuevas.
8. **#53** — Certificación Production Ready V1 (después de #71 y #9).

> Ajuste respecto al documento unificado: #71 debe ejecutarse después de
> #66/#67/#69 para auditar también las pantallas de la Ola 2. Si se ejecuta
> antes, habría que repetir el pase al terminar la Ola 2.

## 2. Rutas y URLs

| Ruta | Comportamiento |
|---|---|
| `/` | Bandeja. Query: `?owner=automated\|handoff_requested\|human_owned`, `?c=<conversationId>`, `?tab=clientes` |
| `/asistente` | Asistente. Query: `?tab=resumen\|conocimiento\|configuracion\|probar` |
| `/asistente/onboarding` | Wizard de puesta en marcha (#67); subruta de Asistente, no destino primario |
| `/settings/legal` | Se mantiene sin cambios de ruta (solo `admin`/`legal`) |
| `/conversations` | Redirección server-side a `/` (#23) |
| `/conversations/[id]` | Redirección server-side a `/?c=<id>` (#23; `id` URL-encoded) |
| `/leads` | Redirección server-side a `/?tab=clientes` (#23) |
| `/knowledge` | Redirección server-side a `/asistente?tab=conocimiento` (#24) |
| `/settings` | Redirección server-side a `/asistente?tab=configuracion` (#24) |

Reglas:

- Las redirecciones legacy viven en páginas server component dentro de `(app)`
  o en `next.config.ts`; el middleware de auth debe seguir protegiéndolas.
- Mantener `/login`, `/cambiar-password` y páginas públicas `(public)/*` fuera
  del shell post-auth.
- No romper enlaces existentes: `history.replaceState`/`router.replace` para
  filtros; selección de conversación puede usar `router.push` para permitir
  atrás/adelante.
- `useSearchParams` debe ir dentro de `<Suspense>` (requisito de build de
  Next.js) o la página server component debe pasar `searchParams` iniciales.

## 3. Shell, auth y datos compartidos

### `/api/me`

Ya devuelve `user: { id, email, fullName, role, platformRole, tenantId,
tenantName }`. El shell lo consume una vez en `AppShellProvider` (client
component en el layout `(app)`):

- Wordmark = `user.tenantName`; fallback `"Wasistant"` si falla o mientras carga.
- Menú de cuenta: nombre/email, cambiar contraseña (`/cambiar-password`),
  páginas legales públicas, **Contenido legal** (`/settings/legal`) solo si
  `platformRole` es `admin` o `legal`, y salir.
- `document.title`/metadata raíz: dejar de usar “Casa Pelícano” hardcodeado;
  usar “Wasistant” genérico en `app/layout.tsx`. El nombre del tenant se muestra
  en el shell, no en metadata estática.

### Contextos

- **Ya implementado (#23/#24):** `AppShellProvider`/`useAppShell` en
  `apps/dashboard/components/app-shell-provider.tsx` expone `{ user, loading,
  error, refresh }`, carga `/api/me` con `AbortController` y no bloquea el
  shell si falla.
- #69 extiende el provider (o añade un contexto hijo en el mismo layout) con
  salud (`/api/dashboard/health`) y expone `useShellHealth()` para el indicador
  de cabecera y la tarjeta de Resumen; el fetch de salud no debe bloquear ni
  duplicar el de `/api/me`, y debe cancelarse al desmontar.
- Los errores de `/me` no bloquean la operación: el shell usa fallback y el
  menú muestra solo acciones disponibles.

### Cliente API

`apps/dashboard/lib/api.ts` (estado actual):

- Maneja 401 → `/login` y 403 `password_change_required` →
  `/cambiar-password`.
- `RequestOptions` ya acepta `signal?: AbortSignal`; usarlo en polling/fetches
  nuevos al desmontar o cambiar selección.
- `ApiError`, `issuesFromBody(error)` y `messageFromBody(error, fallback)` ya
  existen; reutilizarlos en lugar de parsear bodies a mano.

### Polling

- Mantener el patrón de `conversations/[id]` actual: pausar cuando la pestaña
  está oculta (`visibilitychange`) y limpiar al desmontar.
- Evitar solapamiento: si una carga sigue en curso, no lanzar otra; usar flag o
  secuencia/AbortController.
- Intervalos: detalle de conversación 5 s; lista de Bandeja 10–15 s; salud
  60 s. No introducir SSE (parking #52).

### Guardia de cambios sin guardar (confirmación al descartar)

Decisión del maintainer: además de avisar, las pantallas con cambios locales
pendientes deben pedir confirmación antes de descartarlos.

**Estado actual (#24/#77):** `UnsavedChangesProvider`, `useUnsavedChanges`,
`useUnsavedChangesGuard(dirty, onDiscard)` y `GuardedLink` ya existen en
`apps/dashboard/components/unsaved-changes-provider.tsx` y
`guarded-link.tsx`:
- registran `dirty` + `onDiscard` por formulario, manejan `beforeunload` y
  `GuardedLink` intercepta navegación interna (links/tabs/logout) con
  `onNavigate` de Next;
- el `<dialog>` nativo ofrece solo **Seguir editando** / **Descartar y salir**
  (Escape = seguir editando);
- `KnowledgeTab` ya lo usa con borrador recuperable en `sessionStorage`
  (`lib/knowledge-draft.ts`, clave por `tenantId:userId`).

**Extensión requerida para #25 y #67 (no está implementada todavía):**
- Extender el provider de forma **compatible** (sin romper `KnowledgeTab` ni
  sus tests) para que un guard pueda declarar un `saveDraft` opcional que
  persista y devuelva éxito/fallo;
- el diálogo debe ofrecer, cuando corresponda: **Seguir editando** /
  **Descartar y salir** / **Guardar borrador y salir**; y si el destino es
  **Probar** desde el editor de configuración (#25), **Guardar borrador y
  probar** / **Descartar y probar** / **Seguir editando**;
- si `saveDraft` falla (validación/red), permanecer en el editor, mostrar
  errores accesibles y no navegar; si tiene éxito, actualizar snapshot/dirty y
  navegar;
- el diálogo debe mantener foco atrapado/retornado, título/descripción
  accesibles, Escape = seguir editando y evitar scroll de fondo;
- navegación **atrás/adelante** del navegador no se intercepta de forma fiable
  con App Router sin router propio; cubrir `beforeunload`, clicks internos
  interceptables y dejar el caso completo como follow-up **#79**. No introducir
  dependencias nuevas sin aprobación.
- Aplicar el guard en:
  - #25 editor de configuración (config local != snapshot guardado/publicado);
  - #67 wizard de onboarding (cambios de config no guardados, guardar al
    avanzar/atrás según el plan y **Guardar borrador y salir**);
  - #24 formulario de Conocimiento (ya implementado; mantener compatibilidad);
  - otros formularios nuevos que manejen estado local con cambios
    potencialmente perdidos (#71 audita que no falte ninguno).
- No pedir confirmación si no hay cambios reales (comparar snapshot canónico,
  no solo `onChange`) ni en la conversación efímera de Preview (#66), que no
  persiste ni tiene cambios guardables. Si se navega de Configuración a Probar
  con cambios, el guard de #25 ofrece guardar borrador antes de navegar.

## 4. Base visual Warm Precision

Implementación en CSS existente (`apps/dashboard/app/globals.css`), sin añadir
librería de UI ni rediseñar el sistema desde cero.

Tokens base (estado actual en `globals.css` al 2026-12-24):

- Crimson `#C8103E` (`--accent`, 5.45:1 sobre canvas / 5.83:1 sobre blanco),
  hover `#A30D32`, tint accesible `#FCECF0`.
- Canvas `#F8F7F5` (`--bg`), Surface `#FFFFFF`, Ink `#22252B` (14.34:1).
- Muted: `--text-muted` ya usa `#6B6F78` (4.70:1 sobre canvas / 5.04:1 sobre
  blanco), aplicado en #23/#24.
- **Pendiente #71:** `--text-faint: #7B7F88` mide 3.75:1 sobre canvas y 4.01:1
  sobre blanco (por debajo de AA 4.5:1); se usa en placeholders y texto de
  botones deshabilitados. Ajustar placeholders/texto informativo a un token
  >=4.5:1 (p. ej. `#6B6F78`) y documentar el criterio de estados
  deshabilitados; `--danger` (6.14:1), `--attention` (4.69:1) y `--ok`
  (4.68:1) cumplen sobre canvas; el acento Crimson no debe usarse como color de
  error.
- Borders suaves (`#E8E4DF`, strong `#D6D0C9`), radios 12/8 px.

Clases/patrones iniciales en #23 y consolidados en #71:

- Botones: `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-quiet`/`.btn-link`.
- Superficies: `.card`, `.panel`, divisores, estados vacíos.
- Navegación: `.app-header`, `.app-nav`, `.account-menu`, tab bar móvil.
- Formularios: inputs/selects/textareas con foco visible y labels persistentes.
- Feedback: `.error-box` existente se conserva por compatibilidad con tests;
  #71 añade componentes/patrones comunes (`Alert`, `EmptyState`,
  `LoadingState`, `InlineNotice`) y roles ARIA.
- Las clases existentes usadas por E2E (`message-*`, `bubble`, `caption`,
  `legal-doc`, etc.) no se renombran sin actualizar el test.

## 5. Contratos de datos existentes que se reutilizan

- `GET /api/conversations?owner=&status=`: hasta 100 conversaciones, orden
  `lastMessageAt desc`, incluye `lastMessage` y contacto.
- `GET /api/conversations/:id`: conversación + últimos 200 mensajes ordenados
  ascendentemente.
- `POST /api/conversations/:id/takeover|release`: transiciones con
  `InvalidTransitionError` → 409.
- `POST /api/conversations/:id/messages`: requiere `owner=human_owned`; 409
  `outside_service_window` con `message` bilingüe; 409
  `not_owned_by_person`.
- `GET /api/leads`: hasta 200 leads, join con contacto (`contactName`, `phone`,
  `status`, `payload`, `createdAt`).
- `PATCH /api/leads/:id`: `{ status }` con enum `new|contacted|converted|lost`.
- `GET /api/knowledge`: por defecto `status=active` = todo lo no archivado
  (draft + published), límite 500.
- `GET /api/knowledge-gaps?days=1..365` (default 30): agregado de eventos
  `knowledge.gap`, devuelve `normalizedQuestion`, `sampleQuestion`, `locale`,
  `count`, `lastSeen` (máx 100).
- `GET /api/settings`: `{ published, publishedVersion, draft, draftVersion }`.
- `PUT /api/settings/draft`: valida con `validateDraftConfig` (422 con
  `issues: [{path,message}]`).
- `POST /api/settings/publish`: valida con `validatePublishConfig` (reglas de
  handoff, `ownerAlerts`); transacción con lock por tenant; invalida caché.
- `GET /api/platform/legal` / `PUT`: solo `platformRole` `admin`/`legal`.
- `GET /ready` (API Fastify): liveness con DB; `GET /api/health` (dashboard):
  liveness del contenedor Next; no confundir con salud funcional (#69).

## 6. Límites conocidos / decisiones explícitas

- **#23 no cambia API ni esquema.** El contexto de lead se obtiene de
  `GET /api/leads` y se cruza por `phone` exacto contra `conversation.phone`
  (ambos vienen de `contacts.phone`). Si hay >200 leads o el contacto no tiene
  lead, se muestra estado vacío honesto; búsqueda/relación directa queda para
  #68/#70.
- **Sin unread, idioma, waiting/resolved, notas ni sugerencias** en #23; todo
  eso queda en #68. No simular esos datos.
- **Sin datos históricos/tendencias** en #24; usar solo `Summary` real.
- **Config borrador vs publicada:** el pipeline usa solo `published`; el
  editor y el preview deben distinguir explícitamente ambas.
- **Formato de fecha:** `lib/format.ts` usa actualmente zona
  `America/Hermosillo` fija. Decisión del maintainer: cambiarlo queda como
  follow-up **#72** (no bloquea #25); el editor #25 muestra ayuda/limitación
  hasta que #72 se implemente.
- **Permisos:** el dashboard no tiene roles de tenant más allá de `owner/staff`;
  cualquier usuario autenticado del tenant puede operar Bandeja/Asistente
  según las rutas existentes. El acceso legal es la única restricción por
  `platformRole`.

## 7. Estrategia de pruebas y gates

- Cada PR corre `pnpm verify` (o `SKIP_DB_TESTS=1 pnpm verify` si no hay
  Postgres, declarándolo) + CI. No afirmar checks no ejecutados.
- E2E Playwright sin DB con `page.route("**/api/backend/**", ...)`; los specs
  actuales (`e2e/inbox.spec.ts`, `e2e/assistant.spec.ts`,
  `e2e/conversation-thread.spec.ts`, `e2e/legal-pages.spec.ts` y
  `e2e-screenshots/full-pages.spec.ts`) ya usan las rutas nuevas. Mantener
  `e2e/legal-pages.spec.ts` sin regresiones y actualizar los mocks al añadir
  endpoints (#69 health, #66 preview, #67 onboarding) o al reemplazar el test
  legacy de edición JSON de `assistant.spec.ts` en #25.
- `assistant.spec.ts` ya cubre tabs, knowledge CRUD/publicar/prefill de gaps,
  guard de cambios sin guardar, draft en `sessionStorage`, edición JSON actual
  y overflow móvil; #25 debe actualizar el caso de configuración al formulario
  estructurado conservando cobertura del JSON avanzado.
- Nuevas pruebas de API: unitarias con gateway fake y, si toca DB, integración
  con `DATABASE_URL_TEST` real; usar `createTenantFixture` y limpiar tenant.
- Convenciones existentes: `tenant-scope.convention.test.ts` exige `tenantId`
  en queries de rutas; `layering.convention.test.ts` impide imports de apps en
  packages. Cualquier ruta nueva debe cumplir.
- Para gates nuevos o cambios de contrato, demostrar que el test falla antes
  del fix (evidencia de fallo) y luego pasa.
