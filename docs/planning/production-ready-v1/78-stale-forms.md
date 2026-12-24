# #78 — Invalidar formularios obsoletos al cambiar de tenant/sesión

**Fecha:** 2026-12-24  
**Estado:** Plan detallado para revisión/adversarial review; implementación pendiente de aprobación.  
**Issue:** #78 (`fix(dashboard): invalidar formularios obsoletos al cambiar de tenant/sesión`)  
**Milestone:** Production Ready V1  
**Áreas:** `apps/dashboard`, `apps/api`, `apps/dashboard/e2e`, documentación de sesión/API.

---

## 1. Contexto y problema real

El dashboard mantiene estado local de negocio en varias pantallas (Conocimiento, Configuración, Onboarding y también Contenido legal). En una misma pestaña, el formulario puede haberse cargado con la cookie de sesión del **tenant A** y, si en otra pestaña del mismo perfil se inicia sesión para el **tenant B**, la cookie `ab_token` cambia globalmente para el navegador. La pestaña antigua sigue mostrando estado de A, pero el proxy `/api/backend/*` adjunta la cookie actual (B); si el usuario guarda, la API recibe un token válido de B y puede escribir datos de A bajo B.

El caso concreto que originó el issue es el prefill de una pregunta de `knowledge-gaps` del tenant A en el formulario de Conocimiento: al guardar en una pestaña antigua, la API podía publicar esa FAQ bajo el tenant B. El riesgo es de **aislamiento de tenant y sesión**, aunque ambas peticiones estén individualmente autorizadas.

### 1.1 Qué existe hoy (parcial)

- `apps/dashboard/components/assistant/knowledge-tab.tsx` tiene una protección parcial:
  - `sessionTenantRef`/`sessionUserRef` capturan identidad de `useAppShell()` (líneas ~59-60).
  - `visibilitychange` revalida `/me` y limpia estado si cambia (líneas ~83-107).
  - `verifyTenant()` revalida `/me` antes de `submit` y `publish` (líneas ~186-221).
  - Pero **`archive()` no verifica sesión** (línea ~303).
  - La comparación es cliente-side; existe una ventana TOCTOU entre `/me` y la escritura.
  - El cache/estado local y el borrador en `sessionStorage` se manejan caso por caso.
- `apps/dashboard/components/assistant/settings-editor.tsx` **no tiene ninguna verificación de sesión/tenant** antes de guardar borrador o publicar (`save()`, líneas ~198-260).
- `apps/dashboard/components/assistant/onboarding-wizard.tsx` **no tiene ninguna verificación de sesión/tenant** antes de `saveDraft()`, `createFaq()` ni `publishConfig()` (líneas ~243-460).
- `apps/dashboard/app/(app)/settings/legal/legal-editor.tsx` también mantiene estado local y escribe (`PUT /legal`, `POST /legal/approve`), sin guard de sesión.
- `apps/dashboard/lib/api.ts` no adjunta expectativa de sesión/tenant; `apps/dashboard/app/api/backend/[...path]/route.ts` solo reenvía `authorization` y `content-type`.
- `apps/api/src/auth.ts` solo valida el Bearer token y `mustChangePassword`; no compara la identidad esperada por la pestaña contra las claims del token.
- `apps/dashboard/components/app-shell-provider.tsx` carga `/me` una vez al montar y refresca salud cada 60 s; no detecta cambios de sesión en otras pestañas.
- Existe un E2E parcial en `apps/dashboard/e2e/assistant.spec.ts` (~558-571) que simula cambio de tenant en Conocimiento y verifica que no se haga `POST`; también existe (~573-589) una prueba de que **Archivar sigue disponible si `/me` falla con 500** (contención). El plan debe preservar ambas conductas.

### 1.2 Gaps a cerrar

1. Cubrir **todos** los formularios con estado local y writes: Conocimiento (crear/editar/publicar/archivar), Configuración (borrador/publicar), Onboarding (borrador/FAQ/publicar) y evaluar Contenido legal.
2. Cerrar la ventana TOCTOU: no basta revalidar `/me` en el cliente.
3. Detectar cambios de sesión también en peticiones de lectura/polling para no mostrar datos del tenant B en una pestaña A.
4. Mostrar feedback claro (“Tu sesión cambió. Recarga la página para continuar.”), limpiar/bloquear estado obsoleto y no guardar.
5. No romper el flujo normal del mismo tenant/usuario en múltiples pestañas.
6. Mantener la contención de Conocimiento cuando el probe `/me` falla temporalmente (`meStatus=500`), sin abrir un bypass cross-tenant.

---

## 2. Objetivo y no-alcance

### Objetivo

Garantizar que una pestaña que cargó datos de una identidad de sesión `(tenantId, userId)` no pueda leer ni escribir bajo otra identidad tras un cambio de cookie/sesión, con feedback accesible y sin afectar el uso legítimo multi-pestaña del mismo tenant/usuario.

### No-alcance

- No cambiar el modelo de autenticación (JWT sigue siendo la fuente de verdad; no se agrega sesión en DB ni revocación global).
- No implementar `#79` (guard completo de Back/Forward) ni `#80` (política de auditoría).
- No cambiar permisos por rol ni la lógica de negocio de conocimiento/settings/onboarding.
- No convertir los headers de expectativa en un control de autorización para clientes maliciosos: el control de acceso sigue siendo el token firmado; el header es una precondición de consistencia de sesión para el dashboard. Se documenta explícitamente.
- No rediseñar UI ni añadir features de producto.

---

## 3. Estrategia elegida

**Defensa en dos capas: precondición server-side + frontera de sesión compartida en el dashboard.**

### 3.1 Capa 1 — Precondición server-side (autoritativa, cierra TOCTOU)

El dashboard envía en cada petición al proxy de backend dos headers con la identidad que la pestaña cree estar usando:

- `x-ab-expected-tenant: <tenantId>`
- `x-ab-expected-user: <userId>`

El proxy los reenvía a la API (solo esos dos headers, sin abrir forwarding arbitrario). El preHandler `authenticate` de la API (`apps/api/src/auth.ts`), después de verificar el Bearer token y antes de continuar:

- Si **ambos headers están ausentes**: comportamiento actual (compatibilidad con tests/clientes API directos).
- Si **solo uno** está presente: `400 { error: "invalid_session_precondition" }`.
- Si ambos están presentes y coinciden con `request.auth.tenantId` / `request.auth.userId`: continúa.
- Si ambos están presentes y alguno difiere: `409 { error: "session_changed", message: "Tu sesión cambió. Recarga la página para continuar." }`.

La comprobación aplica a **todos los métodos** (lecturas y escrituras) para que una pestaña obsoleta tampoco reciba datos del tenant B en polling/GET. El `409 session_changed` se distingue de otros `409` de negocio (conflicto de conocimiento, ventana de 24 h, etc.) por el código `error` explícito.

Ventajas:
- La comparación usa las claims del JWT ya verificado; no requiere migración ni consulta extra a DB.
- Cubre cualquier mutación futura del dashboard sin tener que recordar añadir checks por endpoint.
- Cierra la carrera entre la comprobación cliente de `/me` y el momento de la escritura.

### 3.2 Capa 2 — Frontera de sesión en el dashboard (UX + invalidación)

Nuevo `SessionGuardProvider` dentro de `AppShellProvider` en `apps/dashboard/app/(app)/layout.tsx`:

1. Captura la identidad inicial `(tenantId, userId)` cuando `useAppShell()` carga `/me` (la pestaña no adopta silenciosamente otra identidad si luego cambia la cookie).
2. Registra esa expectativa en un helper de módulo consumido por `lib/api.ts` para que **todas** las peticiones a `/api/backend/*` adjunten los headers de expectativa mientras exista identidad capturada.
3. Revalida `/me` de forma proactiva en `visibilitychange`, `focus` y `pageshow` (y opcionalmente en el primer evento de foco tras ocultarse). Si la identidad actual difiere de la esperada, marca la sesión como cambiada.
4. Escucha el evento `ab:session-changed` que emite `api()` cuando recibe `409 session_changed` (cualquier request, incluyendo polling o una escritura en vuelo).
5. Cuando la sesión se considera cambiada:
   - bloquea la UI de la app con un estado accesible (`role="alert"`) con el mensaje **“Tu sesión cambió. Recarga la página para continuar.”** y botón **“Recargar página”**;
   - oculta/desmonta los formularios para que ningún estado local obsoleto siga visible o editable;
   - evita que se sigan enviando writes;
   - limpia solo el borrador local de Conocimiento de la identidad antigua con `clearKnowledgeDraft(tenantId, userId)` (no `clearAllKnowledgeDrafts` para no borrar borradores de otras identidades/pestañas legítimas);
   - no adopta automáticamente la identidad B; obliga a recarga completa, que reinicia el shell con la sesión actual.
6. Las pantallas con writes llaman además a `verifySessionBeforeWrite()` antes de operar (si no hay identidad capturada, la escritura se bloquea con aviso; no se hace fallback inseguro):
   - hace `GET /me` (sin confiar en el `/me` cacheado del shell); adjunta los headers de expectativa, así que en la API real un mismatch puede volver como `409 session_changed`;
   - si la identidad devuelta difiere de la esperada (mock/E2E sin precondición server-side) o llega `409 session_changed` → sesión cambiada (bloqueo);
   - si el probe falla por red/5xx/AbortError (no `session_changed`), **no** se bloquea por sí solo: se deja que la precondición server-side sea la autoridad. Esto preserva la contención de `Archivar` cuando `/me` está caído (test existente) sin abrir un bypass: si la cookie es de B, el write lleva headers de A y la API responde `409 session_changed`.
7. Si la identidad inicial no pudo capturarse (p. ej. `/me` falló al arrancar), las lecturas siguen funcionando como hoy, pero las acciones de escritura quedan bloqueadas con aviso de verificación de sesión hasta que exista identidad; no se persiste draft bajo identidad nula.

### 3.3 Manejo de `api()` y errores

- `lib/api.ts` mantiene la expectativa activa solo en memoria de la pestaña (no en storage).
- Adjunta `x-ab-expected-tenant` y `x-ab-expected-user` en todas las peticiones cuando hay expectativa; no las adjunta en login/cambiar-password (esas páginas no usan el provider ni `api()`).
- Si la respuesta es `409` con `error === "session_changed"`:
  - emite `ab:session-changed` (evento de ventana) una sola vez de forma idempotente;
  - lanza `ApiError` para que los llamadores no confundan la respuesta con éxito.
- Otros `409` (p. ej. `knowledge item changed`, `outside_service_window`) siguen su flujo actual.

### 3.4 Matriz de pantallas/formularios

| Pantalla | Estado local | Writes | Tratamiento |
|---|---|---|---|
| Conocimiento (`knowledge-tab.tsx`) | form, items, gaps, draft `sessionStorage` | `POST/PATCH/DELETE /knowledge` (crear, editar, publicar, archivar) | Reemplazar guard ad-hoc por `useSessionGuard`; `verifySessionBeforeWrite()` en las 4 operaciones; bloqueo global; borrar draft de identidad antigua. |
| Configuración (`settings-editor.tsx`) | config, JSON, issues | `PUT /settings/draft`, `POST /settings/publish` | `verifySessionBeforeWrite()` en `save()`; bloqueo global; no guardar estado local. |
| Onboarding (`onboarding-wizard.tsx`) | config, FAQ, health, paso | `PUT /settings/draft`, `POST /knowledge`, `POST /settings/publish` | `verifySessionBeforeWrite()` en `saveDraft`, `createFaq`, `publishConfig`; bloqueo global; `try` key ya está namespaceado por tenant/user. |
| Contenido legal (`legal-editor.tsx`) | settings legales, documentos markdown | `PUT /platform/legal`, `POST /platform/legal/approve` | Evaluado: queda cubierto por headers globales + bloqueo global; añadir `verifySessionBeforeWrite()` en `save()`/`approve()` para feedback inmediato y consistencia. |
| Bandeja/Clientes/Hilo/Preview | drafts/estado de vista | acciones ID-scoped / preview | Protegidos automáticamente por headers globales + `409 session_changed` (no se añaden checks ad-hoc; sus IDs ya son tenant-scoped y devuelven 404 ante otro tenant). |

### 3.5 Comportamiento multi-pestaña legítimo

- Mismo `tenantId` + mismo `userId` en dos pestañas: `/me` devuelve la misma identidad y los headers coinciden; no hay bloqueo ni cambio de flujo.
- Mismo tenant, distinto usuario tras login en otra pestaña: la identidad esperada incluye `userId`, por lo que la pestaña vieja se considera sesión cambiada y se bloquea (evita mezclar ediciones de dos usuarios).
- Logout en otra pestaña: la siguiente petición de la pestaña vieja recibe `401`/redirección a login (flujo existente); si `/me` devuelve 401, `api()` ya redirige a login.

---

## 4. Archivos previstos

### Nuevos

- `apps/dashboard/lib/session-guard.ts` — tipos/constantes de expectativa, headers, helper `isSessionChangedError`, evento `ab:session-changed`.
- `apps/dashboard/components/session-guard-provider.tsx` — captura de identidad, revalidación proactiva, bloqueo global accesible, registro de expectativa para `lib/api.ts`, limpieza de draft de Conocimiento.
- `apps/dashboard/e2e/session-guard.spec.ts` — E2E de cambio de tenant/sesión, headers esperados, bloqueo y multi-pestaña same-tenant.
- `apps/api/test/session-precondition.test.ts` (o tests equivalentes en el suite de auth) — unit tests del preHandler con headers válidos/ausentes/parciales/mismatch y métodos GET/write; más al menos un test de ruta real con `app.inject`.
- `docs/planning/production-ready-v1/78-stale-forms.md` (este plan) y `docs/planning/production-ready-v1/adversarial-review.md`.

### Modificados

- `apps/dashboard/lib/api.ts` — expectativa activa, headers en peticiones, detección de `409 session_changed`.
- `apps/dashboard/app/(app)/layout.tsx` — envolver el shell con `SessionGuardProvider` dentro de `AppShellProvider`.
- `apps/dashboard/app/api/backend/[...path]/route.ts` — reenviar solo `x-ab-expected-tenant` y `x-ab-expected-user` si existen.
- `apps/api/src/auth.ts` — validar precondición de sesión/tenant en `authenticate` (todas las rutas autenticadas).
- `apps/dashboard/components/assistant/knowledge-tab.tsx` — usar guard compartido; cubrir archivar; eliminar lógica duplicada de refs/visibility; bloquear estado obsoleto.
- `apps/dashboard/components/assistant/settings-editor.tsx` — usar guard en `save()` y bloqueo global.
- `apps/dashboard/components/assistant/onboarding-wizard.tsx` — usar guard en `saveDraft()`, `createFaq()`, `publishConfig()` y bloqueo global.
- `apps/dashboard/app/(app)/settings/legal/legal-editor.tsx` — usar `verifySessionBeforeWrite()` en `save()`/`approve()` (el resto lo cubre el provider global).
- `apps/dashboard/README.md` (o doc de arquitectura correspondiente) — documentar cookie httpOnly, headers de expectativa y bloqueo por cambio de sesión; aclarar que no sustituyen autorización.
- `apps/dashboard/e2e/assistant.spec.ts` y/o `onboarding.spec.ts` — ajustar/agregar cobertura si el bloqueo global cambia el DOM esperado, preservando los tests existentes de stale-tab y `meStatus=500` al archivar.

---

## 5. Tests y evidencia rojo→verde

### API (unit/integración)

- `authenticate` con headers ausentes → permite (compatibilidad).
- headers completos y coincidentes con `tenantId`/`userId` del JWT → permite.
- mismatch de tenant → `409 session_changed`; mismatch de userId → `409 session_changed`.
- solo un header presente → `400 invalid_session_precondition`.
- GET y métodos de escritura con mismatch → `409 session_changed` (sin ejecutar handler).
- Ruta real (`POST /api/knowledge` o `PUT /api/settings/draft`) con token de tenant B y headers de tenant A → `409` y **sin escritura** en DB; con headers de B → 2xx.
- Evidencia rojo→verde: introducir temporalmente un mismatch o quitar la comprobación y ver fallar el test; restaurar.

### Dashboard E2E (`session-guard.spec.ts`)

1. **Conocimiento (gap prefill → cambio de tenant):** abrir A, usar gap para precargar; cambiar `/me` a B; intentar Guardar/Publicar/Archivar → no hay `POST/PATCH/DELETE` posteriores al cambio; aparece alerta “Tu sesión cambió…”; formulario obsoleto bloqueado; draft A no se persiste como B.
2. **Configuración:** editar nombre/tono; cambiar `/me` a B; intentar Guardar borrador/Publicar → sin `PUT/POST`; alerta/bloqueo.
3. **Onboarding:** editar negocio/crear FAQ; cambiar `/me` a B; intentar guardar borrador/agregar pregunta/publicar → sin writes; alerta/bloqueo.
4. **Detección proactiva:** disparar `visibilitychange`/`focus` con `/me` cambiado → aparece el bloqueo antes de cualquier write.
5. **Headers de expectativa:** el mock de backend captura headers de una mutación y verifica `x-ab-expected-tenant`/`x-ab-expected-user` con la identidad original.
6. **Mismo tenant/usuario multi-pestaña:** dos páginas en el mismo contexto; ambas cargan y guardan sin falso bloqueo (o guardan secuencialmente sin `session_changed`).
7. **Regresión de contención:** preservar el test existente de Archivar cuando `/me` devuelve 500 (sin bloqueo indebido si los headers siguen coincidiendo con el token actual).

### Gate

- `pnpm --filter @ab/dashboard typecheck`
- `pnpm --filter @ab/api typecheck`
- ESLint sobre archivos modificados
- tests unitarios/integración de API focalizados
- E2E focalizado/CI completa (`pnpm verify` en CI es la autoridad)

---

## 6. Criterios de aceptación → evidencia

| Criterio del issue | Cómo se cumple |
|---|---|
| Una pestaña con datos de A no puede guardar cambios en B tras cambio de sesión | Headers de expectativa + precondición server-side 409; `verifySessionBeforeWrite` + bloqueo cliente; E2E de Conocimiento/Configuración/Onboarding. |
| Feedback claro y datos obsoletos se limpian o bloquean antes de escribir | `SessionGuardProvider` bloquea la app con alerta accesible y botón Recargar; oculta/desmonta formularios; limpia draft de Conocimiento; no adopta B. |
| No se afecta flujo normal del mismo tenant en múltiples pestañas | Identidad esperada = misma `(tenantId,userId)`; test multi-pestaña same-tenant; validación de headers coincidentes en API. |
| Tests cubren cambio de sesión/tenant y CI verde | Tests API + E2E nuevos; preservación de tests existentes de stale-tab y archivar con `/me` 500; CI full gate. |

---

## 7. Riesgos y mitigaciones

- **Bloqueo falso positivo en multi-pestaña del mismo tenant:** la identidad incluye `tenantId` + `userId`; mismo usuario no dispara mismatch; test E2E explícito.
- **Pestaña vieja con datos sensibles visibles antes de bloqueo:** el bloqueo se dispara en cuanto llega un 409 de cualquier request o al revalidar foco/visibilidad; el provider oculta los formularios y no permite writes. No se puede garantizar detección instantánea sin polling/SSE, pero la siguiente interacción/petición queda bloqueada y el servidor nunca acepta una escritura con headers de A sobre token B.
- **Caída de `/me`:** la revalidación proactiva falla silenciosamente sin bloquear; las escrituras siguen protegidas por headers server-side. Si el fallo es de red y la cookie cambió, el write devuelve 409; si `/me` falla pero el token sigue siendo A, Archivar sigue disponible (contención preservada).
- **Confusión con otros 409:** se usa `error: "session_changed"` exacto y helper dedicado; conflictos de conocimiento/ventana 24h no disparan bloqueo global.
- **Cliente API external sin headers:** compatible (headers opcionales), documentado como mecanismo de consistencia del dashboard, no como autorización.
- **Doble guard (cliente + server):** el cliente da UX y el server cierra la carrera; se refactoriza KnowledgeTab para no mantener dos implementaciones divergentes.
- **Pérdida de cambios locales al bloquear:** aceptada por seguridad; el usuario ve un mensaje claro y debe recargar; no se intenta guardar estado obsoleto automáticamente.

---

## 8. Notas de implementación y compatibilidad

- No hay migración de DB ni cambios de formato de configuración.
- Los headers son aditivos y opcionales; los tests de API existentes que no los envían siguen funcionando.
- La respuesta `409 session_changed` es compatible con `ApiError`/`messageFromBody`; el dashboard la intercepta por `error`.
- Mantener `prefers-reduced-motion`, roles/alertas y estilos del sistema (`ErrorState`/botón `btn-secondary`) para el bloqueo.
- Antes de cada push: actualizar `adversarial-review.md` y disposiciones.
