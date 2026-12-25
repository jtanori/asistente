# #117 — i18n ES/EN en el dashboard (default español)

**Fecha:** 2026-12-25  
**Estado:** Plan aprobado (ver `117-adversarial-review.md`) e implementado; verificación en el PR.  
**Issue:** #117 (`feat(dashboard): introducir i18n ES/EN en la interfaz (default español)`)  
**Milestone:** Production Ready V1  
**Base verificada:** `main` en `391d438` (después de #106).

---

## 1. Contexto

- El dashboard tiene textos de UI en español hardcodeados en ~40 archivos
  (`apps/dashboard/app`, `components`, `lib`).
- El producto ya es bilingüe en operación/legal, pero el operador no puede usar
  la interfaz en inglés.
- #72 introdujo `tenantTimezone` y `formatDateTime(iso, timeZone)` con
  `es-MX` fijo; #78 añadió guard de sesión/tenant y borradores; #79 añadió
  guard Back/Forward. #117 debe preservarlos.
- `eslint.config.mjs` es flat config; `apps/dashboard` no tiene runner de tests
  unitarios (solo Playwright E2E).

## 2. Decisión de arquitectura

- **Diccionarios JSON planos** en `apps/dashboard/lib/i18n/messages/es.json` y
  `en.json` con claves semánticas (`domain.section.key`) y placeholders
  `{name}`. Español es la fuente por defecto y conserva los textos actuales
  exactos para no romper E2E existentes.
- **Módulo i18n** `apps/dashboard/lib/i18n/index.ts`:
  - `LOCALES = ["es","en"]`, `DEFAULT_LOCALE = "es"`, `Locale`;
  - `MessageKey = keyof typeof es`;
  - `normalizeLocale(value)` (desconocido/vacío → `es`);
  - `translate(locale, key, vars?)` con fallback a `es` si falta una clave o el
    locale es desconocido; interpola `{var}` con valores string/number; si no
    existe ni en `es`, devuelve la clave (nunca lanza).
- **I18nProvider** cliente (`components/i18n-provider.tsx`) envuelve toda la app
  desde `app/layout.tsx` (shell, login, cambiar contraseña y páginas públicas):
  - estado inicial `es` (SSR/hidratación estable); tras montar lee
    `localStorage["ab.ui.locale.v1"]`, normaliza con fallback `es` y actualiza
    `document.documentElement.lang` (`es`/`en`) en un efecto;
  - no escribe la preferencia hasta terminar la lectura inicial (evita
    sobrescribir `en` guardado con `es` por orden de efectos);
  - `setLocale` actualiza estado, `localStorage` (try/catch para modo privado) y
    `document.documentElement.lang`; no navega ni remonta formularios, por lo
    que no afecta guards (#78/#79) ni estado local;
  - hook `useI18n()` → `{ locale, setLocale, t }`; `t` memoizado por locale.
- **Selector de idioma** accesible en el menú de cuenta (`AppHeader`):
  grupo/control con `aria-label` traducido y botones/opciones “Español” /
  “English” (nombres estables, `aria-pressed` o `<select>`), cambio inmediato
  sin recargar y persistente. En páginas públicas/login el locale guardado se
  respeta al cargar; no requieren sesión.
- **Formatos:** `lib/format.ts` añade `formatDateTime(iso, timeZone?, locale?)` y
  `formatTime(iso, timeZone?, locale?)` con `Intl.DateTimeFormat` cacheado por
  `timeZone + locale` (`es` → `es-MX`, `en` → `en-US`), manteniendo fallback de
  zona `America/Hermosillo`; helper `formatNumber(value, locale?)` con
  `Intl.NumberFormat` para contadores visibles. Llamadas existentes sin locale
  conservan `es-MX`.
- **Módulos puros** (`config-model.ts`, `onboarding-progress.ts`, `preview.ts`,
  `inbox.ts`, `format.ts` labels) reciben `t`/`locale` por parámetro desde los
  componentes para no acoplar React a lógica de dominio.
- **Contenido legal:** el cuerpo sigue siendo bilingüe ES/EN como hoy; i18n
  traduce encabezados/controles/UI que lo rodea (`LegalDocumentView`,
  `PublicLayout`, páginas públicas, editor legal). El banner DRAFT legal se
  mantiene con su texto/localización.
- **Mensajes dinámicos del API** (conflictos/validaciones backend, contenido de
  FAQ/config) no se traducen; sí los fallbacks/errores/labels de UI del cliente.

## 3. Migración de textos

Migrar todos los textos de UI en:

- Shell/acceso: `app/(app)/layout.tsx` (skip link), `components/app-header.tsx`,
  `components/app-shell-provider.tsx` (errores), `components/health-indicator.tsx`,
  `components/session-guard-provider.tsx`, `components/unsaved-changes-provider.tsx`,
  `components/ui/*` defaults, `app/login/page.tsx`,
  `app/cambiar-password/page.tsx`.
- Bandeja/Clientes: `components/inbox/{inbox-screen,conversation-list,conversation-thread,context-panel,clients-view}.tsx`,
  `lib/inbox.ts`, `lib/format.ts` labels (`OWNER_LABELS`, `LEAD_STATUS_LABELS`,
  `INTENT_LABELS` vía claves/clasificador traducible).
- Asistente: `components/assistant/{assistant-screen,summary-tab,health-summary-card,knowledge-tab,preview-tab,settings-editor,onboarding-banner,onboarding-wizard}.tsx`,
  `lib/onboarding-progress.ts`, `lib/config-model.ts`, `lib/preview.ts`.
- Legal: `components/{legal-document-view,legal-body}.tsx` (UI; cuerpo legal
  bilingüe intacto), `app/(public)/layout.tsx`,
  `app/(public)/{privacy-policy,terms,data-rights}/page.tsx` (heading vía
  diccionario en componente cliente o prop `docKey`),
  `app/(app)/settings/legal/legal-editor.tsx` y `page.tsx`,
  `lib/legal-server.ts` (metadata puede permanecer bilingüe/estática o leer
  locale si aplica).
- Evitar literales de UI hardcodeados en componentes migrados; labels
  accesibles (`aria-label`, `role`, `title`, placeholders) incluidos.

## 4. Validación de diccionarios y gate

- Script `scripts/check-i18n.mjs` (node, sin deps):
  - parsea `es.json` y `en.json`;
  - falla si falta/sobra una clave entre ambos, si hay valores vacíos o si los
    placeholders `{x}` difieren por clave;
  - imprime conteo de claves.
- `package.json`: `"i18n:check": "node scripts/check-i18n.mjs"`.
- Añadir `pnpm i18n:check` a `scripts/verify.sh` y `.github/workflows/ci.yml`
  (misma lista/orden por `scripts/check-workflow.sh`, actualizando
  `gate_commands`).
- Tests unitarios dashboard: añadir `vitest` devDependency + `vitest.config.ts`
  con `include: ["lib/**/*.test.ts"]`, script `"test": "vitest run --config vitest.config.ts"`
  (root `pnpm test` recursivo lo ejecuta); `lib/i18n/i18n.test.ts` cubre:
  - `es`/`en` tienen mismas claves (también vía script);
  - fallback a español con locale desconocido y clave faltante;
  - interpolación de placeholders;
  - `normalizeLocale`.

## 5. Tests E2E

Mantener verdes los E2E existentes (default español con textos exactos) y añadir:
- **Default español:** sin preferencia guardada, shell/login/públicas en
  español (`lang="es"`).
- **Cambio a inglés y persistencia:** abrir menú Cuenta, cambiar a English →
  shell/nav/labels en inglés, `document.documentElement.lang === "en"`,
  recargar y sigue en inglés.
- **Flujos clave en inglés:**
  - Asistente: Resumen/Conocimiento/Configuración/Probar headings y controles,
    guardar/validar al menos un formulario (etiquetas en inglés);
  - Bandeja/Clientes: filtros, estados vacíos/carga, conversación/contexto;
  - Onboarding: paso/títulos/controles en inglés;
  - Editor legal (`/settings/legal` o UI): encabezados/controles en inglés;
  - Páginas públicas/login: encabezados/controles en inglés.
- Sin overflow horizontal en viewport móvil con inglés (375px).
- Volver a español funciona y persiste.

## 6. Riesgos y mitigaciones

- **Claves faltantes/desalineadas:** script en gate + test unitario.
- **Hidratación/idioma inicial:** estado inicial `es` y aplicación tras montar;
  no escribir storage antes de leer.
- **Romper guards/sesión:** cambio de idioma solo actualiza context/estado, no
  router ni remonta providers/forms; E2E existentes + nuevo test en formulario
  sucio verifican que no se pierde el borrador.
- **Locale en fechas:** cache de formatters por `timeZone+locale`; fallback
  seguro a `es-MX`/zona default; E2E/ajustes de tests de #72 siguen en es.
- **Mensajes dinámicos del API:** no se traducen; documentado.
- **Cobertura amplia:** migración archivo por archivo + typecheck/lint focal,
  CI full build/E2E; tests unitarios i18n.
- **E2E local:** CI es autoridad; local typecheck/lint/unit focal.
