# UI Polish — Base técnica y acuerdos compartidos

> Planificación previa a implementación. Todos los issues de UI Polish deben
> respetar estos acuerdos para evitar contratos divergentes entre PRs.
> Reconciliación de producto: `docs/design/wasistant-ui-direction-unified.md`.

## 1. Secuencia recomendada

Orden propuesto (un issue por PR, rama nueva desde `main` actualizado):

1. **#23** — Bandeja + shell (base visual Warm Precision y shell).
2. **#24** — Asistente con pestañas Resumen / Conocimiento / Configuración.
3. **#25** — Editor estructurado de configuración + helpers de config.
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

- `AppShellUserContext`: usuario de `/api/me`, estado loading/error, `refresh`.
  #23 lo crea.
- #69 extiende el provider con salud (`/api/dashboard/health`) y expone
  `useShellHealth()` para el indicador de cabecera y la pestaña Resumen.
- Los errores de `/me` no bloquean la operación: el shell usa fallback y el
  menú muestra solo acciones disponibles.

### Cliente API

`apps/dashboard/lib/api.ts`:

- Mantener manejo de 401 → `/login` y 403 `password_change_required` →
  `/cambiar-password`.
- Añadir opcionalmente `signal?: AbortSignal` a `RequestOptions` para cancelar
  polling al desmontar/cambiar selección (sin cambiar la firma existente).
- Añadir helpers pequeños para `errorStatus(error)` / `errorCode(error)` si se
  necesitan en UI; no duplicar parsing de body.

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

- Hook/contexto compartido `useUnsavedChangesGuard` / `UnsavedChangesProvider`
  (client, sin dependencias nuevas):
  - registra `dirty: boolean` y un callback opcional `saveDraft` si el formulario
    puede guardar;
  - `beforeunload` nativo del navegador cuando `dirty` (aviso del navegador al
    recargar/cerrar pestaña; el texto lo controla el navegador);
  - intercepta navegación interna (links del shell/tabs, logout, `router.push`
    propio) y muestra un diálogo accesible de confirmación: **Seguir editando**
    / **Descartar y salir** (y **Guardar borrador y continuar** si hay
    `saveDraft` válido y el usuario lo elige);
  - si el destino es **Probar** desde el editor de configuración, ofrecer
    “Guardar borrador y probar” / “Descartar y probar” / “Seguir editando”.
  - navegación del navegador (atrás/adelante) no se puede interceptar de forma
    fiable en App Router sin router propio; cubrir `beforeunload`, clicks
    internos interceptables y documentar la limitación. Si se puede usar
    `history`/`popstate` sin romper el router, añadir guard y probarlo; no
    introducir dependencias nuevas sin aprobación.
- Aplicar el guard en:
  - #25 editor de configuración (config local != snapshot guardado/publicado);
  - #67 wizard de onboarding (cambios de config no guardados, además de guardar
    al avanzar según el plan);
  - #24 formulario de Conocimiento cuando hay una pregunta/edición pendiente;
  - otros formularios nuevos que manejen estado local con cambios
    potencialmente perdidos (#71 audita que no falte ninguno).
- El diálogo debe ser accesible (título/descripción, foco atrapado/retornado,
  Escape = seguir editando) y coherente con Warm Precision; usar `<dialog>`
  nativo o `window.confirm` como fallback mínimo, pero preferir diálogo propio
  para poder ofrecer las tres acciones.
- No pedir confirmación si no hay cambios reales (comparar snapshot canónico,
  no solo `onChange`) ni en la conversación efímera de Preview (#66), que no
  persiste ni tiene cambios guardables.

## 4. Base visual Warm Precision

Implementación en CSS existente (`apps/dashboard/app/globals.css`), sin añadir
librería de UI ni rediseñar el sistema desde cero.

Tokens base:

- Crimson `#C8103E` (`--accent`), hover `#A30D32`, tint accesible `#FCECF0`.
- Canvas `#F8F7F5` (`--bg`), Surface `#FFFFFF`, Ink `#22252B`.
- Muted: `#737780` de la paleta da 4.19:1 sobre `#F8F7F5` y 4.49:1 sobre
  blanco (no cumple AA 4.5:1). Usar `#6B6F78` (4.70:1 sobre canvas y >4.5:1
  sobre blanco) como `--text-muted`; documentar el ajuste en #71.
- Borders suaves (`#E8E4DF`, strong `#D6D0C9`), radios 12/8 px.
- `--danger`, `--attention` y `--ok` con contraste verificado; el acento Crimson
  no debe usarse como color de error. `--text-faint`/placeholders se revisan
  también (objetivo >=4.5:1 en texto informativo; estados deshabilitados con
  criterio documentado).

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
- E2E Playwright sin DB con `page.route("**/api/backend/**", ...)`; actualizar
  `e2e/conversation-thread.spec.ts` y `e2e-screenshots/full-pages.spec.ts` a las
  rutas nuevas. Mantener `e2e/legal-pages.spec.ts` sin regresiones.
- Nuevas pruebas de API: unitarias con gateway fake y, si toca DB, integración
  con `DATABASE_URL_TEST` real; usar `createTenantFixture` y limpiar tenant.
- Convenciones existentes: `tenant-scope.convention.test.ts` exige `tenantId`
  en queries de rutas; `layering.convention.test.ts` impide imports de apps en
  packages. Cualquier ruta nueva debe cumplir.
- Para gates nuevos o cambios de contrato, demostrar que el test falla antes
  del fix (evidencia de fallo) y luego pasa.
