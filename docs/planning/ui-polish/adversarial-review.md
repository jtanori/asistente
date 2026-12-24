# UI Polish — Adversarial review de planes y fixes propuestos

> Revisión adversarial de los 7 planes (`#23`, `#24`, `#25`, `#69`, `#66`,
> `#67`, `#71`) y de la base compartida (`00-foundation.md`), hecha **antes de
> implementar**. Cada hallazgo se clasifica como:
>
> - **Fixed en plan:** se corrigió el plan/contrato antes de codificar.
> - **Deferred:** fuera de alcance, con issue/condición de retoma.
> - **Rejected:** no se cambia; decisión explícita con rationale.
> - **Accepted risk:** se acepta con mitigación/prueba.
>
> **Estado 2026-12-24:** #23 y #24 se implementaron en #75/#77. La revisión
> original se conserva como registro; la **segunda pasada** (sección 12) se
> hizo contra el código actual antes de iniciar #25. Las filas de #23/#24 se
> mantienen como referencia histórica y no bloquean los planes abiertos.

## 1. Cross-cutting

| ID | Hallazgo | Disposición |
|---|---|---|
| X-1 | El orden propuesto originalmente situaba #71 antes de #66/#67/#69; el pase de calidad no auditaría las pantallas de la Ola 2. | **Fixed en plan:** secuencia `#23 → #24 → #25 → #69 → #66 → #67 → #71 → #53`. Requiere actualizar dependencias de #71 (incluir #66/#67/#69) y el doc unificado. |
| X-2 | `#23` decía “sin cambios de API”, pero el endpoint actual de detalle devuelve los 200 mensajes **más antiguos** (`asc + limit 200`), rompiendo hilos largos en la Bandeja. | **Fixed en plan:** corregir la query para devolver los últimos 200 y ordenarlos asc; mismo contrato/forma de respuesta, sin esquema. Registrar explícitamente en #23/PR; si el scope contract exige issue separado, actualizar issue body o crear issue bloqueante antes de implementar. Test con >200 mensajes debe fallar antes del fix. |
| X-3 | El token `--text-muted` original `#737780` no cumple AA (4.19:1 sobre `#F8F7F5`, 4.49:1 sobre blanco). | **Fixed en plan:** `--text-muted: #6B6F78` (4.70:1 sobre canvas, >4.5:1 sobre blanco); #71 valida contraste con test. |
| X-4 | Todos los usuarios del dashboard llegan al API a través del proxy Next (misma IP); un rate limit por IP en preview/otras rutas puede bloquear a todos los tenants. | **Fixed en plan (#66):** rate limit por usuario/token autenticado, no por IP; test con dos usuarios misma IP. Revisar también al implementar si el `keyGenerator` corre antes/después de auth. |
| X-5 | Riesgo de fuga de PII en health/preview/logs: eventos guardan `customerName`/`conversationId`; preview recibe texto libre. | **Fixed en plan:** health con whitelist de campos (`reason/errorCode/action/occurredAt`), truncado; preview sin logs de texto/reply/history; tests con strings prohibidos; no devolver payloads completos. |
| X-6 | Tests existentes (`conversation-thread.spec.ts`, screenshots) dependen de rutas viejas; un cambio de shell/rutas puede romper `pnpm verify` o dejar cobertura obsoleta. | **Fixed en plan:** actualizar ambos specs en los PRs correspondientes (#23/#24), añadir mocks de `/me`/settings cuando aplique; `legal-pages.spec.ts` se mantiene como regresión. |
| X-7 | Riesgo de scope creep (features de #68/#70, dependencias nuevas, rediseño) al tocar tantas pantallas. | **Accepted risk con control:** un issue por PR, archivos declarados, sin cambios de schema; features no requeridas se dejan en #68/#70/Parqueado. Revisión de scope antes de push. |
| X-8 | Varias pantallas comparten config/knowledge y podrían divergir entre #24, #25, #66, #67. | **Fixed en plan:** `config-model.ts` (#25) única fuente de normalización; #24 extrae `KnowledgeForm`/helpers; #66/#67 reutilizan helpers; tests de paridad/regresión. |
| X-9 | No hay prueba de que los gates nuevos (no-side-effects, contraste, overflow, query >200) fallen sin el fix. | **Accepted risk con gate:** en cada PR, introducir/forzar el fallo antes de corregir y registrar evidencia ✗→✓ (regla AGENTS.md). |

## 2. #23 — Bandeja + shell

| ID | Ataque / hallazgo | Disposición |
|---|---|---|
| 23-1 | `GET /conversations/:id` devuelve los 200 mensajes más antiguos en hilos largos (ver X-2). | **Fixed en plan:** query últimos 200 + orden asc; test de regresión. |
| 23-2 | `GET /leads` limita a 200; decir “Sin cliente registrado” puede ser falso para lead antiguo. | **Fixed en plan:** copy “No hay un cliente reciente para este contacto”; limitación documentada. |
| 23-3 | Lista de conversaciones limitada a 100 sin paginación; usuario podría creer que ve todas. | **Fixed en plan:** nota “Mostrando hasta 100 conversaciones recientes” cuando `length === 100`; paginación fuera de alcance (#68/#70). |
| 23-4 | `?owner=...` filtra lista pero si `?c=<id>` selecciona conversación fuera del filtro, el comportamiento sería ambiguo. | **Fixed en plan:** cargar detalle directo por `c` si existe; no borrar `c` hasta seleccionar otra/volver; estados vacíos definidos. |
| 23-5 | Polling 5 s + acciones manuales pueden pisar estado con respuestas viejas/duplicar envíos. | **Fixed en plan:** sin solapamiento (flag/AbortController/secuencia), cleanup al desmontar, recarga tras acción, botón disabled durante pending. |
| 23-6 | Redirect `/conversations/[id]` con id sin codificar o redirects que ocurran antes de middleware/autenticación. | **Fixed en plan:** `encodeURIComponent`; redirects en páginas protegidas por middleware; seguir chequeando sin cookie → 307 login. |
| 23-7 | Click en cliente sin conversación: intentar mostrar composer o hilo vacío confuso. | **Fixed en plan:** detalle de lead/contacto en centro, sin composer; solo navega a hilo si hay conversación por `phone` exacto. |
| 23-8 | Cambio de estado de lead optimista podría mostrar estado falso si PATCH falla. | **Fixed en plan:** actualizar estado solo tras PATCH OK; recargar/revertir; error accesible. |
| 23-9 | `GET /me` lento/fallido podría bloquear toda la Bandeja o dejar “Casa Pelícano” en metadata. | **Fixed en plan:** fetch no bloqueante con fallback wordmark “Wasistant”; metadata raíz genérica; menú degradado sin Contenido legal si falla. |
| 23-10 | Búsqueda local no incluida y wireframe la sugería. | **Rejected (scope):** no hay endpoint `q`; añadir search server-side requiere API fuera de #23. Queda para #68/#70 si uso real lo pide. Bandeja cumple filtros owner y navegación. |
| 23-11 | El redirect legacy de `/knowledge`/`/settings` no se hace en #23; usuarios con bookmarks siguen viendo páginas viejas bajo shell nuevo. | **Accepted risk:** #24 crea redirects; mientras tanto las rutas siguen funcionando y protegidas; no se eliminan páginas antes de #24. |

## 3. #24 — Asistente con pestañas

| ID | Ataque / hallazgo | Disposición |
|---|---|---|
| 24-1 | “Fallos registrados” (`failedMessages`) cuenta fallos históricos de todos los tiempos; tras resolver #30 quedan fallos viejos y alarmarían. | **Fixed en plan:** etiquetar explícitamente “Fallos registrados (histórico)”; #69 muestra fallos recientes (24 h) con acción. No cambiar contrato de `/summary` en #24. |
| 24-2 | `activeHandoffs` combina `handoff_requested` + `human_owned`; enlazarlo a `/?owner=handoff_requested` daría número distinto al filtro. | **Fixed en plan:** no asociar el número combinado a un filtro; acciones separadas “Requieren atención” y “Conmigo” sin afirmar conteo por filtro. #69 separa los counts en health. |
| 24-3 | Knowledge gaps con `sampleQuestion`/`normalizedQuestion` nulos prellenarían `undefined`. | **Fixed en plan:** fallback/disabled + “Pregunta sin texto”. |
| 24-4 | #67 requiere publicar conocimiento draft, pero #24 no ofrecía acción de publicación; un borrador bloqueaba Teach. | **Fixed en plan (#24 y #67):** acción **Publicar** para filas draft vía `PATCH /knowledge/:id {status:"published"}` (soportado por API, sin endpoint nuevo), con recarga/errores. |
| 24-5 | `GET /knowledge` por defecto devuelve drafts+published; mostrar todo como “conocimiento que usa el asistente” sería falso. | **Fixed en plan:** badge de estado + nota “solo responde con publicadas”; #66 avisa cuando preview incluye draft. |
| 24-6 | Tabs con `useSearchParams` pueden romper el build sin Suspense; links del shell no marcarían Asistente en subrutas. | **Fixed en plan/foundation:** Suspense o `searchParams` server; regla `pathname.startsWith('/asistente')` activa Asistente (incluye onboarding). |
| 24-7 | Tests screenshots/assistant mockean APIs faltantes (`/me`, `knowledge-gaps`) y rutas viejas. | **Fixed en plan:** actualizar fixtures/mocks y rutas en #24. |
| 24-8 | Agregar tendencias/porcentajes para lucir Resumen sería inventar datos. | **Rejected:** no hay histórico en API; queda en #70. Resumen solo muestra 5 contadores reales + `lastEventAt`. |

## 4. #25 — Editor estructurado

| ID | Ataque / hallazgo | Disposición |
|---|---|---|
| 25-1 | JSON inválido + edición del formulario podía descartar silenciosamente el texto inválido o crear dos fuentes de verdad. | **Fixed en plan:** con JSON inválido se deshabilitan campos estructurados y se ofrece **Descartar cambios JSON** explícito; `config` es la única fuente de verdad. |
| 25-2 | Campos opcionales URL/phone vacíos (`""`) fallan `z.string().url().optional()` / regex y el usuario no entiende por qué. | **Fixed en plan:** `buildPayload` omite strings vacíos en opcionales; tests E2E de payload normalizado. |
| 25-3 | Reglas de publicar (handoff requiere módulo+webhook; `ownerAlerts.enabled` requiere 3 campos) no se ven hasta pulsar Publicar. | **Fixed en plan:** validación local de publicación + mapeo de issues 422 a secciones/campos + resumen accesible; servidor sigue siendo autoridad. |
| 25-4 | Al publicar, el API borra todas las versiones y deja solo published; si el UI asume que conserva draft/version puede mentir. | **Fixed en plan:** recargar `GET /settings` tras guardar/publicar y reflejar `publishedVersion/draftVersion` reales; documentar que no hay historial. |
| 25-5 | Cambiar `business.timezone` no cambia `formatDateTime` (hardcode America/Hermosillo); el usuario podría esperar que sí. | **Accepted risk documentado:** no se cambia formateo en este milestone; nota/ayuda; posible follow-up con #68/#70 si se prioriza. |
| 25-6 | Cambios de config en formulario y JSON avanzado pueden desincronizarse si el JSON se parsea como array/null. | **Fixed en plan:** aceptar solo objeto plano; array/null/inválido → error inline sin actualizar `config`. |
| 25-7 | `schemaVersion` u otros campos desconocidos podrían perderse y romper configs futuras. | **Fixed en plan:** preservar `schemaVersion` y campos desconocidos en `config`; el servidor valida/descarta según schema actual; no inventar campos. |

## 5. #69 — Salud de conexión

| ID | Ataque / hallazgo | Disposición |
|---|---|---|
| 69-1 | `activeHandoffs` incluía `human_owned`; una conversación atendida por persona mantendría “requiere atención” indefinidamente. | **Fixed en plan:** health separa `pending.handoffs` (`handoff_requested`, razón de atención) y `pending.humanOwned` (informativo); summary no cambia. |
| 69-2 | Fallos históricos de mensajes harían que el estado quede en attention para siempre (p. ej. allowlist ya resuelta). | **Fixed en plan:** ventana 24 h para `recent_failure` (failed messages o `alert.raised` recientes); `lastFailureAt` histórico solo informativo. |
| 69-3 | `lastAlert` completo podría filtrar `customerName`, `phone`, `conversationId`; `/ready` u otros endpoints podrían exponer detalles. | **Fixed en plan:** whitelist `reason/errorCode/action/occurredAt` con truncado; `/ready` intacto; tests serializados buscan PII. |
| 69-4 | Si DB está caída, ruta autenticada podría lanzar 500 sin JSON útil; si dashboard no alcanza API, UI podría decir “Asistente caído” falsamente. | **Fixed en plan:** 503 controlado `{error:"health_unavailable"}`; UI estado `unknown` “No se pudo verificar” con reintento, distinto de `disconnected` (canal). |
| 69-5 | Polling de salud cada minuto en cada pestaña puede ser costoso; correr en `/settings/legal` innecesariamente. | **Accepted risk mitigado:** 60 s visible-only, query agregada; si se observa impacto, cachear/omitir en settings/legal; no bloquea. |
| 69-6 | `llm.mode=offline` podría ser intencional en entornos de prueba y marcar attention siempre. | **Accepted risk / decisión:** en producción se muestra como advertencia honesta “Modo offline, respuestas limitadas”; tests/deploy pueden usar `LLM_MODE=offline` y ver attention, es esperado. |
| 69-7 | Sin llamada externa a Meta, “conectado” significa canal activo en DB, no token válido en vivo. | **Accepted risk documentado:** no hacer llamadas externas en health; el estado real de entrega se refleja en último éxito/fallo y las alertas de Meta (#46). |

## 6. #66 — Preview

| ID | Ataque / hallazgo | Disposición |
|---|---|---|
| 66-1 | El pipeline real no responde si `assistant.enabled` o `autoReplyEnabled` son false; el plan inicial devolvía respuesta igualmente (falso positivo). | **Fixed en plan:** `wouldReply`, `skipReason`, `reply/tier/answerType` null y sin llamar AI/fast path; UI muestra aviso y enlace a Configuración. |
| 66-2 | Rate limit por IP detrás del proxy Next bloquearía a todos los usuarios. | **Fixed en plan:** key por usuario/token autenticado; test con misma IP y dos usuarios. |
| 66-3 | Si se incluyen knowledge drafts, un operador podría creer que producción ya responde con ellos. | **Fixed en plan:** respuesta con `knowledgeDraft` y `sources[].status`; UI avisa “borrador no usado en producción”; tests. |
| 66-4 | El preview usa borrador guardado; cambios sin guardar en el formulario no se reflejan, aunque el design review pedía “immediately”. | **Accepted risk / Deferred:** el contrato del issue pide configuración borrador; guardar borrador es paso explícito y ya existe en #25. La UI avisa “guarda primero un borrador”. Aceptar config no guardada en el endpoint ampliaría superficie/validación; evaluar en follow-up si se pide. |
| 66-5 | Borrador guardado inválido podría caer silenciosamente a published y probar algo distinto. | **Fixed en plan:** draft inválido → 422 `validation_failed`; no fallback; sin draft → published; sin ambos → 409. |
| 66-6 | Duplicar lógica del pipeline puede divergir en reply/handoff/lead; el fast path real se ejecuta antes del LLM. | **Fixed en plan:** preview ejecuta fast path primero y luego `generateTurn` (que aplica safety); helper compartido de input; pruebas de paridad; no llama markAsRead/notify/handoff/wa. |
| 66-7 | “No side effects” accidental por audit/debug/logs o AI callback `onUsage`. | **Fixed en plan:** servicio solo recibe db/configService/ai (sin wa/notifier/handoff), sin `writeAudit`, sin inserts/updates; test cuenta filas antes/después y fake wa lanza si se usa; logs sin texto. |
| 66-8 | Historial cliente-supplied podría crecer/abusar tokens o inyectar roles inválidos. | **Fixed en plan:** zod max 10 items, max 2000 chars c/u, total <=4000, solo roles user/assistant; rate limit. No hay herramientas/acciones que explotar. |
| 66-9 | Errores LLM/red podrían devolver stack/detalles internos. | **Fixed en plan:** mapear a 502/503 controlado; log seguro sin stack en respuesta; UI reintento. |

## 7. #67 — Onboarding guiado

| ID | Ataque / hallazgo | Disposición |
|---|---|---|
| 67-1 | No existe endpoint/UI para conectar WhatsApp; un paso “Connect” falso o auto-completable mentiría. | **Fixed en plan:** paso 5 solo refleja `health.whatsapp`; si falta canal explica que lo configura soporte/operaciones y permite reintentar; no se marca completo a mano. |
| 67-2 | Teach requiere conocimiento publicado, pero #24 no permitía publicar drafts. | **Fixed en plan:** acción Publicar en Conocimiento (#24) vía PATCH status; Teach enlaza allí; tests. |
| 67-3 | `sessionStorage` puede fallar en modo privado/cuota y romper el paso Try. | **Fixed en plan:** try/catch con fallback en memoria; no bloquea publicación. |
| 67-4 | Progreso “real” de pasos 1/3/4 se deriva de config existente/seed y puede aparecer completo sin que el usuario lo revise. | **Accepted risk / decisión:** smart defaults; el wizard sirve para revisar/editar y guardar; no se inventa tracking de “visto” sin schema. Mostrar resumen claro de valores. |
| 67-5 | Publicar con pasos pendientes (sin FAQ/canal) podría dar falsa impresión de “todo listo”. | **Fixed en plan:** permitir publicar si config válida pero mantener pasos pendientes visibles/attention y no mostrar “Todo listo” si faltan; confirmación honesta. |
| 67-6 | Guardar borrador al cambiar de paso puede fallar y perder cambios o permitir avanzar con estado no guardado. | **Fixed en plan:** guardar en Siguiente/Atrás según dirty, bloquear avance si falla validación/red, mantener estado local y aviso; error accesible. |
| 67-7 | Tenant existente con config publicada ve pasos completos; onboarding podría ser intrusivo/bloquear. | **Fixed en plan:** ruta opcional, sin middleware redirect; tarjeta discreta en Resumen; Bandeja/Asistente siempre accesibles. |

## 8. #71 — Calidad UI transversal

| ID | Ataque / hallazgo | Disposición |
|---|---|---|
| 71-1 | `aria-live` en todo el hilo se re-anunciaría en cada polling de 5 s, volviéndolo inaccesible/ruidoso. | **Fixed en plan:** `role=log` controlado o anunciar solo mensajes nuevos comparando ids/longitud; tests de atributos/estructura. |
| 71-2 | Test de contraste con `getComputedStyle` puede recibir colores en formatos no hex; parseo frágil. | **Fixed en plan:** helper `contrast.ts` soporta rgb/rgba/hex (computed style típicamente rgb); test sobre pares de tokens/estados reales; falla <4.5. |
| 71-3 | Añadir axe-core u otra dependencia podría impactar audit-gate/lockfile/scope. | **Rejected:** no añadir dependencia; helper puro + roles/teclado/foco verificados en E2E y revisión manual. Reevaluar solo con aprobación. |
| 71-4 | #71 antes de #66/#67/#69 no cubriría las pantallas nuevas (ver X-1). | **Fixed en plan:** ejecutar al final; actualizar dependencias de issue #71. |
| 71-5 | Refactor de estados puede romper tests existentes que buscan `.error-box` o textos. | **Fixed en plan:** mantener compatibilidad de clases/roles donde exista cobertura o actualizar tests en el mismo PR; conservar `legal-pages.spec.ts`. |
| 71-6 | `<dialog>` nativo requiere manejo ref/useEffect y puede dejar scroll de fondo/foco atrapado incorrectamente. | **Fixed en plan:** probar apertura/cierre con Escape/backdrop/botón y retorno de foco en Playwright; usar `showModal`/`close` con cleanup. |
| 71-7 | Responsive 360 px con tablas/labels largos puede ocultar acciones críticas. | **Fixed en plan:** cards/apilado, viewport tests 360×800 y 390×844, sin overflow horizontal y acciones críticas visibles. |

## 9. Resumen de cambios ya aplicados a los planes

- `00-foundation.md`: token muted accesible, secuencia #71 al final, reglas de
  tests/mocks y alcance de correcciones.
- `23-inbox-shell.md`: fix de últimos 200 mensajes, copy de lead reciente,
  aviso de límite 100, encoding de redirect, menú cuenta con email prefill.
- `24-assistant-tabs.md`: acción Publicar conocimiento draft, gaps nulos,
  labels honestos de métricas, mocks de screenshots.
- `25-structured-settings.md`: bloqueo de form con JSON inválido + descartar
  explícito, normalización de opcionales, recarga tras publicar.
- `69-connection-health.md`: separación `pending.handoffs`/`humanOwned`,
  ventana de fallo reciente, estado unknown, PII whitelist.
- `66-assistant-preview.md`: `wouldReply/skipReason`, rate limit por
  usuario/token, aviso de knowledge draft, tests de no side effects.
- `67-guided-onboarding.md`: dependencia de publicar knowledge, fallback
  sessionStorage, paso Connect honesto.
- `71-ui-quality.md`: token de contraste, dependencia al final de la Ola 2,
  aria-live controlado, sin dependencias nuevas.

## 10. Decisiones del maintainer aplicadas (post-review)

1. **Fix de query `/conversations/:id` en #23:** confirmado incluirlo en #23
   (mismo contrato, sin esquema; actualizar issue body/scope para incluir
   `apps/api/src/routes/api.ts` y test de regresión).
2. **Cambios sin guardar / preview:** se añade guardia compartida de dirty
   state (`beforeunload` + confirmación en navegación interna/tabs/logout) con
   opciones **Seguir editando** / **Descartar y salir** y, cuando aplique,
   **Guardar borrador y continuar/probar**. Se aplica en #25, #67 y #24
   (formulario de conocimiento); Preview sigue siendo efímero y no pide
   confirmación. El preview sigue usando borrador guardado; si el usuario
   intenta ir de Configuración a Probar con cambios, el guard ofrece guardar
   borrador.
3. **Formato de fecha/timezone:** follow-up creado como **#72**
   (`fix(dashboard): formatear fechas con la zona horaria del negocio`), en
   Production Ready V1; #25 muestra ayuda de que el formateo se actualizará en
   #72. Documentar en `00-foundation.md`/`25`/adversarial review.
4. **Dependencias de issues en GitHub:** #71 actualizado para depender de
   #23/#24/#25/#69/#66/#67; doc unificado alineado a la secuencia final.
5. **Implementación:** cada PR debe registrar la evidencia de gate rojo→verde
   para las nuevas pruebas críticas (query >200, no-side-effects, contraste,
   rate limit por usuario, PII whitelist, dirty guard).

## 11. Riesgos residuales / decisiones abiertas

1. **Navegación atrás/adelante del navegador con dirty state:** `beforeunload`
   cubre recarga/cierre; interceptar `popstate` en Next App Router puede ser
   frágil. Plan: interceptar clicks internos/tabs/logout con diálogo propio y
   documentar/probar back nativo; seguimiento abierto en **#79**.
2. **Preview con cambios sin guardar:** sigue requiriendo Guardar borrador; el
   guard extendido de #25 ofrece guardarlo al ir a Probar. Reevaluar si UX pide
   preview directo de cambios sin guardar.
3. **Timezone:** resuelto como follow-up #72; hasta entonces #25/#69 no
   prometen formato con la zona del negocio.
4. **Dependencias/plan docs:** planes versionados en #74; re-auditoría de
   planes en #108 antes de iniciar #25. `docs/planning/ui-polish/` está listo
   para implementación.

## 12. Segunda pasada — re-auditoría contra `main` (2026-12-24, antes de #25)

| ID | Hallazgo | Disposición |
|---|---|---|
| X-10 | El `UnsavedChangesProvider` real (#24/#77) solo ofrece **Seguir editando / Descartar y salir** y registra `dirty` + `onDiscard`; los planes #25/#67 asumían `saveDraft` y acciones de guardar/probar/salir sin especificar la extensión. | **Fixed en plan:** `00-foundation.md` documenta el estado real y la extensión compatible (`saveDraft` opcional, etiqueta según destino, fallo sin navegar, compatibilidad KnowledgeTab); actualizados #25/#67. |
| X-11 | `--text-muted` ya se corrigió a #6B6F78 en #23/#24, pero `--text-faint: #7B7F88` mide 3.75:1 sobre canvas / 4.01:1 sobre blanco y se usa en placeholders/texto de disabled. | **Fixed en plan:** #71 y `00-foundation.md` registran los ratios medidos y exigen ajustar texto informativo a >=4.5:1 (placeholders incluidos); estados disabled con criterio documentado. |
| X-12 | El plan #25 decía “Mantener `schemaVersion` visible pero solo lectura/oculto”, contradiciendo el issue (“ocultar `schemaVersion` y jerga técnica del modo principal”). | **Fixed en plan:** oculto en el formulario principal; conservado en payload/JSON avanzado. |
| X-13 | El alcance de #66 menciona “selector de idioma/contexto”, pero forzar idioma divergiría del pipeline (detección por texto) y la aceptación solo exige probar ES/EN. | **Rejected (con rationale):** sin selector forzado; chips de ejemplo ES/EN + indicador de contexto borrador/publicado + idioma detectado. Documentado en #66; reconsiderar solo con aprobación si producto lo pide. |
| X-14 | El plan #69 decía consultar `tenantChannels` con `isActive=true` pero también derivar `configured` de filas inactivas; la query quedaba ambigua. | **Fixed en plan:** dos condiciones/agregado tenant-scoped (`configured` = existe fila; `active` = existe `isActive=true`) + test de canal inactivo → `disconnected/channel_inactive`. |
| X-15 | Añadir el fetch de `dashboard/health` al shell (#69) haría que los E2E existentes (`assistant`, `inbox`, `conversation-thread`, screenshots) recibieran 404 en un endpoint no mockeado; el plan no lo mencionaba. | **Fixed en plan:** actualizar mocks de specs existentes o verificar degradación a `unknown` sin romper flujos; añadir `health.spec.ts`. |
| X-16 | El plan #67 proponía guardar “Try” en `sessionStorage` con clave solo por `tenantId`, compartiendo el hito entre usuarios del mismo tenant. | **Fixed en plan:** clave `tenantId:userId` (mismo patrón que `lib/knowledge-draft.ts`) con try/catch y fallback en memoria. |
| X-17 | El plan #67 decía que #24 “expone” Publicar en futuro, pero ya está implementado en #77 y la API exige `expectedUpdatedAt` para draft→published (409 si cambia). | **Fixed en plan:** actualizado el estado actual; Teach/Conocimiento usan `PATCH` con `expectedUpdatedAt`, muestran 409 accesible y refrescan. |
| X-18 | El test legacy de `assistant.spec.ts` (`settings tab preserves JSON draft/publish editing and errors`) asume JSON como editor principal; #25 lo reemplazará y podría perder cobertura de JSON avanzado/guard. | **Fixed en plan:** #25 indica reemplazar/ampliar el test conservando JSON avanzado y añadir casos de guard; #71 incluye regresión de specs existentes. |
| X-19 | El plan #69 decía “zona actual de UI” para timestamps, pero `formatDateTime` sigue fija en `America/Hermosillo` hasta #72. | **Fixed en plan:** aclarado que se usa `formatDateTime` actual y #72 es follow-up. |
| X-20 | El rate limit de preview puede ejecutarse en `onRequest` antes del `preHandler` de auth; keyear por `request.auth.userId` no estaría disponible y el plugin global usa IP (todos los usuarios detrás del proxy Next). | **Fixed en plan:** #66 recomienda hash del `Authorization` o limiter propio posterior a auth (`tenantId:userId`), sin guardar token; test con dos usuarios misma IP. |
| X-21 | El plan #66 no explicitaba de dónde sale `configVersion` de published (`ConfigService.getPublishedConfig` devuelve solo config en caché); riesgo de query no tenant-scoped o de exponer fila cruda. | **Fixed en plan:** `getLatestDraft` ya da `{config,version}`; para published, query tenant-scoped a `configVersions` o `null`, sin exponer fila cruda. |
| X-22 | El README de planes decía “Pendiente commit/PR de esta documentación” pese a que #74 ya la versionó; el estado de #23/#24 no estaba reflejado. | **Fixed en plan:** README/00-foundation actualizados con estado #23/#24 hechos, #25 siguiente, y enlace a #79/#72/#108. |
| X-23 | Los planes #25/#66/#67 asumían que el guard/borrador de conocimiento se implementaba en #24, pero #24 ya cerró con `useUnsavedChangesGuard` + `sessionStorage`; mantener compatibilidad es obligatorio al extender el provider. | **Fixed en plan:** requisito explícito de no romper `KnowledgeTab`/`assistant.spec.ts` al extender el provider (#25/#67/#71). |

### Disposiciones de la segunda pasada

- **Fixed en plan:** X-10, X-11, X-12, X-14, X-15, X-16, X-17, X-18, X-19,
  X-20, X-21, X-22, X-23.
- **Rejected con rationale:** X-13 (no selector forzado de idioma en #66).
- **Deferred / issues abiertos:** Back/Forward completo (#79), timezone (#72),
  preview con cambios sin guardar (reevaluar tras #66), eventos de alerta con
  `errorCode/action` faltantes tratados como opcionales en #69.
- **Accept risk:** los hallazgos históricos de #23/#24 quedan cubiertos por
  #75/#77; no se reabren en #25 salvo regresión.

### Estado de implementación de #23/#24 (referencia)

- #23 (plan `23-inbox-shell.md`) implementado en #75; #24
  (`24-assistant-tabs.md`) implementado en #77.
- Contratos ya presentes y usados por los planes abiertos:
  - `GET /api/conversations/:id` devuelve últimos 200 mensajes en orden asc.
  - `KnowledgeTab` publica drafts con `expectedUpdatedAt` (409/422 cubiertos).
  - `AssistantScreen` tabs con `GuardedLink`/`aria-current`; sin pestaña
    `probar` todavía.
  - `AppHeader` nav/account menu, `AppShellProvider`, `UnsavedChangesProvider`,
    `GuardedLink`, `lib/knowledge-draft.ts`, `lib/api.ts` con `AbortSignal`.
- No hay cambios de API/esquema pendientes para #25; #69/#66 añaden endpoints
  nuevos tenant-scoped; #67 reutiliza los existentes.
