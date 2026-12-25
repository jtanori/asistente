# #72 — Formatear fechas con la zona horaria del negocio

**Fecha:** 2026-12-24  
**Estado:** Plan aprobado (ver `72-adversarial-review.md`) e implementado; verificación en el PR.  
**Issue:** #72 (`fix(dashboard): formatear fechas con la zona horaria del negocio`)  
**Milestone:** Production Ready V1  
**Base verificada:** `main` en `5bb5c05` (después de #81).

---

## 1. Estado actual verificado

- `apps/dashboard/lib/format.ts` tiene `dateTimeFormatter`/`timeFormatter` con
  `timeZone: "America/Hermosillo"` fijo; `formatDateTime(iso)` y `formatTime(iso)`
  no aceptan zona.
- `tenants.default_timezone` existe en DB (`default 'America/Hermosillo'`).
- La configuración publicada (`config_versions` con `status = 'published'`)
  incluye `business.timezone` (schema Zod: string no vacío, default
  `America/Hermosillo`). `PUT /settings/draft` + `POST /settings/publish` ya
  persisten y publican ese valor; el dashboard #25 ya expone el campo.
- `GET /api/me` devuelve `{ user: { id, email, fullName, role, platformRole,
  tenantId, tenantName } }`; no incluye la zona horaria del tenant.
- Las fechas del shell se formatean con `formatDateTime`/`formatTime` en:
  - `components/assistant/health-summary-card.tsx` (actualizado, último envío,
    último fallo, última alerta);
  - `components/assistant/summary-tab.tsx` (último evento);
  - `components/assistant/knowledge-tab.tsx` (versión actual de conflicto,
    `lastSeen` de gaps);
  - `components/inbox/context-panel.tsx` (último mensaje, conversación desde,
    leads);
  - `components/inbox/conversation-list.tsx` (último mensaje);
  - `components/inbox/conversation-thread.tsx` (hora de mensajes con
    `formatTime`);
  - `components/inbox/clients-view.tsx` (fecha de lead);
- Todas esas vistas están dentro de `apps/dashboard/app/(app)/layout.tsx` →
  `AppShellProvider`, que carga `/me`. Las páginas públicas/login están fuera
  del provider y no deben requerir sesión.

---

## 2. Contrato de zona horaria efectiva

Resolver la zona efectiva en el API para no exponer la lógica de fallback a
cada cliente/mock:

1. `business.timezone` de la **configuración publicada** más reciente
   (`config_versions.status = 'published'`, `order by version desc limit 1`).
   **No** usar el borrador (`status = 'draft'`).
2. Si falta o no es una zona IANA válida (`Intl.DateTimeFormat` lanza), usar
   `tenants.default_timezone`.
3. Si el default del tenant también falta o es inválido, usar
   `"America/Hermosillo"` como fallback final seguro.

Reglas:

- Validar con `try { new Intl.DateTimeFormat("en-US", { timeZone }).format() }`
  (o equivalente) y normalizar `trim()`; nunca lanzar por un valor inválido.
- `GET /api/me` extiende la respuesta de forma **aditiva**: añade
  `user.tenantTimezone: string` (solo si hay usuario; `user: null` no cambia).
  La consulta sigue tenant-scoped por `auth.tenantId` + `users.tenantId`.
- Dashboard: `MeUser.tenantTimezone?: string` (opcional por compatibilidad con
  respuestas antiguas/mocks); si falta o es inválida, el formateador cae a
  `America/Hermosillo` sin romper UI.
- Sin cambios de esquema/migración ni cambios al formato de fecha (solo zona).
- Páginas públicas/login no llaman `/me` ni requieren cambios.

---

## 3. Diseño de implementación

### API
- Nuevo `apps/api/src/services/tenant-timezone.ts`:
  - `DEFAULT_TIME_ZONE = "America/Hermosillo"`;
  - `normalizeTimeZone(value: unknown): string | null` — trim + valida IANA;
  - `resolveTenantTimeZone({ publishedConfig, defaultTimezone }): string` —
    `published config.business.timezone` → `defaultTimezone` → default fijo.
- `GET /api/me` (`apps/api/src/routes/api.ts`):
  - añadir `defaultTimezone: tenants.defaultTimezone` al select existente;
  - consultar la configuración publicada más reciente del tenant (en paralelo
    con la cuenta) y resolver con el helper; un fallo aislado de esa lectura
    degrada al fallback sin tumbar el bootstrap de `/me`;
  - devolver `{ user: row ? { ...row, tenantTimezone } : null }` (sin exponer
    `defaultTimezone` crudo si no se quiere; o mantenerlo interno). Se elimina
    `defaultTimezone` del objeto de respuesta antes de añadirlo como
    `tenantTimezone`.
- Tests unitarios `apps/api/test/tenant-timezone.test.ts` para cadena de
  fallback/valores inválidos y test de integración `/me` con:
  - config publicada con zona válida (`America/Mexico_City`), borrador con otra
    zona que se ignora;
  - cambio de config publicada a `UTC` cambia `tenantTimezone`;
  - config publicada inválida cae a `tenants.default_timezone` válido;
  - ambos inválidos/ausentes caen a `America/Hermosillo`.

### Dashboard
- `apps/dashboard/lib/format.ts`:
  - `DEFAULT_TIME_ZONE = "America/Hermosillo"`;
  - `resolveTimeZone(timeZone?: string | null): string` con validación
    `Intl.DateTimeFormat` y fallback seguro, cacheando resolvedores/formatters
    por zona;
  - `formatDateTime(iso, timeZone?)` y `formatTime(iso, timeZone?)` usan la zona
    resuelta y mantienen `—` para valores nulos.
- `apps/dashboard/lib/types.ts`: `MeUser.tenantTimezone?: string`.
- `apps/dashboard/components/app-shell-provider.tsx`:
  - exponer `tenantTimezone: string` en `AppShellContextValue` (resuelto con
    `resolveTimeZone(user?.tenantTimezone)`);
  - exportar hook `useTenantTimezone()` (o usar `useAppShell`) para consumo
    consistente.
- Reemplazar todas las llamadas del shell para pasar la zona:
  - `health-summary-card.tsx` (`alertDetail` recibe zona; 4 formatos);
  - `summary-tab.tsx` (último evento);
  - `knowledge-tab.tsx` (conflicto + gaps; ya usa `useAppShell`);
  - `context-panel.tsx`, `conversation-list.tsx`, `conversation-thread.tsx`
    (`captionFor` recibe zona), `clients-view.tsx`.
- Tras publicar configuración en `settings-editor.tsx` u
  `onboarding-wizard.tsx`, esperar `refresh()` de `AppShellProvider`
  (`Promise<boolean>`) para recargar `/me` y aplicar la nueva `tenantTimezone`
  sin recargar la página (el borrador no refresca); si el refresh falla, avisar
  que la zona mostrada quedó pendiente de actualización.
- No cambiar `legal-format.ts` (páginas públicas/legal fuera de `/me`).

### Tests E2E
- `apps/dashboard/e2e/assistant.spec.ts` (mock `/me` con
  `tenantTimezone: state.tenantTimezone` por defecto `America/Hermosillo`):
  - test de cambio de zona: con `state.tenantTimezone = "UTC"`, el resumen
    muestra el último evento en hora UTC (`/12:00/` para
    `2026-12-21T12:00:00.000Z`); cambiando el mock a
    `America/Mexico_City` y recargando muestra `/6:00/`;
  - test de fallback inválido: `tenantTimezone = "Zona/Invalida"` (y/o ausente)
    no rompe la UI y muestra la hora de `America/Hermosillo` (`/5:00/`).
  - Mantener E2E existentes verdes (sin `tenantTimezone` en mocks antiguos usa
    fallback actual, por lo que no cambian).

---

## 4. Archivos previstos

### Nuevos
- `apps/api/src/services/tenant-timezone.ts`
- `apps/api/test/tenant-timezone.test.ts`
- `apps/api/test/tenant-timezone.integration.test.ts`
- `docs/planning/production-ready-v1/72-tenant-timezone.md`
- `docs/planning/production-ready-v1/72-adversarial-review.md`

### Modificados
- `apps/api/src/routes/api.ts` (`/me` aditivo)
- `apps/dashboard/lib/format.ts`
- `apps/dashboard/lib/types.ts`
- `apps/dashboard/components/app-shell-provider.tsx`
- `apps/dashboard/components/assistant/{health-summary-card,summary-tab,knowledge-tab,settings-editor,onboarding-wizard}.tsx`
- `apps/dashboard/components/inbox/{context-panel,conversation-list,conversation-thread,clients-view}.tsx`
- `apps/dashboard/e2e/assistant.spec.ts`

### Sin cambios
- Esquema/migraciones; formato de fecha/idioma; backend `createdAt`;
  recordatorios/agenda; login/páginas públicas; #117 i18n (se mantiene antes de
  #53).

---

## 5. Criterios de aceptación → evidencia

| Criterio | Evidencia |
|---|---|
| Cambiar `business.timezone` publicado cambia horas del dashboard | `/me` resuelve `tenantTimezone` desde publicada; test integración cambia `America/Mexico_City`→`UTC`; E2E cambia zona mock y verifica hora (`12:00` UTC vs `6:00` México). |
| Valor inválido o ausente no rompe UI y cae al fallback | Helper API/ dashboard valida y usa default tenant / `America/Hermosillo`; unit + integración + E2E inválido/ausente. |
| Sin cambios de esquema; `/me` aditivo y tenant-scoped | Solo select/join existente y nueva propiedad JSON; sin migración; query por `auth.tenantId`. |
| Tests/E2E cubren zona válida, cambio y fallback inválido; E2E existentes verdes; CI verde | Unit/integración nueva + E2E nuevo; `pnpm verify` en CI. |

---

## 6. Riesgos y mitigaciones

- **Zona guardada inválida (no validada en publish server):** resolver con
  `Intl` y fallback en cadena; no lanzar en formato. Tests de inválido.
- **Uso de borrador en lugar de publicada:** query explícita
  `status = 'published'`; test con draft distinto.
- **Zona no disponible en respuestas viejas/mocks:** `MeUser.tenantTimezone`
  opcional y formateador con fallback; E2E existentes no requieren cambios.
- **Componente fuera de AppShellProvider:** todas las vistas que formatean
  fechas están dentro de `(app)`; `formatDateTime` conserva default seguro para
  usos externos.
- **Cache de formatters:** clave por zona resuelta/validada; evita recrear
  `Intl.DateTimeFormat` en cada render.
- **E2E local costoso:** se ejecuta CI completo; local typecheck/lint/tests
  focalizados según `.agent-local.md`.
