# #67 — Onboarding guiado del asistente (setup en 7 pasos)

## Objetivo y alcance

Ofrecer un wizard/checklist opcional y reanudable de puesta en marcha en 7
pasos que permita a un negocio configurar y publicar su asistente sin editar
JSON, reutilizando settings/knowledge/health/preview existentes. El progreso se
deriva del estado real (sin tabla nueva si es posible); no bloquea a tenants
existentes ni cambia el shell de 2 destinos.

## Dependencias y no-alcance

- Depende de #24 (Asistente), #25 (form/modelo de config), #66 (preview) y #69
  (health/canal).
- No añade esquema/migración; no crea endpoints nuevos salvo que se demuestre
  imprescindible (no debería).
- No implementa self-serve Meta embedded signup ni gestión de canales: el
  aprovisionamiento de `tenantChannels` sigue siendo operativo/backend. El paso
  5 muestra estado real de #69 y explica qué hacer si falta canal.
- No implementa contenido vertical por giro, pagos ni planes.
- No convierte el onboarding en obligatorio: no redirigir por middleware ni
  bloquear Bandeja/Asistente; es accesible desde Asistente/Resumen y ruta
  propia.

## Ruta y entrada

- Ruta `/asistente/onboarding` (subruta del shell; nav marca Asistente). Query
  opcional `?step=1..7` para reanudar en un paso concreto; sin `step`, calcular
  primer paso no completado.
- Entrada:
  - tarjeta/banner **Puesta en marcha** en Resumen (`/asistente?tab=resumen`)
    con progreso X/7 y CTA “Continuar puesta en marcha” cuando hay pasos
    incompletos; si todo completo, tarjeta discreta “Puesta en marcha
    completada” con enlace a revisar;
  - enlace discreto en Configuración “Volver a la puesta en marcha” (opcional).
- Wizard desktop: columna de pasos (stepper vertical) + panel del paso activo;
  móvil: lista de pasos colapsada/stepper horizontal con scroll accesible +
  panel activo; botones Atrás/Siguiente/Guardar y salir; sin overflow
  horizontal.

## Derivación de progreso (sin esquema nuevo)

Cargar en paralelo (a través de API existente):

- `GET /api/me` (tenant/name),
- `GET /api/settings` (`published`, `publishedVersion`, `draft`,
  `draftVersion`),
- `GET /api/knowledge` (no archivados; derivar published/draft),
- `GET /api/dashboard/health` (#69),
- preferencias de sesión del navegador para “Try” (ver paso 6).

Cada paso tiene condición `complete` y `status` (`complete|pending|attention`):

1. **Conoce a tu asistente (Meet)**
   - Edita y guarda borrador de: `business.name`, `business.timezone`,
     `business.languages`, `business.defaultLanguage`.
   - Completo si el config efectivo (draft si existe, si no published) valida
     `validateDraftConfig` para esos campos (nombre no vacío, ≥1 idioma,
     default incluido). Con config seed válida aparece completo (smart default).
2. **Enséñale (Teach)**
   - Muestra cuántas preguntas publicadas/borrador existen; permite crear una
     FAQ mínima (locale/categoría/pregunta/respuesta) con `POST /knowledge`
     usando el mismo formulario/helper de #24; enlace a Conocimiento para CRUD
     completo.
   - Completo si existe al menos 1 knowledge item con `status="published"`.
     Si solo hay drafts, estado `attention` “Tienes borradores sin publicar”
     con enlace a Conocimiento; allí #24 expone la acción **Publicar** para
     filas draft (`PATCH /knowledge/:id {status:"published"}`). No inventar
     endpoint.
3. **Cómo se comunica (Communicate)**
   - Edita `assistant.tone`, `assistant.fallback`, `assistant.autoReplyEnabled`,
     `assistant.maxReplyLength` (y opcionalmente `enabled`).
   - Completo si config efectivo tiene esos campos válidos (siempre tras
     guardar/seed); mostrar resumen en lenguaje amigable.
4. **Qué puede hacer (Capabilities)**
   - Edita `modules.*`, `lead.requiredFields`, `handoff.enabled`,
     `handoff.businessHoursOnly`, `handoff.notifyWebhookUrl` y
     `notifications.ownerAlerts` (campos mínimos; puede reutilizar secciones de
     #25 o componentes compartidos). Explica reglas de publicación sin jerga.
   - Completo si config efectivo pasa `validateDraftConfig` para estos campos
     (los defaults/seed suelen estar completos); si hay draft con reglas de
     publish pendientes, marcar `attention` “Revisa antes de publicar”.
5. **Conecta WhatsApp (Connect WhatsApp)**
   - Muestra estado de `health.whatsapp`: `configured`/`active`; si activo:
     “WhatsApp conectado”; si falta/inactivo: explicar que la conexión del
     canal la configura el equipo/soporte de Wasistant (no hay endpoint de
     conexión self-serve) y mostrar botón **Reintentar** (refresca health).
   - Completo si `health.whatsapp.active === true`. No permitir marcar como
     completo manualmente; no fingir conexión.
6. **Pruébalo (Try)**
   - Integra `PreviewTab`/`assistant-preview` (#66) embebido o enlace a
     `/asistente?tab=probar`; permite enviar al menos una pregunta y ver
     respuesta.
   - Completo cuando el usuario completó al menos una prueba exitosa en esta
     sesión de navegador; persistir solo en `sessionStorage` con clave por
     `tenantId` (p. ej. `onboarding.try.<tenantId> = "1"`), no en DB.
     `sessionStorage` puede lanzar en modo privado/cuota: envolver en
     try/catch y caer a estado en memoria sin romper el paso.
     Si no se puede/está vacío, estado `pending` con “Probar ahora” (paso
     recomendado; no bloquea publicación, pero se muestra como pendiente hasta
     probar). Al recargar en la misma pestaña se conserva; en otro navegador
     puede aparecer pendiente de nuevo (documentado: progreso real de
     configuración es persistente; “Try” es señal de sesión).
7. **Publicar (Go live)**
   - Resumen de cambios: versión publicada vs borrador guardado; lista de
     diferencias legibles si es posible o al menos “Hay cambios en borrador
     sin publicar” / “Sin cambios pendientes”.
   - Botón **Publicar configuración** → `POST /settings/publish` con el config
     efectivo (draft si existe, si no published); antes de enviar validar
     localmente/publicar reglas conocidas y mapear issues; si 422 mostrar
     errores por sección/paso con enlaces para corregir (incluyendo handoff/
     ownerAlerts). Si no hay config ni draft → mensaje para completar pasos
     anteriores.
   - Al publicar con éxito: recargar settings/health; mostrar confirmación
     “Tu asistente está publicado” + enlace a Bandeja y/o Probar; `role=status`.
   - Completo si existe `published` válido **y** no hay `draft` pendiente
     (`draftVersion === null`), o si el usuario acaba de publicar y no quedan
     cambios. Un tenant con config publicada seed y sin draft verá el paso ya
     completo (onboarding opcional).
   - “Go live” no exige que los pasos 1–6 estén todos completos para permitir
     publicar si config válido; mostrar advertencias de pasos pendientes
     (p. ej. Teach sin FAQ, WhatsApp inactivo) pero no fingir que todo está
     listo. Para cumplir el flujo ideal, el CTA final sugiere completar
     pendientes; si publica con pendientes, el resultado debe reflejar
     `attention` en pasos abiertos.

`progress = { completed, total: 7, steps: [...] }`.

## Guardado y navegación entre pasos

- Cada paso con edición de config usa helpers de `config-model.ts` (#25):
  - cargar config efectiva al entrar;
  - editar campos locales;
  - **Guardar borrador** (`PUT /settings/draft`) para persistir sin publicar;
    el botón “Siguiente” en pasos de config intenta guardar borrador primero
  (si falla validación, muestra errores y no avanza);
  - pasos sin edición (Connect/Try/Go live) solo leen/refresh.
- Cambios sin guardar: usar el `UnsavedChangesProvider` compartido
  (`00-foundation.md`):
  - en pasos de config, “Siguiente”/“Atrás” intentan guardar borrador si hay
    cambios; si falla validación/red, no avanzar y mostrar errores;
  - al intentar abandonar el wizard (link del shell, tab Asistente, logout,
    cerrar/recargar pestaña) con dirty, mostrar confirmación accesible
    **Seguir editando** / **Descartar y salir** (y **Guardar borrador y salir**
    si aplica); `beforeunload` para recarga/cierre;
  - mantener un solo estado de config en el wizard para no perder cambios
    entre pasos 1/3/4.
- Navegación por stepper permite saltar a pasos completados o actuales; no
  bloquear saltos (onboarding opcional) pero indicar pendientes.
- Reanudar: al abrir `/asistente/onboarding`, refrescar datos reales y
  seleccionar `?step` si es válido; si no, primer paso `pending`/`attention`;
  si todos completos, mostrar resumen “Todo listo”.
- Errores de carga/guardado/publicación: `role=alert`, mensajes claros,
  reintento; no avanzar si falla guardado. Mientras pending deshabilitar
  acciones del paso.

## Reutilización y archivos

Nuevos:

- `apps/dashboard/app/(app)/asistente/onboarding/page.tsx` + componente client
  `onboarding-wizard.tsx`.
- `apps/dashboard/components/assistant/onboarding-steps/*` (Meet, Teach,
  Communicate, Capabilities, Connect, Try, GoLive) o un componente por paso.
- `apps/dashboard/lib/onboarding-progress.ts` — funciones puras
  `deriveOnboardingSteps({settings, knowledge, health, tryDone})` y
  `nextIncompleteStep(...)` testeables vía E2E o unit si se añade runner; al
  menos puro y cubierto indirectamente.
- `apps/dashboard/e2e/onboarding.spec.ts`.

Modificados:

- `apps/dashboard/components/assistant/summary-tab.tsx` — tarjeta/banner de
  progreso con CTA.
- `apps/dashboard/components/assistant/preview-tab.tsx` (#66) — reutilizable
  embebido o callback `onPreviewSuccess` para marcar Try; si se embebe, evitar
  doble cabecera/aviso.
- `apps/dashboard/components/assistant/knowledge-tab.tsx` (#24) — si se extrae
  `KnowledgeForm` reutilizable para Teach (o se usa un mini-form con mismo
  endpoint/validación).
- `apps/dashboard/app/globals.css` — stepper, layout wizard.
- `apps/dashboard/lib/config-model.ts` (#25) — sin cambios de contrato, solo
  consumo.

## Pruebas y evidencia

E2E con mocks completos (sin DB):

- Nuevo tenant mock: settings sin draft/publicado o seed válido, knowledge
  vacío, health canal activo → stepper muestra progreso correcto; completar
  pasos:
  - Meet guarda `PUT settings/draft` con business/languages;
  - Teach crea FAQ `POST knowledge`; estado cambia a completo al recargar
    knowledge (mock actualizado);
  - Communicate/Capabilities guardan draft y preservan campos de otros pasos;
  - Connect: health activo → completo; health inactivo → attention con
    explicación y reintento; no permite forzar completo;
  - Try: usar preview mock exitoso marca paso completo; persiste en
    `sessionStorage` al navegar/recargar en misma pestaña; “Nueva prueba” no
    borra el hito de sesión;
  - Go live: con draft, publicar hace `POST settings/publish`; éxito muestra
    confirmación y recarga settings (mock draft null published vN) → paso
    completo; error 422 de publish muestra issues accesibles y permite volver
    al paso correspondiente.
- Reanudación: recargar `/asistente/onboarding?step=4` mantiene paso; sin step
  abre primer incompleto; tenant con todo completo muestra “Todo listo”.
- Errores de guardado/carga: no avanza, muestra `role=alert`, reintento.
- Dirty guard: con cambios sin guardar, intentar salir a Bandeja/Asistente
  muestra diálogo; **Seguir editando** conserva valores; **Descartar y salir**
  navega; **Guardar borrador y salir** persiste draft y navega; `beforeunload`
  está registrado; sin dirty no hay diálogo.
- Resumen muestra progreso X/7 y CTA correcto; no es obligatorio (Bandeja sigue
  accesible).
- Teclado/foco/aria y móvil 375px sin overflow.
- Gate `pnpm verify`; probar que test de derivación falla si se cambia una
  condición antes del fix.

## Riesgos y mitigaciones

- **Sin API de conexión WhatsApp:** no simular conexión; mostrar estado real y
  explicar el proceso operativo. Para E2E se mockea health activo.
- **Progreso de “Try” no persistente:** `sessionStorage` por tenant y
  documentar; no bloquea publicación ni finge estado en DB.
- **Duplicación de formularios:** reutilizar helpers/secciones de #25; si se
  duplican labels, centralizar en `config-model`/componentes para evitar
  divergencias.
- **Publicar con pasos pendientes:** permitirlo si config válido, pero mostrar
  advertencias y no marcar pasos como completos artificialmente.
- **Drafts de conocimiento:** Teach se completa solo con publicado; depende de
  la acción **Publicar** añadida en Conocimiento (#24) sobre
  `PATCH /knowledge/:id {status:"published"}` (soportado por API; sin endpoint
  nuevo). Coordinar #24/#67 y cubrir con E2E que un draft se puede publicar.
- **Dirty state entre pasos:** guardar borrador al avanzar o bloquear con
  aviso; evitar perder cambios.
