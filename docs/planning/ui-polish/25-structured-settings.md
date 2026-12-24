# #25 — Editor estructurado de configuración

## Objetivo y alcance

Sustituir el JSON crudo como UI principal de `/asistente?tab=configuracion`
por formularios estructurados con lenguaje de negocio, validación inline,
borrador/publicar explícitos y un modo **JSON avanzado** colapsable
sincronizado. Sin cambios de esquema/API de configuración.

## Estado actual (re-auditado 2026-12-24)

- #24 ya está implementado (#77): `AssistantScreen` tiene tabs
  `resumen|conocimiento|configuracion` (con `parseTab` y `GuardedLink`), y
  `settings-tab.tsx` muestra 5 checkboxes + un textarea JSON como editor
  principal (239 líneas), con guardar borrador/publicar, GET/PUT/POST reales y
  errores `issuesFromBody`.
- `lib/api.ts` ya tiene `ApiError`, `issuesFromBody`, `messageFromBody` y
  `signal`; `UnsavedChangesProvider`/`useUnsavedChangesGuard`/`GuardedLink` ya
  existen (#24/#77), pero el diálogo actual solo ofrece **Seguir editando** /
  **Descartar y salir** (ver extensión requerida en `00-foundation.md`).
- El enlace “Contenido legal” ya aparece para `user.platformRole` (tipos
  `admin|legal|null`); `/settings/legal` sigue fuera de esta pestaña.
- `e2e/assistant.spec.ts` tiene un test legacy de edición JSON que debe
  reemplazarse/ampliarse al formulario estructurado conservando cobertura del
  modo JSON avanzado.
- `formatDateTime` sigue con zona fija `America/Hermosillo`; #72 es follow-up.

## Dependencias y no-alcance

- Depende de #24 (implementado en #77; `settings-tab.tsx` aislado dentro de
  `/asistente`).
- Usa `GET /settings`, `PUT /settings/draft`, `POST /settings/publish` tal
  como existen (`PUT` devuelve `{ok, version}`; `POST` publica y reemplaza
  todas las filas de versiones por diseño actual).
- No implementa preview (#66) ni onboarding guiado (#67); solo enlaza con
  “Probar”/guarda borrador antes de navegar según el guard.
- No añade campos al `tenantConfigSchema`, no cambia validaciones del API
  salvo que se demuestre imprescindible (evitarlo).
- No cambia el editor de contenido legal (`/settings/legal`); no lo mezcla en
  esta pestaña.

## Modelo de datos y helpers

Crear `apps/dashboard/lib/config-model.ts` (sin dependencia nueva de
`@ab/config` en dashboard; el servidor sigue siendo la autoridad de
validación):

- Tipo `TenantConfig` espejo de `packages/config/src/schema.ts`:
  - `schemaVersion: 1`
  - `retentionDays` (7–3650, default 90)
  - `business`: `name` (requerido), `timezone` (string no vacío, default
    `America/Hermosillo`), `languages` (`es`/`en` al menos uno),
    `defaultLanguage` (`es`/`en` debe estar en languages)
  - `assistant`: `enabled`, `tone` (`friendly|formal|concise`),
    `fallback` (`human_handoff|polite_decline`), `autoReplyEnabled`,
    `maxReplyLength` (100–4000, default 900)
  - `modules`: `faq`, `leadCapture`, `humanHandoff`, `vacationRental`,
    `tours`, `restaurant`
  - `lead`: `requiredFields` subset de `name|service|date|partySize`
  - `handoff`: `enabled`, `businessHoursOnly`, `notifyWebhookUrl?`
  - `notifications`: `leadWebhookUrl?`, `alertWebhookUrl?`, `ownerAlerts?`
    (`enabled`, `phone?` E.164 regex, `templateName?`, `templateLanguage?`
    regex `^(?:es|en)(?:_[A-Z]{2})?$`).
- Helpers puros:
  - `normalizeLoadedConfig(raw)`: completa defaults para renderizar el form
    sin mutar el config guardado; normaliza strings vacíos de URLs opcionales a
    `undefined`/omite en el payload; preserva `schemaVersion` y campos
    desconocidos que envíe el servidor para no perder datos al guardar (el
    schema server los descarta al validar, pero el JSON avanzado debe reflejar
    el contrato actual).
  - `buildPayload(config)`: elimina strings vacíos en campos opcionales para
    no fallar `z.string().url().optional()`; convierte números de inputs a
    number; fuerza `schemaVersion: 1`.
  - `validateClient(config)` / `mapServerIssues(issues)`: validación local
    básica para UX (nombre, languages ≥1, defaultLanguage en languages,
    rangos numéricos, URLs no vacías válidas, reglas de publicar si se intenta
    publicar) y mapeo de `{path,message}` del API a campos/fieldset; **no**
    sustituye la validación server, solo reduce ida y vuelta y mejora
    mensajes. Reglas de `validatePublishConfig` documentadas en UI:
    `handoff.enabled` requiere `modules.humanHandoff` y
    `handoff.notifyWebhookUrl`; `assistant.fallback=human_handoff` requiere
    `handoff.enabled`; `ownerAlerts.enabled` requiere phone/templateName/
    templateLanguage.
  - `configToJson(config)` y `parseJson(text)` para el modo avanzado.

## UI estructurada

Secciones/fieldsets con leyenda y texto de ayuda orientado a resultados:

1. **Tu negocio** (`business` + retención)
   - Nombre del negocio (input required).
   - Zona horaria (input texto con default, ayuda `Ej. America/Hermosillo`; no
     introducir selector nuevo sin catálogo).
   - Idiomas disponibles (checkboxes Español/Inglés; al menos uno).
   - Idioma por defecto (select limitado a los idiomas marcados; si se
     desmarca el actual, ajustar o mostrar error inline).
   - Días de retención (`input type=number` 7–3650; ayuda de privacidad).
2. **Cómo responde** (`assistant`)
   - Toggles: asistente responde (`assistant.enabled`), respuestas
     automáticas (`assistant.autoReplyEnabled`).
   - Tono: select `Amigable / Formal / Conciso`.
   - Si no sabe responder (`fallback`): `Pasar a una persona
     (human_handoff)` / `Rechazo cortés (polite_decline)`.
   - Largo máximo de respuesta (`number` 100–4000).
3. **Qué puede hacer** (`modules` + `lead`)
   - Checkboxes con labels de negocio: Preguntas frecuentes (`faq`), Capturar
     clientes (`leadCapture`), Traspaso a persona (`humanHandoff`), Renta
     vacacional (`vacationRental`), Tours (`tours`), Restaurante
     (`restaurant`).
   - Campos obligatorios de cliente (`lead.requiredFields`): checkboxes
     Nombre/Servicio/Fecha/Personas.
4. **Traspaso a una persona** (`handoff`)
   - Toggle `handoff.enabled`; toggle `businessHoursOnly`.
   - URL de webhook de handoff (input URL; opcional si deshabilitado; helper
     “Se requiere si el traspaso está activo y al publicar”).
   - Mostrar relación con módulo `humanHandoff`/fallback y errores de publish
     mapeados aquí.
5. **Avisos y webhooks** (`notifications`)
   - URLs opcionales `leadWebhookUrl`, `alertWebhookUrl`.
   - Subsección **Avisos por WhatsApp al dueño** (`ownerAlerts`):
     enable, teléfono E.164 (`+...`), nombre de plantilla Meta,
     idioma de plantilla (`es`, `en`, `es_MX`, `en_US`...). Ayuda clara de
     que al publicar con enable activo los tres campos son obligatorios.
6. **Opciones avanzadas — JSON** (`<details>` colapsable)
   - Textarea con `JSON.stringify(config, null, 2)`; spellCheck false.
   - Edición JSON: on change actualiza texto; si parsea JSON y es objeto,
     actualiza `config` (fuente de verdad) y limpia error de sintaxis; si no
     parsea, marca error inline, no sobreescribe `config` y bloquea
     guardar/publicar hasta corregir.
   - Mientras el JSON tenga error de sintaxis, **deshabilitar los campos del
     formulario estructurado** y mostrar aviso “Corrige el JSON o descarta tus
     cambios JSON para volver al formulario”, con botón explícito **Descartar
     cambios JSON** (regenera desde `config`). Así no se pierde silenciosamente
     texto editado ni se crean dos estados contradictorios. Cambios en
     formulario (cuando JSON es válido o está cerrado) reescriben el texto
     JSON desde `config`.
   - Ocultar `schemaVersion` y jerga técnica del formulario principal; se
     conserva en el payload/JSON avanzado (no editable en el form normal).
   - Incluir la subsección `ownerAlerts` en el formulario estructurado (según
     reconciliación de #25), con los tres campos obligatorios al habilitar.

## Estado, borrador y publicado

- Al montar: `GET settings`; cargar `draft ?? published ?? defaults` (si ambos
  null, usar config por defecto válida para el tenant: `schemaVersion:1`,
  business name del `/me` si se puede o `"Mi negocio"`, timezone default,
  languages `[es]`, default `es`, assistant enabled/autoReply true, tone
  friendly, fallback polite_decline, maxReplyLength 900, modules razonables
  por defecto `faq:true, leadCapture:true, humanHandoff:false...`, lead
  fields, handoff disabled, notifications {}; mostrar banner “Sin
  configuración publicada todavía”).
- Mostrar versión publicada y versión borrador; badge **Cambios sin publicar**
  si hay borrador (draft != null) o si el estado local difiere del snapshot
  cargado. Distinguir “cambios sin guardar” (dirty local) vs “borrador
  guardado sin publicar”.
- **Guardar borrador**: `PUT settings/draft` con `buildPayload(config)`;
  tras éxito actualizar snapshot/versión (idealmente recargar `GET settings`
  para reflejar `draftVersion` y estado real) y anunciar `role=status`
  “Borrador guardado”; mantener `config` actual. Si 422, mostrar resumen de
  errores y errores inline por campo (`aria-invalid`/`aria-describedby`),
  foco al primer error o al resumen.
- **Publicar**: `POST settings/publish` con el config actual; tras éxito
  recargar settings (draft desaparece por diseño de API, publishedVersion
  sube), anunciar “Configuración publicada”, actualizar snapshot; si 422
  mostrar issues (reglas publish) mapeados a campos/secciones; no vaciar
  edición.
- Botones deshabilitados durante pending; no deshabilitar publicación por
  tener un borrador guardado (publicar el config actual es explícito).
- Si falla carga inicial: error con reintento; si falla guardar/publicar,
  conservar cambios locales y mostrar error.
- **Cambios sin guardar / confirmación al descartar (decisión maintainer):**
  registrar `dirty` en el `UnsavedChangesProvider` compartido (ver
  `00-foundation.md`, incluida la **extensión requerida** del provider:
  actualmente solo tiene dos acciones y no acepta `saveDraft`):
  - `beforeunload` nativo al recargar/cerrar pestaña con cambios pendientes
    (ya manejado por el provider);
  - al intentar navegar fuera (tabs de Asistente incluida la de Probar, links
    del shell, logout), mostrar diálogo accesible: **Seguir editando** /
    **Descartar y salir**; si el destino es Probar, ofrecer además **Guardar
    borrador y probar** (valida/guarda draft y navega si OK; si falla, mostrar
    errores y quedarse).
  - implementar la extensión del provider de forma compatible con
    `KnowledgeTab` (#24) y sus tests existentes; si el guardado falla, no
    navegar y conservar el formulario.
  - si el usuario descarta, limpiar dirty y navegar; si cancela, permanecer en
    el editor sin perder cambios.
  - no mostrar confirm si no hay dirty real (comparación canónica); no romper
    el guard al guardar borrador/publicar (actualizar snapshot).
  - el editor usa estado local en memoria; a diferencia de `KnowledgeTab` no
    se exige borrador en `sessionStorage` en #25 (fuera de alcance salvo que el
    PR lo justifique). El límite de Back/Forward del navegador queda en #79.
- **Límite conocido**: la API al publicar borra las filas de versiones
  anteriores y deja solo published; el UI no promete historial de versiones.
- **Límite conocido**: `formatDateTime` sigue en zona fija
  `America/Hermosillo`; se crea follow-up **#72** para formato timezone-aware.
  Mostrar ayuda en el campo de zona horaria indicando que el formateo de
  fechas del dashboard se actualizará en #72 (no prometer cambio inmediato).

## Validación y accesibilidad

- Inputs con `label htmlFor`, helpers `aria-describedby`, errores
  `aria-invalid`; checkboxes en `<fieldset><legend>`.
- Resumen de errores al inicio del formulario con `role="alert"` y enlaces/
  focus al primer campo inválido si se puede; lista de issues con path
  legible (mapear `business.name` → “Nombre del negocio”, etc.).
- Teclado completo; el modo JSON nativo `<details>` es accesible; si se usa
  button custom, `aria-expanded`.
- No usar confirmación destructiva para publicar (acción esperada); sí
  confirmación visual y texto de qué cambia (borrador→publicado).

## Archivos y componentes

Nuevos:

- `apps/dashboard/lib/config-model.ts` (helpers puros; reutilizado por #67).
- `apps/dashboard/components/assistant/settings-editor.tsx` (form + JSON).
- `apps/dashboard/components/assistant/settings-fields/*` o subcomponentes por
  sección si crece.

Modificados:

- `apps/dashboard/components/assistant/settings-tab.tsx` (actualmente JSON
  primario + 5 checkboxes) — reemplazar por el editor estructurado
  manteniendo carga/errores y el enlace legal existente.
- `apps/dashboard/components/unsaved-changes-provider.tsx` — extensión
  compatible de `saveDraft`/acción de guardado descrita en `00-foundation.md`.
- `apps/dashboard/components/app-header.tsx` / `guarded-link.tsx` — solo si la
  extensión del proveedor requiere pasar el destino/etiqueta de guardado;
  mantener el comportamiento actual de logout/tabs.
- `apps/dashboard/app/globals.css` — estilos fieldset, errores inline, badges,
  details JSON (usar tokens existentes; `--text-muted` ya es #6B6F78).
- `apps/dashboard/e2e/assistant.spec.ts` — actualizar el test legacy
  `settings tab preserves JSON draft/publish editing and errors` a flujos
  estructurados + JSON avanzado; añadir casos de guardado y confirmación.
- `apps/dashboard/app/(app)/settings/page.tsx` ya es redirect (#24).

## Implementación por pasos

1. `config-model.ts` con defaults, normalize/build/parse/validate/map.
2. Formularios estructurados por secciones + JSON avanzado sincronizado.
3. Guardar borrador/publicar + recarga de settings + validación inline/
   resumen de errores.
4. Accesibilidad/estados y estilos; pruebas E2E exhaustivas.
5. Gate + evidencia.

## Pruebas y evidencia

E2E con mocks:

- Carga config publicada sin draft → form muestra valores, badge publicado;
  guardar borrador envía `PUT settings/draft` con payload normalizado
  (URLs vacías omitidas, números number, schemaVersion 1) y anuncia éxito.
- Editar nombre/tono/módulos/handoff/ownerAlerts sin tocar JSON; publicar
  envía `POST settings/publish`; 422 de publish muestra reglas
  (handoff sin webhook, ownerAlerts incompleto) mapeadas a campos.
- Draft existente: carga draft y avisa “borrador sin publicar”; publicar
  actualiza versions y limpia draft (según mock de recarga).
- Modo JSON: cambios válidos actualizan form; JSON inválido muestra error,
  bloquea guardar/publicar y deshabilita campos estructurados; **Descartar
  cambios JSON** regenera el texto desde config y reactiva el form.
- Accesibilidad: labels/fieldsets, error summary con role alert, foco visible;
  teclado en details/inputs.
- Guard de cambios sin guardar: con cambios dirty, `beforeunload` registrado;
  click en tab Asistente/otro link muestra diálogo; **Seguir editando** conserva
  cambios; **Descartar y salir** navega; **Guardar borrador y probar** hace
  `PUT settings/draft` y luego navega a Probar; sin cambios no aparece diálogo;
  preservar los tests actuales del guard de `KnowledgeTab` al extender el
  provider.
- Regresión: los tests existentes de `assistant.spec.ts` de tabs, conocimiento,
  gaps y overflow móvil siguen pasando.
- Móvil 375px sin overflow; gate `pnpm verify`.

## Riesgos y mitigaciones

- **Duplicar validación**: mantener la validación local mínima y dejar la
  autoridad al servidor; tests cubren mapeo de issues reales del API.
- **Campos opcionales URL**: normalizar `""`→omitir antes de enviar; cubrir
  con tests.
- **Sync JSON/form**: usar `config` como única fuente de verdad; solo aceptar
  JSON parseado a objeto; documentar comportamiento ante JSON inválido.
- **Archivo grande**: separar secciones en subcomponentes y mantener helpers
  puros testables.
- **Cambios de API futuros**: `config-model` debe conservar campos
  desconocidos para no romper al servidor; no asumir que el cliente es el
  schema definitivo.
