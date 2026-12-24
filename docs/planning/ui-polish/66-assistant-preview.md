# #66 — Preview del asistente / conversación de prueba

## Objetivo y alcance

Permitir que el operador pruebe cómo respondería el asistente con la
configuración guardada (borrador si existe, si no publicada) y el conocimiento
del tenant, mediante una conversación efímera **sin enviar WhatsApp ni escribir
en la base de datos**. Endpoint autenticado + pestaña **Probar** dentro de
Asistente.

## Dependencias, estado actual y no-alcance

- **Estado actual (re-auditado 2026-12-24):** #24 está implementado (#77);
  `AssistantScreen` reconoce `resumen|conocimiento|configuracion` con
  `parseTab` y tabs como `GuardedLink` (`aria-current`). Aún no existe ruta de
  preview ni pestaña `probar`. `settings-tab.tsx` sigue siendo el editor JSON
  actual hasta #25; `KnowledgeTab` ya tiene acción **Publicar** con
  `PATCH /knowledge/:id` + `expectedUpdatedAt`.
- Depende de #24 (hecho), #25 (config borrador estructurada, en curso) y #69
  (opcionalmente muestra salud; el preview no depende del endpoint de salud).
- No persiste conversaciones, mensajes, leads, handoffs, events, knowledge gaps,
  audit logs ni configuraciones; no llama a Meta/WhatsApp.
- No es copilot de conversaciones reales, ni campañas, ni envío de mensajes de
  prueba reales.
- No permite editar configuración desde el preview; para reflejar cambios hay
  que guardar borrador en Configuración (ver advertencia UX y guard de #25).
- No implementa selector forzado de idioma: el idioma lo detecta el asistente
  según el texto; la UI ofrece ejemplos ES/EN y muestra el idioma detectado.
  El “selector de idioma/contexto” del alcance del issue se cubre con chips de
  ejemplo ES/EN + indicador de contexto (borrador/publicado); forzar un idioma
  divergiría del pipeline real (ver disposición 66-10 en adversarial review).
- Referencias actuales del pipeline: `apps/api/src/services/fast-path.ts`
  (`matchFastPath`, `resolveFastPathLocale`), `apps/api/src/copy.ts`
  (`buildFastPathReply`, `HANDOFF_NOTICE`, `DECLINE_NO_HANDOFF`,
  `FALLBACK_NO_HANDOFF`), `message-processor.ts` (constantes privadas
  `HISTORY_LIMIT = 10`, `HISTORY_MAX_CHARS = 4000`, `leadDraftFromTurn`,
  reglas de reply efectivo) y `@ab/ai` `generateTurn`/`applyTurnSafety`.

## Contrato API

`POST /api/assistant/preview` (auth Bearer existente; tenantId de
`request.auth`; rate limit específico p. ej. 20 req/min por IP/usuario;
body limit global actual 100 KiB).

Request:

```json
{
  "text": "¿A qué hora es el check-in?",
  "history": [
    { "role": "user", "content": "Hola" },
    { "role": "assistant", "content": "¡Hola! ..." }
  ]
}
```

Validación zod:

- `text`: string trim min 1 max 2000.
- `history`: opcional default `[]`; array max 10; cada item
  `{ role: "user" | "assistant", content: string trim min 1 max 2000 }`;
  total de caracteres de history `<= 4000` (mismo presupuesto que
  `HISTORY_MAX_CHARS` del procesador); si excede → 422 `validation_failed`.
  El UI solo envía turnos previos de esta prueba (nunca historial real de DB).

Respuesta 200:

```json
{
  "wouldReply": true,
  "skipReason": null,
  "tier": 0,
  "reply": "¡Hola! Soy el asistente de Wasistant. ¿En qué puedo ayudarte?",
  "language": "es",
  "intent": "greeting",
  "answerType": "chitchat",
  "explicitEscalation": false,
  "isLead": false,
  "lead": null,
  "missingFields": [],
  "needsHuman": false,
  "handoffReason": null,
  "wouldHandoff": false,
  "usedKnowledgeIds": [],
  "sources": [],
  "context": {
    "configSource": "draft",
    "configVersion": 4,
    "knowledgePublished": 3,
    "knowledgeDraft": 1
  }
}
```

- `wouldReply`: `false` si `assistant.enabled` o `assistant.autoReplyEnabled`
  son false (el pipeline real persiste el inbound pero no responde). En ese
  caso `reply: null`, `tier: null`, `answerType: null`,
  `skipReason: "assistant_disabled" | "auto_reply_disabled"`, sin llamar al
  LLM ni al fast path; `context` sí se devuelve para que la UI explique por qué.
- `tier`: `0` si respondió el fast path determinístico; `1` si fue LLM; `null`
  si `wouldReply=false`.
- `reply`: texto **efectivo** que se enviaría cuando `wouldReply=true`
  (string); `null` cuando `wouldReply=false`, aplicando las mismas reglas del
  pipeline:
  - fast path chitchat → `buildFastPathReply(intent, locale,
    business.name)`;
  - fast path explicit escalation → `HANDOFF_NOTICE` si
    `config.handoff.enabled`, si no `DECLINE_NO_HANDOFF`;
  - LLM: si `!config.handoff.enabled` y `answerType === "decline"` o
    `explicitEscalation` → `DECLINE_NO_HANDOFF[locale]`; si reply vacío →
    `FALLBACK_NO_HANDOFF`/`DECLINE_NO_HANDOFF` según handoff; en otro caso
    `turn.reply.trim()`.
- `wouldHandoff`: `config.handoff.enabled && (explicitEscalation || needsHuman
  || answerType === "decline")` (para fast path de escalación: true si handoff
  habilitado). No crea handoff.
- `isLead` / `lead` / `missingFields`: si `turn.isLead && config.modules.leadCapture`,
  devolver el lead extraído y `computeMissingFields` (no inserta lead); si no,
  `lead: null`, `missingFields: []`.
- `sources`: derivado de `usedKnowledgeIds` y las knowledge rows usadas:
  `[{ id, question, locale, status: "published" | "draft" }]`; nunca la
  respuesta completa si no hace falta. `usedKnowledgeIds` se conserva por
  compatibilidad/debug.
- `context`: `configSource` (`"draft"` si existe borrador guardado válido, si
  no `"published"`), `configVersion` (versión usada; null si no se puede
  determinar), `knowledgePublished`, `knowledgeDraft` (conteos de filas
  incluidas; archived excluidas).
- Implementación sugerida para `configVersion`: `ConfigService.getLatestDraft`
  ya devuelve `{ config, version }`; para published, `getPublishedConfig`
  devuelve solo el config validado en caché, así que obtener la versión con
  una query tenant-scoped a `configVersions` (o devolver `null` si no se
  quiere añadir query) sin exponer la fila cruda.

Errores:

- 400 `invalid_body` / 422 `validation_failed` con `issues` como el resto de
  APIs.
- 409 `config_unavailable` si no hay borrador ni configuración publicada.
- 422 `validation_failed` si el borrador guardado no pasa
  `validateDraftConfig` (no caer silenciosamente a publicada; el operador debe
  saber que su borrador es inválido).
- 429 rate limit (manejado por Fastify; UI muestra mensaje de espera).
- 503/500 de LLM/DB: devolver error controlado (p. ej. 502
  `preview_failed` o 503 `llm_unavailable`) sin filtrar detalles internos;
  UI muestra error con reintento.

## Configuración y conocimiento usados

- **Config:** `configService.getLatestDraft(tenantId)` y validar con
  `validateDraftConfig` (reglas de borrador, no las de publicar: un borrador
  con handoff activo sin webhook puede probarse; el webhook no interviene en
  la respuesta). Si no hay draft, usar la publicada validada con
  `validatePublishConfig` (`getPublishedConfig` + versión). No usar `published`
  si hay draft inválido; si no hay draft ni published (o published no valida)
  → 409 `config_unavailable`.
- **Conocimiento:** filas del tenant con status `published` **y** `draft`
  (excluir `archived`), orden estable (`category`, `question`, `id`) para
  prompts deterministas; mapear `{id, question, answer, locale}`. El pipeline
  real usa solo `published`; el preview incluye draft para poder probar
  contenido antes de publicarlo y devuelve `knowledgeDraft`>0 para avisarlo en
  UI con badge “borrador (no usado en producción)”. Si se prefiere paridad
  estricta, alternativa es incluir solo published; la decisión de este plan es
  incluir borradores con aviso explícito porque el issue pide
  “borrador/publicado según corresponda”.
- No usar `message-processor` completo (no se puede: escribe/claims/marca
  leído/envía). Crear servicio puro `apps/api/src/services/assistant-preview.ts`:
  - `buildPreviewTurn(deps, {tenantId, text, history})`:
    1. resolver config como arriba;
    2. si `!config.assistant.enabled` o `!config.assistant.autoReplyEnabled`,
       devolver `wouldReply:false` con `skipReason` sin cargar knowledge ni
       llamar AI/fast path;
    3. `matchFastPath(text)` + `resolveFastPathLocale` con config; si match,
       construir respuesta fast path y metadata (sin tocar `deps.wa`,
       `notifier`, `handoffService`, `db` salvo lecturas);
    4. si no, cargar knowledge no archivado y llamar `deps.ai.generateTurn`
       con `buildGenerateTurnInput` (businessName, tone, defaultLanguage,
       supportedLanguages, maxLength, knowledge, history, text,
       requiredLeadFields, handoffEnabled). `generateTurn` ya aplica
       `applyTurnSafety`; no duplicar safety net.
    5. aplicar reglas de reply efectivo y `wouldHandoff`/lead/missingFields
       anteriores (mismas condiciones que `message-processor.ts` actual:
       `turn.isLead && config.modules.leadCapture`, `computeMissingFields`,
       reply vacío/`DECLINE_NO_HANDOFF`/`FALLBACK_NO_HANDOFF`).
  - Para reducir divergencia con el pipeline, extraer una función pura
    `buildGenerateTurnInput` y el builder de historial en
    `services/turn-input.ts` (o similar) y usarla tanto en `message-processor`
    como en `assistant-preview`; mover allí las constantes `HISTORY_LIMIT=10`
    y `HISTORY_MAX_CHARS=4000` (hoy privadas en `message-processor.ts`) y
    cubrir con los tests de pipeline existentes. Si se evita tocar el
    processor, duplicar solo el mapeo y añadir test de paridad; preferir helper
    compartido.
  - No usar `withRetry`: no duplicar costo/latencia; un fallo de LLM se
    devuelve como error controlado (el pipeline real sí reintenta).
  - No escribir logs con `text`/history/reply; log seguro `{tenantId, tier,
    configSource, answerType, durationMs}` (sin PII); no incluir en audit.
  - No llamar a `markAsRead`, `sendText`, `sendTemplate`, `notify`,
    `handoffService`, `recordKnowledgeGap`; el servicio no debe recibir
    siquiera `wa`/`notifier`/`handoffService` si es posible (solo db,
    configService, ai). Esto garantiza por diseño la ausencia de side effects.
- Rate limit específico en la ruta: **no keyear por IP**, porque el proxy de
  Next (`apps/dashboard/app/api/backend/[...path]/route.ts`) llama al API desde
  el servidor y todos los usuarios compartirían la misma IP fuente. El plugin
  global `@fastify/rate-limit` usa IP y el `authenticate` es un `preHandler`;
  para la ruta de preview, keyear por hash del header `Authorization` (o un
  limiter propio posterior a auth con clave `tenantId:userId`, sin guardar el
  token en claro) y verificar el orden real de hooks con un test. Límite
  sugerido 20 req/min por usuario/token; test con dos usuarios distintos detrás
  de la misma IP simulada. UI maneja 429 con mensaje de espera.
- Convención tenant-scope: todas las queries de knowledge/config incluyen
  `tenantId` (configService ya lo hace; knowledge select explícito).

## UI — pestaña Probar

- Añadir `?tab=probar` a `/asistente`: actualizar `parseTab`, `TABS` y el
  render de `assistant-screen.tsx` (hoy solo `resumen|conocimiento|configuracion`).
  Enlace visible “Probar” en las tabs de Asistente y `aria-current` correcto.
- Layout:
  - Cabecera “Probar asistente” + aviso permanente: “Simulación local: no se
    envía por WhatsApp ni se guarda la conversación.”
  - Indicador de contexto de config: cuando la respuesta indique draft, mostrar
    “Probando borrador guardado vX (no publicado)”; si no, “Usando
    configuración publicada”. Aviso si hay cambios sin guardar en Configuración
    no se puede detectar entre tabs: texto “Para probar cambios sin guardar,
    guarda primero un borrador en Configuración.” El guard extendido de #25
    (ver `00-foundation.md`) ofrece guardar borrador al navegar a Probar.
  - Estado vacío con chips de ejemplo ES/EN que rellenan/envían texto:
    “Hola”, “¿A qué hora es el check-in?”, “Hello”, “What time is check-in?”.
  - Hilo efímero local con burbujas user/assistant (mismas clases visuales
    `message-*`/`bubble` para coherencia, si aplica) y debajo de cada respuesta
    assistant badges discretos: idioma detectado, intención
    (`INTENT_LABELS`), tipo de respuesta (chitchat/knowledge/decline),
    ¿pasaría a persona? (`Sí/No`), fuentes con pregunta y badge `Borrador` si
    status draft.
  - Si `lead`/`missingFields` presentes: resumen “Datos de cliente que
    detectaría” (sin guardar).
  - Si `wouldReply=false`: mostrar aviso claro (no burbuja de respuesta falsa)
    con el motivo: “El asistente está desactivado en la configuración” o “Las
    respuestas automáticas están desactivadas”, y enlace a Configuración.
  - Composer textarea + botón Enviar (Enter con Shift+Enter para salto, o
    textarea + botón; definir en implementación y probar teclado); disabled
    pending/empty; máximo 2000 chars con contador/validación.
  - Contador/estado “Nueva conversación” para limpiar hilo local; al recargar
    se pierde (no persistencia). La conversación de prueba es efímera:
    abandonar la pestaña no requiere confirmación de descarte (no hay cambios
    guardables); la confirmación aplica a formularios con dirty state (config
    #25, onboarding #67, conocimiento #24, ya implementado con
    `useUnsavedChangesGuard`). Si se llega a Probar desde Configuración con
    cambios sin guardar, el guard de #25 (extensión pendiente del provider)
    ofrece guardar borrador antes de navegar; implementar #66 sobre esa
    extensión o coordinar el orden con #25.
- Llamadas:
  - `POST assistant/preview` con `{ text, history }` donde `history` son los
    mensajes previos locales (role user/assistant) sin incluir el nuevo texto;
    limitar a últimos 10/total 4000 chars en cliente igual que API.
  - Antes/después: estados loading accesible (`role=status`), error
    `role=alert` con botón **Reintentar** (reenviar último texto con el mismo
    history); 429 mensaje “Demasiadas pruebas seguidas; espera un momento.”;
    409 config unavailable “Guarda o publica una configuración para probar.”;
    error LLM/red mensaje genérico.
  - Respuesta exitosa: agregar mensaje assistant al hilo local y actualizar
    contexto de config (si el API devuelve draft/publicada).
- Responsive 375px: hilo y composer usables, sin overflow; mobile bottom nav
  no tapa input.
- No usar `window.scrollTo` agresivo; opcional scroll al último mensaje con
  `prefers-reduced-motion` respetado.

## Archivos y componentes

Nuevos:

- `apps/api/src/services/assistant-preview.ts` (o `preview-service.ts`) +
  `apps/api/test/assistant-preview.test.ts` (unit/integración).
- `apps/dashboard/components/assistant/preview-tab.tsx`.
- `apps/dashboard/lib/preview.ts` (tipos/helpers de historial/truncado).
- `apps/dashboard/e2e/preview.spec.ts`.

Modificados:

- `apps/api/src/routes/api.ts` — ruta `POST /assistant/preview` + rate limit
  (el grupo `/api` ya tiene `authenticate` como `preHandler`).
- `apps/api/src/services/message-processor.ts` (si se extrae helper de input
  compartido; cambio mínimo) o `turn-input.ts`.
- `apps/dashboard/components/assistant/assistant-screen.tsx` — agregar tab
  `probar` a `parseTab`/`TABS`/render (no `asistente/page.tsx`).
- `apps/dashboard/lib/types.ts` — tipos PreviewRequest/Response/Source.
- `apps/dashboard/app/globals.css` — estilos preview/badges.
- `apps/dashboard/e2e/assistant.spec.ts` — ajustar tabs/mocks si es necesario
  (el mock de `/api/backend/**` debe seguir cubriendo todas las rutas).

## Implementación por pasos

1. Servicio puro `assistant-preview.ts` + helper compartido de input (sin
   side effects) y tests unitarios con AI fake.
2. Ruta `POST /assistant/preview` + validación zod + rate limit + errores
   controlados; tests de integración sin side effects/aislamiento.
3. UI pestaña Probar + hilo local + estados/errores + avisos draft.
4. E2E con mocks y responsive; actualizar docs si cambia contrato.
5. Gate + evidencia.

## Pruebas y evidencia

Unitarias/integración API:

- Fast path “Hola” → `tier: 0`, reply greeting, AI fake no llamado; fast path
  escalación con handoff habilitado/deshabilitado → reply y wouldHandoff
  correctos.
- `assistant.enabled=false` y `assistant.autoReplyEnabled=false` →
  `wouldReply:false`, `reply:null`, `skipReason` correcto, AI fake no llamado.
- Draft config se usa sobre publicada; sin draft usa publicada; draft inválido
  devuelve 422 y no usa publicada; sin config → 409.
- Knowledge incluye published + draft, excluye archived; `sources` solo de
  `usedKnowledgeIds`; conteos correctos; aislamiento tenant A/B.
- **No side effects:** contar filas antes/después en `conversations`,
  `messages`, `leads`, `handoffs`, `events`, `audit_logs`, `config_versions`,
  `knowledge_items` (sin cambios); fake `wa`/notifier que lanza si se llama;
  verify no markAsRead/sendText/sendTemplate.
- Lead detectado no inserta en `leads`; `missingFields` calculados con
  `computeMissingFields`.
- Validación de límites: text/history > máximos → 422; historial válido se pasa
  a AI; logs no contienen text/reply/PII (test de log opcional).
- Rate limit: 429 al exceder; probar que el límite se aplica por usuario/token
  y que dos usuarios distintos (misma IP) no se bloquean entre sí; si el test
  de ruta completa es inestable, cubrir unitariamente el limiter + E2E mock
  429.
- Ruta sin auth → 401.

E2E (`preview.spec.ts`):

- Abrir `/asistente?tab=probar`; aviso simulación visible; enviar texto con
  mock response; burbuja assistant, badges, fuentes/borrador; historial enviado
  en segundo mensaje incluye turnos previos; “Nueva conversación” limpia.
- Mock draft vs published muestra aviso correcto; mock 409/429/500 muestra
  errores accesibles y reintento; botón disabled mientras pending.
- Teclado/aria y móvil 375px sin overflow; `assistant.spec.ts` (tabs,
  conocimiento, guards, overflow) sigue pasando sin regresiones.
- Gate `pnpm verify`; probar que test de “no side effects” falla si se añade un
  insert/update o llamada a wa antes del fix.

## Riesgos y mitigaciones

- **Divergencia con pipeline real:** usar helper de input y mismas funciones de
  fast path/constantes; tests comparan campos clave. El preview no replica
  retries, markAsRead, handoffs ni persistencia por diseño.
- **Costo LLM/abuso:** rate limit 20/min, historial acotado, sin retries;
  monitoreo básico de logs seguros.
- **Confusión borrador vs publicado:** metadata clara en respuesta y UI;
  aviso de conocimiento draft; no prometer que refleja cambios sin guardar.
- **ConfigService/versiones:** si obtener `configVersion` de published requiere
  query extra, hacerla tenant-scoped y tolerar null; no exponer filas raw.
- **Fuga de datos en logs/errores:** no loguear texto/reply/history; errores
  controlados sin stack; test de sanitización.
