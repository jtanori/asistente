# Adversarial review — Plan #78 (formularios obsoletos al cambiar tenant/sesión)

**Plan revisado:** `docs/planning/production-ready-v1/78-stale-forms.md`  
**Fecha:** 2026-12-24  
**Tipo:** revisión adversarial del plan antes de implementar (alcance, seguridad/aislamiento, edge cases, tests, compatibilidad).  
**Veredicto:** **Aprobado para implementación tras incorporar las correcciones de este documento** (todas las findings críticas/mayores quedaron resueltas en el plan; no hay bloqueantes abiertos).

---

## Findings y disposiciones

| ID | Severidad | Finding | Disposición | Cambio en el plan |
|---|---|---|---|---|
| X-78-1 | **Major** | Revalidar `/me` en cliente y luego escribir deja una ventana TOCTOU: la cookie puede cambiar entre la comprobación y el write. | **Fixed** | Se añade precondición server-side con headers `x-ab-expected-tenant`/`x-ab-expected-user` comparados contra las claims del JWT en `authenticate`; el cliente además revalida. La API es la autoridad final. |
| X-78-2 | **Major** | Si una pestaña A queda abierta y el polling/GET usa la cookie B, podría mostrar datos de B en la UI de A aunque no escriba. | **Fixed** | `api()` adjunta expectativa en **todas** las peticiones (GET y writes); `authenticate` valida la precondición en cualquier método cuando los headers están presentes; un `409 session_changed` dispara el bloqueo global antes de renderizar datos de B. |
| X-78-3 | **Major** | Hacer que `verifySessionBeforeWrite()` bloquee ante cualquier fallo de `/me` rompería el test existente de contención: Archivar debe seguir disponible si `/me` devuelve 500. | **Fixed** | Se distingue mismatch definitivo (`/me` devuelve otra identidad o `409 session_changed`) de fallo de probe (red/5xx/abort). Ante fallo de probe no se bloquea por sí solo; el write sigue llevando headers de A y la API lo rechaza con `409` si la cookie es de B, pero lo permite si la sesión sigue siendo A. |
| X-78-4 | **Major** | Si la identidad inicial no se capturó (p. ej. `/me` falló al arrancar), `api()` omitiría headers y un write stale podría pasar sin precondición. | **Fixed** | Las escrituras del dashboard requieren identidad capturada; sin identidad se bloquean con aviso de verificación. Las lecturas siguen funcionando como hoy (preserva el fallback de Bandeja cuando `/me` falla). |
| X-78-5 | **Minor** | Estado de expectativa en módulo podría quedar desactualizado o filtrarse entre reloads/identidades. | **Fixed** | El provider fija la expectativa al capturar la identidad y la limpia al desmontar; durante el bloqueo mantiene la identidad antigua solo para seguir rechazando writes. Un reload crea un contexto JS nuevo y captura la identidad actual. |
| X-78-6 | **Minor** | El proxy podría reenviar headers arbitrarios del cliente a la API. | **Fixed** | El proxy reenvía únicamente `x-ab-expected-tenant` y `x-ab-expected-user` (whitelist), además de `authorization`/`content-type` ya existentes. |
| X-78-7 | **Minor** | Tratar cualquier `409` como cambio de sesión dispararía bloqueos indebidos por conflictos de conocimiento o ventana de 24 h. | **Fixed** | El bloqueo global solo se activa con `409` y `body.error === "session_changed"`; el resto de `409` conserva su flujo y mensajes actuales. |
| X-78-8 | **Minor** | “Mismo tenant en varias pestañas” puede incluir dos usuarios distintos; comparar solo tenant permitiría mezclar ediciones de usuarios distintos. | **Fixed** | La expectativa incluye `tenantId` + `userId`; mismo tenant y mismo usuario en multi-pestaña sigue permitido; distinto usuario en el mismo tenant se trata como sesión cambiada (deseado). |
| X-78-9 | **Minor** | Al bloquear toda la app se desmontan formularios y se pierden cambios locales; `UnsavedChangesProvider` deja de estar disponible. | **Accepted / documented** | Es el trade-off de seguridad elegido: no se guarda estado obsoleto; se muestra `role="alert"` con “Tu sesión cambió. Recarga la página para continuar.” y botón Recargar. Se documenta en riesgos del plan. |
| X-78-10 | **Minor** | Los mocks E2E no validan los headers server-side, así que un test E2E de UI no probaría la precondición de API. | **Fixed** | Cobertura en dos niveles: unit/integración API del preHandler y ruta real; E2E del dashboard verificando que se envían los headers y que un mismatch de `/me` bloquea la UI. |
| X-78-11 | **Minor** | Limpiar drafts con `clearAllKnowledgeDrafts()` borraría borradores de otras identidades/pestañas legítimas. | **Fixed** | Limpiar solo la clave de la identidad antigua con `clearKnowledgeDraft(tenantId, userId)`. |
| X-78-12 | **Minor** | El listener de `visibilitychange`/`focus` puede dispararse antes de capturar identidad o durante un unmount, generando errores/ruido. | **Fixed** | Si no hay identidad esperada se omite la revalidación proactiva; `AbortError`/fallo de probe no bloquea; el marcado de sesión cambiada es idempotente. |
| X-78-13 | **Minor** | Orden de comprobaciones en `authenticate`: un token con `mustChangePassword` no debe confundirse con sesión cambiada. | **Fixed** | Orden definido: token → `mustChangePassword` (403) → precondición de sesión → handler. |
| X-78-14 | **Minor** | Un `/me` de verificación con headers de A puede devolver `409` en la API real, mientras que el mock E2E devuelve cuerpo con usuario B; el cliente debe manejar ambos. | **Fixed** | `verifySessionBeforeWrite()` trata como mismatch tanto una identidad distinta en el body como un `409 session_changed`; el provider escucha además el evento global. |
| X-78-15 | **Minor** | Los headers incluyen `tenantId`/`userId`; ¿son sensibles o generan riesgo en logs? | **Rejected (no issue)** | Son identificadores internos, no secretos; no se agregan a logs nuevos. La autorización sigue siendo exclusivamente el Bearer token firmado. |
| X-78-16 | **Minor** | Headers opcionales permiten que un cliente API externo los omita. | **Rejected (threat model)** | El mecanismo protege a la pestaña obsoleta del dashboard, no sustituye autorización; un cliente con token válido de B ya puede escribir en B legítimamente. Se documenta y el dashboard siempre los envía. |
| X-78-17 | **Minor** | ¿Cubrir también Contenido legal u otras mutaciones? | **Fixed** | `api()` adjunta headers globalmente y el provider bloquea la app, por lo que Legal/Bandeja/Clientes/Preview quedan cubiertos automáticamente; además LegalEditor llama `verifySessionBeforeWrite()` en save/approve para feedback inmediato. |

---

## Revisión por dimensiones

### 1. Alcance
- El plan se mantiene en #78: guard de sesión/tenant + precondición de consistencia; no implementa #79 (Back/Forward) ni #80 (auditoría).
- Toca `apps/dashboard` y `apps/api` de forma mínima y transversal; no cambia schema, contratos de negocio ni roles.
- Se evaluaron otros formularios/mutaciones; se documenta su tratamiento.

### 2. Seguridad / aislamiento
- El write stale queda bloqueado por el servidor aunque el cliente falle o la comprobación cliente esté desactualizada (TOCTOU cerrado).
- La autorización sigue siendo el token JWT; los headers solo añaden una precondición de consistencia. No se confía en headers para autenticar.
- El proxy reenvía solo la whitelist de headers.
- El bloqueo global oculta datos obsoletos y evita escrituras; no se adopta la identidad nueva hasta recargar.
- Sin logs nuevos con contenido de usuario ni secretos.

### 3. Edge cases
- Mismo tenant/usuario en dos pestañas: sin falsos positivos.
- Mismo tenant/distinto usuario: bloqueo esperado.
- `/me` 500/red caída: no bloqueo indebido de contención; write protegido por headers server-side.
- `/me` 401/logout: flujo existente de redirección a login.
- Polling/GET stale: bloqueo por `409 session_changed` antes de pintar datos de B.
- Fast path y preview: cubiertos por headers globales.
- Sin identidad capturada: escrituras bloqueadas; lecturas no se rompen.
- Otros `409`: no se confunden con sesión cambiada.

### 4. Tests
- Unit/integración API para headers ausentes/parciales/válidos/mismatch, GET y write, ruta real sin escritura.
- E2E para Conocimiento (incluido Archivar), Configuración y Onboarding, detección proactiva, headers enviados y multi-pestaña same-tenant.
- Regresiones explícitas: stale-tab de Conocimiento y Archivar con `/me` 500.
- Evidencia rojo→verde para la precondición server-side y para el bloqueo cliente.

### 5. Documentación / compatibilidad
- No hay migración de DB; headers aditivos y opcionales para clientes existentes.
- Se actualiza documentación de sesión/API del dashboard y se registra que el header no es mecanismo de autorización.
- Se mantienen estilos/componentes existentes (`ErrorState`, botones, `role="alert"`, reduced motion).

### 6. Riesgos residuales
- La detección proactiva depende de foco/visibilidad y de la siguiente petición; una pestaña oculta podría mostrar datos ya renderizados hasta el siguiente evento, pero no podrá leer/escribir nueva información ni persistir cambios tras el cambio de sesión.
- Cambios locales no guardados se pierden al bloquear; aceptado por seguridad y comunicado en el aviso de recarga.

---

## Conclusión de la revisión

El plan cubre los criterios de aceptación de #78 y cierra el hueco TOCTOU con una precondición server-side, manteniendo la contención existente de Conocimiento y el flujo multi-pestaña del mismo tenant/usuario. **Listo para implementación** una vez el maintainer dé el visto bueno al plan.
