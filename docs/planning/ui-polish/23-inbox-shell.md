# #23 — Bandeja unificada 3-panel + shell post-auth

## Objetivo y alcance

Reemplazar las cinco secciones de primer nivel por un shell de **dos destinos**
(Bandeja `/` y Asistente `/asistente` en el futuro #24) y convertir `/` en la
Bandeja operativa: lista de conversaciones + hilo/responder + contexto de
contacto/cliente/lead, con vista **Clientes** dentro de Bandeja y redirecciones
legacy. Sin cambios de API ni de esquema.

## Dependencias y no-alcance

- Depende de la dirección aprobada (`docs/design/wasistant-ui-direction-unified.md`).
- No implementa pestañas de Asistente (#24), editor estructurado (#25),
  preview (#66), salud (#69) ni onboarding (#67).
- No añade `unread`, `locale`, `waiting/resolved`, notas internas ni
  sugerencias (#68). No añade endpoints nuevos ni cambios de esquema.
- No añade búsqueda server-side; `/conversations` no soporta `q`.
- **Corrección necesaria de defecto preexistente (mismo contrato) —
  confirmada por maintainer para incluir en #23:**
  `GET /api/conversations/:id` ordena `asc(createdAt)` y aplica `limit(200)`,
  por lo que en hilos de >200 mensajes devuelve los 200 **más antiguos** y
  oculta los recientes. #23 corrige la consulta para devolver los últimos 200
  y luego ordenarlos cronológicamente ascendente (misma forma de respuesta, sin
  cambio de API/esquema); incluye test de regresión. Sin este fix, la Bandeja
  no puede mostrar el hilo reciente en conversaciones largas.

## Decisiones de UX / rutas

### Shell

- Header de app (`AppShellProvider` + `AppHeader`):
  - wordmark = `user.tenantName` de `GET /api/me`, fallback `"Wasistant"`;
  - navegación desktop con dos destinos: **Bandeja** (`/`, activo en `/`) y
    **Asistente** (`/asistente`, activo en `/asistente` y subrutas como
    `/asistente/onboarding`);
  - botón/menú **Cuenta** con nombre/email, cambiar contraseña
    (`/cambiar-password?email=<encoded>` para prellenar el correo, que la página
    ya acepta), páginas legales (privacidad, términos, derechos), **Contenido
    legal** solo si `platformRole` ∈ {`admin`,`legal`}, y Salir.
  - En móvil (`<=640px`): header compacto con wordmark + Cuenta y barra de
    navegación inferior fija con Bandeja/Asistente; `padding-bottom` en main
    para no tapar contenido. Nada de scroll horizontal oculto en nav.
- `GET /api/me` falla: shell se muestra con wordmark `"Wasistant"`, nav
  disponible; el menú de Cuenta no muestra Contenido legal; logout sigue
  funcionando. No bloquear la Bandeja por `/me`.
- Logout mantiene `hardNavigate("/login")` actual.

### Bandeja (`/`)

Query params canónicos:

- `owner=automated|handoff_requested|human_owned` — filtro de lista.
- `c=<conversationId>` — conversación seleccionada (abre hilo en desktop; en
  móvil muestra hilo a pantalla completa).
- `tab=clientes` — vista Clientes dentro de Bandeja (en lugar de hilo/lista de
  conversaciones; o panel central de clientes según breakpoint).

Desktop `>=1024px`:

```
[lista conversaciones/clientes 300–340px] [hilo + composer flexible] [contexto 280–320px]
```

- La lista izquierda tiene selector **Conversaciones | Clientes**.
- En modo Conversaciones: filtros **Todas | Asistente | Requieren atención |
  Conmigo** mapeados 1:1 a `owner` (`""`, `automated`, `handoff_requested`,
  `human_owned`). Filtro activo se refleja en URL (`?owner=...`) para recarga y
  enlaces desde Resumen (#24).
- Item de lista: nombre (o “Sin nombre”), teléfono, preview del último mensaje
  (truncado CSS), fecha/hora `formatDateTime`/`formatTime`, dot/etiqueta de
  owner con `OWNER_LABELS`/`OWNER_DOT_CLASS`.
- Selección: click actualiza `?c=<id>`; si el filtro actual oculta la
  conversación seleccionada al recargar, se mantiene el hilo si `c` existe
  (fetch detail directo) o se muestra estado vacío si no. No borrar `c` hasta
  seleccionar otra/volver a lista móvil.
- Centro sin selección: estado vacío “Selecciona una conversación…” en
  desktop; en móvil, lista a pantalla completa.
- Centro con selección:
  - cabecera con nombre, teléfono, owner actual, botón contextual
    **Tomar conversación** / **Devolver al asistente** (usa takeover/release);
  - hilo con burbujas `customer/assistant/staff` y clases existentes
    (`message-*`, `bubble`, `caption`) para no romper E2E; estado `failed`
    visible “No se entregó”;
  - composer solo si `owner=human_owned`; si no, texto guía “Toma la
    conversación para responder…” (como pantalla actual); `POST .../messages`;
    mostrar error 409 `outside_service_window` usando el `message` bilingüe que
    ya devuelve API; limpiar draft solo tras éxito; recargar detalle/lista tras
    takeover/release/envío.
  - Polling detalle 5 s visible-only, sin solapamiento; tras acciones recargar
    inmediatamente.
- Panel derecho **Contexto**:
  - tarjeta Contacto: nombre, teléfono, owner, fechas creada/último mensaje;
  - tarjeta Lead: buscar en leads cargados (`GET /api/leads`) por
    `lead.phone === conversation.phone`; mostrar estado editable
    (`PATCH /leads/:id`), intención (`INTENT_LABELS`), campos conocidos
    (`name`, `service`, `date`, `partySize`, `missingFields`) y fecha. Mostrar
    el lead más reciente del contacto y, si hay varios, indicar/mostrar hasta
    N (p. ej. 3) sin ocultar información relevante. Si no hay lead en los
    cargados: “No hay un cliente reciente para este contacto” (no afirmar que
    nunca existió, porque `/leads` limita a 200) con acceso a Clientes. Si
    falla `/leads`, el hilo sigue usable y el panel muestra error con
    reintento.
  - No mostrar idioma/unread/notas/sugerencias.
- Si `GET /api/conversations` devuelve exactamente 100 elementos, mostrar una
  nota discreta “Mostrando hasta 100 conversaciones recientes” para no sugerir
  que es el total completo.

### Clientes dentro de Bandeja (`?tab=clientes`)

- Vista adaptada de `/leads`: lista/cards responsivas con fecha, intención,
  contacto, detalle de payload formateado amigable (intención con etiqueta;
  campos conocidos con labels; claves desconocidas solo como fallback),
  selector de estado `select-status` con `aria-label` y actualización
  optimista segura (actualizar estado solo tras PATCH OK; recargar en error o
  revertir).
- Al hacer click/seleccionar un cliente:
  - si hay una conversación cargada con el mismo `phone` exacto, navegar a
    `/?c=<conversationId>` (abre su hilo y quita `tab=clientes`);
  - si no existe conversación, mostrar detalle del lead/contacto en el panel
    central con botón volver a Clientes; no inventar hilo ni composer.
- El estado de lead sigue editable también desde el panel de contexto al abrir
  una conversación.

### Responsive

- `640–1023px`: lista + hilo; Contexto se abre como `<dialog>`/sheet desde
  botón **Contexto** en cabecera del hilo; Clientes usa lista/stack.
- `<=640px`: sin conversación seleccionada → lista (o Clientes) full width; al
  seleccionar → hilo full width con botón **Volver** que limpia `?c`; botón
  **Contexto** abre sheet `<dialog>` con cierre por Escape/botón y retorno de
  foco al trigger. Composer fijo/usable sin tapar por nav inferior.
- Evitar scroll horizontal en listas/tablas; usar cards/apilado en móvil.

### Legacy redirects

- `/conversations` → `/`.
- `/conversations/[id]` → `/?c=<id>` (codificar `id` con
  `encodeURIComponent`).
- `/leads` → `/?tab=clientes`.
- Implementar páginas server component mínimas con `redirect()` o
  `next.config.ts`; mantener middleware de auth. No redirigir todavía
  `/knowledge` ni `/settings` (pertenecen a #24; mientras tanto siguen
  accesibles bajo el shell nuevo, aunque no aparezcan en nav).
- Actualizar `scripts/check-dashboard-routes.sh` si se añaden rutas públicas/
  protegidas nuevas? `/` ya está; añadir comprobación de `/asistente` cuando
  exista #24. Para #23, las redirecciones legacy siguen protegidas sin cookie
  (307 a `/login`) por middleware.

### Base visual

Actualizar tokens en `globals.css` a Warm Precision (sección 4 de
`00-foundation.md`), estilos de header/menu/nav móvil, layout 3-panel, cards,
estado vacío/error/loading; conservar clases usadas por tests actuales.

## Archivos y componentes propuestos

Nuevos:

- `apps/dashboard/components/app-shell-provider.tsx` — fetch `/me`, contexto,
  logout.
- `apps/dashboard/components/app-header.tsx` — wordmark, nav, menú cuenta,
  bottom nav móvil.
- `apps/dashboard/app/(app)/page.tsx` — Bandeja client (reemplaza Panel actual;
  el Panel pasa a Resumen en #24).
- `apps/dashboard/components/inbox/*` — `conversation-list.tsx`,
  `conversation-thread.tsx`, `context-panel.tsx`, `clients-view.tsx`,
  `context-sheet.tsx` si se separa.
- `apps/dashboard/lib/inbox.ts` — normalización de query/selectores, matching
  lead-por-phone, helpers de payload (puro, testeable vía E2E).
- Páginas de redirección `conversations/page.tsx`,
  `conversations/[id]/page.tsx`, `leads/page.tsx` (server `redirect`).

Modificados:

- `apps/dashboard/app/(app)/layout.tsx` — shell + provider.
- `apps/dashboard/app/layout.tsx` — metadata genérica Wasistant; quitar Casa
  Pelícano.
- `apps/dashboard/app/globals.css` — tokens Warm Precision + layout Bandeja/
  shell.
- `apps/dashboard/lib/api.ts` — `signal` opcional/helpers si se usan.
- `apps/dashboard/lib/types.ts` — tipo `MeUser`/respuesta; mantener tipos
  existentes.
- `apps/api/src/routes/api.ts` — corregir orden/límite de mensajes en
  `GET /conversations/:id` (últimos 200, orden ascendente) + test de regresión
  (si >200 mensajes, se devuelven los recientes; no los más antiguos).
- `apps/dashboard/e2e/conversation-thread.spec.ts` — migrar a `/?c=...` o
  mantener redirect legacy y mocks del shell.
- `apps/dashboard/e2e-screenshots/full-pages.spec.ts` — actualizar rutas y
  fixtures (panel → inbox/asistente futuro).
- Nuevos E2E `apps/dashboard/e2e/inbox.spec.ts`.

## Implementación por pasos

1. Tokens CSS + shell/provider/header/menu/nav móvil; metadata genérica.
2. Redirecciones legacy y página `/` base con carga de `/me`,
   `/conversations`, `/leads` y detalle/polling.
3. Lista con filtros owner + selección URL; composer/takeover/release; estados
   de error/retry.
4. Panel contexto con lead editable + vista Clientes + navegación a hilo.
5. Responsive: sheet `<dialog>`, back móvil, bottom nav; pulir estados vacíos.
6. Actualizar E2E/screenshots y correr gate.

## Pruebas y evidencia

E2E Playwright (mocks `**/api/backend/**`, sin DB):

- Carga Bandeja con `/me` (tenant real) y conversaciones mock; wordmark muestra
  el tenant y nunca “Casa Pelícano”; solo nav Bandeja/Asistente; menú cuenta
  muestra legales y logout; Contenido legal visible solo con platformRole.
- Filtrar por owner actualiza URL y petición `conversations?owner=...`.
- Abrir conversación muestra hilo y contexto con lead cruzado por teléfono;
  cambiar estado de lead hace `PATCH leads/:id`; takeover muestra composer y
  enviar hace `POST messages` con texto; error 409 outside_service_window
  muestra mensaje bilingüe.
- Vista Clientes (`?tab=clientes`): lista, cambio de estado, click en cliente
  con conversación abre `?c=`; cliente sin conversación muestra detalle sin
  composer.
- Responsive 375px: lista→hilo→volver; contexto abre/cierra sheet; sin
  overflow horizontal (`scrollWidth <= innerWidth`).
- Legacy `/conversations`, `/conversations/conv-e2e`, `/leads` redirigen a la
  URL nueva y conservan sesión.
- `/me` falla → Bandeja sigue usable con fallback; `/leads` falla → hilo usable
  y contexto muestra error reintentable.
- `conversation-thread.spec.ts` actualizado sigue validando distinción visual
  assistant vs staff.
- Regresión API: conversación con >200 mensajes devuelve los 200 más recientes
  en orden ascendente (antes del fix el test debe fallar).

Gate: `pnpm verify` (build + check-dashboard-routes + E2E); probar que el test
de redirect/wordmark falla antes del cambio correspondiente.

## Riesgos y mitigaciones

- **Dependencia de `/leads` limitado a 200:** documentar en UI el estado vacío
  honesto (“cliente reciente”); no hacer paginación ni cambiar API en #23.
- **Hilo >200 mensajes:** el fix de query de `/conversations/:id` se cubre con
  test de integración/API y está confirmado dentro de #23 (sin cambio de forma
  de respuesta ni esquema). Actualizar el issue body de #23 para declarar el
  archivo/scope de API en el PR.
- **Polling + acciones:** evitar respuestas viejas pisando estado nuevo usando
  secuencia/AbortController o recarga explícita tras acción.
- **Redirects y middleware:** server redirects deben ocurrir después del
  middleware; comprobar sin cookie sigue 307 a `/login`.
- **Tests existentes:** `conversation-thread` y screenshots dependen de rutas
  viejas; actualizarlos en el mismo PR para no romper `verify`.
- **Menú cuenta en móvil:** usar botón con `aria-expanded`/`aria-controls`,
  cierre Escape/click fuera, foco visible; #71 hará auditoría final.
