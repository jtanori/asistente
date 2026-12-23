# #69 — Indicador de salud de conexión del asistente

## Objetivo y alcance

Hacer visible y accionable si el asistente está trabajando: endpoint autenticado
tenant-scoped que resume salud de DB/API, canal de WhatsApp, modo LLM efectivo,
último éxito/fallo relevante y handoffs pendientes; indicador en el shell y
tarjeta de detalle en Resumen. Sin exponer secretos/PII y sin cambios de
esquema.

## Dependencias y no-alcance

- Depende de #23 (shell/provider) y #24 (Resumen).
- #67 consume este endpoint para el paso “Conectar WhatsApp”.
- No hace llamadas externas a Meta/LLM en el health check (evita latencia,
  costos y dependencia de red); verifica estado configurado/activo y datos
  persistidos. No sustituye `/ready` (liveness de Railway) ni `/api/health`
  del dashboard.
- No monitorea uptime externo, métricas avanzadas ni notificaciones push.
- No expone tokens, `phoneNumberId`, teléfonos, nombres de clientes,
  `accessTokenRef`, endpoints internos ni claves.

## Contrato API

`GET /api/dashboard/health` (auth Bearer vía preHandler; tenantId de
`request.auth`).

Respuesta 200:

```json
{
  "checkedAt": "2026-12-23T12:00:00.000Z",
  "status": "operational | attention | disconnected",
  "reasons": ["pending_handoffs", "recent_failure", "llm_offline"],
  "database": { "ok": true },
  "whatsapp": { "configured": true, "active": true },
  "llm": { "mode": "live | offline" },
  "pending": { "handoffs": 0, "humanOwned": 0 },
  "lastSuccessAt": "2026-12-23T11:58:00.000Z | null",
  "lastFailureAt": "2026-12-22T10:00:00.000Z | null",
  "lastAlert": {
    "reason": "send_failed",
    "errorCode": "400:131030",
    "action": "Revisa la lista de destinatarios permitidos en Meta.",
    "occurredAt": "..."
  }
}
```

Notas de contrato:

- `whatsapp`: consulta `tenantChannels` del tenant (`isActive=true`, orden
  `createdAt desc`). `configured` = existe fila de canal (activo o no) para el
  tenant; `active` = existe activo. No devolver `phoneNumberId` ni
  `displayName` si no se necesita (empezar sin ellos; si UI lo requiere,
  `displayName` no es secreto pero se puede omitir).
- `llm.mode`: `resolveLlmMode(deps.env.LLM_MODE, deps.env.LLM_API_KEY)` (o
  helper exportado de `ai-service.ts`), nunca modelo/endpoint/key. Si resolver
  lanza (config inválida al arranque no debería), devolver `offline`/degradado
  sin romper el endpoint.
- `lastSuccessAt`: `max(messages.created_at)` de mensajes outbound del tenant
  con `status in ('sent','delivered','read')` (envío exitoso); si se quiere
  incluir inbound reciente, usar campo separado; para el indicador “asistente
  trabajando” el último envío exitoso es la señal más clara. `null` si no hay.
- `lastFailureAt`: `max(messages.created_at)` outbound con `status='failed'`
  del tenant (último fallo histórico registrado). La UI debe mostrar la fecha;
  no usar este valor solo para decidir estado si es antiguo.
- `lastAlert`: último evento `type='alert.raised'` del tenant (orden
  `occurred_at desc limit 1`), extrayendo **solo** campos seguros del payload:
  `reason`, `errorCode`, `action`, `occurredAt` (sanitizar strings, longitudes
  máximas; nunca devolver customerName, conversationId, phone ni payload
  completo). Si no hay, `null`.
- `pending.handoffs`: conversaciones open del tenant con
  `owner='handoff_requested'` (esperan que una persona las tome).
  `pending.humanOwned`: open con `owner='human_owned'` (alguien ya las atiende;
  informativo). No usar `human_owned` como razón de “requiere atención”: evita
  que una conversación atendida mantenga la alerta encendida para siempre. El
  summary existente sigue mostrando `activeHandoffs` combinado; no cambiar su
  contrato aquí.
- **Ventana de fallo reciente:** constante `HEALTH_RECENT_FAILURE_HOURS = 24`.
  `recentFailure`: existe `messages` outbound failed con `created_at >= now() -
  interval '24 hours'` **o** evento `alert.raised` con `occurred_at` en las
  últimas 24 h. Esto evita que fallos históricos (p. ej. allowlist `#131030`
  ya resuelto) mantengan el estado en “requiere atención” para siempre. El
  `lastAlert` histórico puede seguir mostrándose como informativo aunque no sea
  reciente, pero `status`/`reasons` usan la ventana.

### Cálculo de estado (función pura testeable)

`computeHealthStatus(input)` en `apps/api/src/services/dashboard-health-service.ts`:

- `disconnected`: `database.ok === false` o `!whatsapp.active` (canal no
  configurado/inactivo). `reasons` incluye `channel_missing` /
  `channel_inactive` / `database_unavailable` según corresponda.
- `attention`: hay al menos una razón de atención:
  - `recent_failure` (fallo/alerta en ventana de 24 h);
  - `llm_offline` (`llm.mode === "offline"`; respuestas limitadas);
  - `pending_handoffs` (`pending.handoffs > 0`; requiere acción humana).
- `operational`: resto (canal activo, DB ok, LLM live, sin handoffs pendientes
  ni fallos recientes). Si no hay actividad, sigue operational con
  `lastSuccessAt: null`; la UI dice “Sin mensajes recientes” en lugar de
  “fallando”.
- Orden de precedencia: `disconnected` > `attention` > `operational`.
- Si DB falla al servir la ruta: `try/catch`, log sanitizado y respuesta 503
  `{ error: "health_unavailable", checkedAt }` (no filtrar error interno); la
  UI muestra estado `unknown`/sin conexión con reintento. Si el dashboard no
  puede llamar al API (red/502), igual `unknown`, no afirmar que el asistente
  está caído.

### Implementación backend

- Añadir ruta en `apps/api/src/routes/api.ts` dentro del grupo `/api`
  autenticado, o registrar un módulo `routes/dashboard.ts` si se prefiere
  separación (mantener `tenant-scope.convention.test.ts`: toda query a tabla
  tenant debe incluir `tenantId`; si se usa SQL crudo, parametrizar tenantId).
- Servicio `dashboard-health-service.ts`:
  - consultas secuenciales o una SQL con subselects (patrón `summary`); usar
    `db.execute(sql...)` con `tenantId`; consultas:
    1. ping/consultas de datos (mensajes, eventos, conversations, canal) — si
       falla capturar;
    2. `tenantChannels` canal;
    3. último alert event + conteo recent failed/alert + activeHandoffs.
  - Recortar strings del payload (p. ej. max 120 chars) y validar tipos;
    no devolver objetos arbitrarios de JSONB.
- No añadir tablas/migraciones.
- No modificar `/ready` ni `/api/health` del dashboard.

## UI

### Indicador en shell

- `HealthIndicator` en `AppHeader` (desktop y móvil; en móvil compacto como
  dot + texto corto / aria-label) usando contexto de salud del
  `AppShellProvider` extendido en #69:
  - fetch inicial `GET dashboard/health`; polling visible-only 60 s; refresh
    tras acciones? botón/reintento en tarjeta; manejo de 401/403 existente
    vía `api`; `AbortController`/cancelación al desmontar.
  - estados visuales/etiquetas:
    - `operational`: “Asistente activo” (dot verde/ok);
    - `attention`: “Requiere atención” (dot ámbar/attention);
    - `disconnected`: “Sin conexión” (dot rojo/danger);
    - `unknown` (fetch falló/503/red): “No se pudo verificar” (dot neutro) con
      aria-label y sin alarmar falsamente.
  - El indicador es un `Link` a `/asistente?tab=resumen#salud` (o botón que
    navega), target claro; `aria-label` incluye estado y acción.
- Mientras carga: placeholder discreto “Verificando…” sin layout shift; no
  bloquear el resto del shell.
- No mostrar detalles sensibles en tooltip/HTML.

### Tarjeta de salud en Resumen

- Sección `#salud` en `/asistente?tab=resumen` con datos del contexto/salud:
  - estado + `checkedAt` + botón **Actualizar**;
  - filas: WhatsApp (`configurado y activo` / `sin canal` / `inactivo`),
    LLM (`En línea` / `Modo offline`), handoffs pendientes
    (`pending.handoffs` con enlace `/?owner=handoff_requested`),
    conversaciones con persona (`pending.humanOwned`, enlace
    `/?owner=human_owned`) como información, último envío exitoso
    (`lastSuccessAt`), último fallo/alerta histórico
    (`lastFailureAt`/`lastAlert`) claramente etiquetado como informativo si no
    es reciente, con `errorCode` + `action` (texto de playbook #46).
  - lista de `reasons` traducida a mensajes accionables:
    - `recent_failure`: “Hubo un fallo de envío en las últimas 24 h” + acción;
    - `llm_offline`: “El asistente está en modo offline; respuestas limitadas”;
    - `pending_handoffs`: “Hay conversaciones esperando atención humana”;
    - `channel_missing/inactive`: “WhatsApp no está conectado; revisa la
      configuración del canal” (sin botón que no exista).
  - Si `unknown`: mostrar error con reintento, no datos inventados.
- Timestamps con `formatDateTime` (zona actual de UI); no PII.

## Archivos y componentes

Nuevos:

- `apps/api/src/services/dashboard-health-service.ts` + tests unitarios.
- `apps/dashboard/components/health-indicator.tsx`.
- `apps/dashboard/components/assistant/health-summary-card.tsx`.
- `apps/dashboard/e2e/health.spec.ts`.

Modificados:

- `apps/api/src/routes/api.ts` — endpoint `/dashboard/health`.
- `apps/api/src/app.ts`/`app-types.ts` si se inyecta algo nuevo (idealmente
  reutilizar `deps.env`, `deps.db`; sin cambios de deps).
- `apps/dashboard/components/app-shell-provider.tsx` — salud en contexto.
- `apps/dashboard/components/app-header.tsx`, `assistant/summary-tab.tsx`.
- `apps/dashboard/lib/types.ts` — tipos de health.
- `apps/dashboard/app/globals.css` — estilos indicador/tarjeta.
- Tests de API: `apps/api/test/health.integration.test.ts` o unit + integración.

## Pruebas y evidencia

Unitarias (`dashboard-health-service.test.ts`):

- Matriz de estados: canal activo + live + sin fallos → operational; fallo
  reciente (failed message o alert) → attention/recent_failure; fallo
  antiguo >24h no marca attention; llm offline → attention; `pending.handoffs>0`
  → attention; solo `humanOwned>0` NO marca attention; canal inactivo/missing
  → disconnected; DB false → disconnected; precedencia disconnected > attention.
- Sanitización de `lastAlert`: solo reason/errorCode/action/occurredAt, strings
  truncados; payload con customerName/phone/conversationId no aparece.

Integración API (Postgres real, `createTenantFixture`):

- Tenant A con canal/mensajes/alertas propios y Tenant B con datos distintos:
  respuesta de A no incluye datos de B; no hay secretos/tokens/números de
  teléfono/customerName en el JSON serializado.
- Último alert extrae `errorCode`/`action` reales; sin `tenantId` no se
  devuelven eventos ajenos; ruta sin auth 401.
- Si DB falla/503 se puede cubrir unitariamente o con override/mock de deps;
  no requerir cerrar la DB real.

E2E dashboard (`health.spec.ts`, mocks):

- Mocks de health operational/attention/disconnected/error 503:
  indicador muestra etiqueta/estado correcto y enlace a Resumen; tarjeta de
  Resumen muestra razones/errorCode/action y reintento.
- Carga inicial falla y luego retry funciona; no bloquea Bandeja/Asistente.
- Responsive 375px: indicador visible/usable; sin overflow.
- Gate `pnpm verify`; probar que test de estado falla si se cambia la
  precedencia o ventana antes del fix.

## Riesgos y mitigaciones

- **Falsos positivos por fallos viejos:** ventana 24 h explícita y tests con
  datos antiguos; `lastFailureAt` histórico solo informativo.
- **Falso “operativo” sin canal:** `whatsapp.active` obligatorio en el cálculo.
- **Fuga de PII/secretos:** whitelist estricta de campos en respuesta; test
  serializado con strings prohibidos; no devolver `payload` completo.
- **Costo del polling:** 60 s y solo pestaña visible; no llamar a Meta.
- **DB caída:** endpoint devuelve 503 controlado, UI `unknown` con reintento;
  no confundir fallo del dashboard con WhatsApp caído.
- **Convención tenant-scope:** toda query incluye tenantId; test de
  convención existente debe pasar.
