# Adversarial review — Plan #72 (zona horaria del negocio)

**Plan revisado:** `docs/planning/production-ready-v1/72-tenant-timezone.md`  
**Fecha:** 2026-12-24  
**Base:** `main` en `5bb5c05` (después de #81)  
**Tipo:** revisión adversarial previa (contrato `/me`, fallback, tenant isolation, render, tests).  
**Veredicto:** **Aprobado para implementación tras incorporar las correcciones de este documento.**

---

## Findings y disposiciones

| ID | Severidad | Finding | Disposición | Ajuste en el plan |
|---|---|---|---|---|
| 72-1 | **Major** | Un `business.timezone` inválido guardado en config publicada podría lanzar `RangeError` en `Intl.DateTimeFormat` y romper todas las vistas del shell. | **Fixed** | Validación server-side y dashboard-side con `try/catch`; cadena publicada → default tenant → `America/Hermosillo`; unit/integración/E2E de inválido/ausente. |
| 72-2 | **Major** | Usar el borrador (`status=draft`) mostraría horas de una configuración no publicada, contradiciendo el contrato de datos publicados. | **Fixed** | Query explícita `status = 'published'` ordenada por `version desc limit 1`; test de integración con borrador distinto que se ignora. |
| 72-3 | **Major** | Extender `/me` sin aislamiento tenant podría filtrar la zona de otro tenant; o romper consumidores si se hace un campo obligatorio. | **Fixed** | Select/query filtrados por `auth.tenantId` + `users.tenantId`; `tenantTimezone` es propiedad JSON aditiva; en dashboard `MeUser.tenantTimezone?` opcional y fallback para mocks/respuestas antiguas. |
| 72-4 | **Major** | Algunas vistas podrían quedar con el formateo fijo si no se actualizan todas las llamadas; los E2E no detectarían todas. | **Fixed** | Inventario completo de llamadas (`grep formatDateTime/formatTime`) y actualización de los 7 componentes del shell; `format.ts` conserva default seguro para páginas públicas/usos externos. |
| 72-5 | **Major** | Un formato dependiente de locale/dateStyle podría volver frágiles los asserts E2E o mostrar fechas incorrectas. | **Fixed** | Solo se cambia `timeZone` manteniendo `es-MX`/dateStyle/timeStyle existentes; asserts E2E usan horas distintivas (`/12:00/`, `/6:00/`, `/5:00/`) sin cambiar formato. |
| 72-6 | **Minor** | Recrear `Intl.DateTimeFormat` en cada render/celda degrada rendimiento. | **Fixed** | Cache de formatters por zona resuelta en `lib/format.ts`; `resolveTimeZone` cacheado. |
| 72-7 | **Minor** | `Intl` en Runtime Node/Next/servidor: validar y probar que la zona se resuelve sin depender de ICU del navegador. | **Fixed** | API valida en Node con `Intl`; test unitario/integración; el dashboard recibe string ya resuelto y valida de nuevo con fallback. |
| 72-8 | **Minor** | `GET /me` requiere dos queries; posible inconsistencia de datos o latencia. | **Accepted / mitigado** | Son lecturas independientes; se ejecutan con `Promise.all` y se resuelve en memoria; no hay escritura ni transacción necesaria. |
| 72-9 | **Minor** | ¿Se debe validar `business.timezone` al publicar? | **Deferred (scope)** | #72 pide fallback seguro y formato; endurecer la validación de publish puede ser follow-up separado si se requiere. El resolver tolera valores inválidos. |
| 72-10 | **Minor** | Cambiar `formatDateTime(iso)` firma podría romper otros usos. | **Fixed** | Nuevo parámetro opcional `timeZone?` con default `America/Hermosillo`; compatibilidad total con llamadas existentes. |
| 72-11 | **Minor** | Páginas públicas/login no tienen `/me`; no deben requerir sesión ni romperse. | **Fixed** | No se tocan `legal-format.ts` ni páginas públicas; el formateador mantiene fallback fuera del shell. |
| 72-12 | **Minor** | ¿Debe aplicarse a `legal-format.ts` o i18n? | **Rejected (scope)** | Legal tiene su propio locale/es/en y está fuera del shell; #117 i18n se mantiene justo antes de #53. |
| 72-13 | **Minor** | Publicar una nueva zona en Configuración/Onboarding no recargaría `/me`, por lo que el shell seguiría usando la zona anterior hasta refrescar la página. | **Fixed** | `settings-editor.tsx` y `onboarding-wizard.tsx` llaman `refresh()` de `AppShellProvider` tras publicar (no al guardar borrador); se recarga `/me` y se actualiza `tenantTimezone`. |

---

## Revisión por dimensiones

### Alcance
- Solo resolución de zona + propagación UI/formateo; sin schema/migración.
- `/me` cambio aditivo tenant-scoped; sin cambios en mutaciones ni en auth.

### Seguridad / tenant
- Published config lookup por `tenantId` del JWT; no usa input del cliente.
- Respuesta `/me` no expone configuración ni datos de otro tenant.
- Fallback nunca lanza ni rompe la sesión.

### Edge cases
- Publicada ausente, publicada inválida, default tenant inválido, borrador con
  otra zona, `tenantTimezone` ausente/ inválida en dashboard, fechas null → `—`,
  `formatTime` en hilo y `formatDateTime` en todas las vistas.

### Tests
- Unit API de `resolveTenantTimeZone`.
- Integración `/me` con config publicada/draft/inválida/default.
- E2E de cambio de zona y fallback inválido en resumen.
- E2E existentes sin `tenantTimezone` deben seguir verdes por fallback.

### Docs
- Plan + adversarial review en `docs/planning/production-ready-v1/`; si se
  documenta contrato `/me` en docs existentes, actualizar de forma mínima.

---

## Conclusión

La propuesta mantiene compatibilidad, aislamiento tenant y fallback seguro;
cubre todos los puntos de formato del shell sin introducir cambios de esquema.
**Listo para implementación.**


---

## Revisión post-implementación — CodeRabbit round 1 (PR #122)

| ID | Severidad | Finding | Disposición | Evidencia |
|---|---|---|---|---|
| CR-72-1 | **Minor** | Los tests de integración de fallback inválido dependían del estado dejado por el test anterior (default `America/Tijuana` y config `Zona/Invalida`). | **Fixed** | Cada test fija `defaultTimezone` y la config publicada que necesita; `beforeAll` con timeout 30s para robustez bajo carga. |
| CR-72-2 | **Major/Architecture** | `/api/me` unía la query de config publicada con `Promise.all`; si esa lectura fallaba, se caía todo el bootstrap de cuenta/sesión en vez de usar fallback de zona. | **Fixed** | La query de config publicada tiene `.catch` que registra `me timezone lookup failed` (sin PII) y devuelve `[]`; `/me` conserva la cuenta y resuelve `tenantTimezone` con el fallback normal. |
| CR-72-3 | **Major/Architecture** | Tras publicar, Settings/Onboarding lanzaban el refresh de `/me` sin esperarlo; si fallaba, el shell mantenía la zona anterior sin aviso. | **Fixed** | `AppShellProvider.refresh()` devuelve `Promise<boolean>` con secuencia de petición; Settings y Onboarding lo esperan y, si falla, muestran aviso de que la vista de zona quedó pendiente (recargar página); el publish durable no se repite. |
| CR-72-4 | **Minor** | El texto de ayuda de zona en Settings/Onboarding seguía diciendo que el panel usaba Hermosillo y que el ajuste estaba planificado. | **Fixed** | Ambos textos ahora indican que la zona publicada controla fechas/horas del panel y que guardar un borrador no cambia las horas mostradas. |

Sin cambios de alcance/API adicionales; CI completa es la autoridad para E2E.
