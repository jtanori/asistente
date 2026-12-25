# Adversarial review — Plan #117 (i18n ES/EN dashboard)

**Plan revisado:** `docs/planning/production-ready-v1/117-dashboard-i18n.md`  
**Fecha:** 2026-12-25  
**Base:** `main` en `391d438` (después de #106)  
**Tipo:** revisión adversarial previa (i18n, persistencia, hidratación, guards, formatos, legal, tests, gate).  
**Veredicto:** **Aprobado para implementación tras incorporar las correcciones de este documento.**

---

## Findings y disposiciones

| ID | Severidad | Finding | Disposición | Ajuste en el plan |
|---|---|---|---|---|
| 117-1 | **Major** | Si el locale inicial se lee en estado de React distinto al SSR o un efecto de escritura corre antes de leer storage, puede sobrescribir la preferencia guardada o causar mismatch de hidratación. | **Fixed** | Estado inicial `es`; efecto 1 lee/normaliza localStorage y marca ready; efecto 2 actualiza `lang` y solo escribe storage cuando ready; `setLocale` escribe tras acción explícita. |
| 117-2 | **Major** | Cambiar idioma podría remontar formularios/guards o navegar, perdiendo borradores y rompiendo #78/#79. | **Fixed** | Provider solo actualiza context/estado local y localStorage; no usa router ni cambia keys; E2E existentes + prueba con formulario sucio verifican preservación. |
| 117-3 | **Major** | Diccionarios desalineados o con placeholders distintos causarían textos faltantes/rotos en inglés. | **Fixed** | `scripts/check-i18n.mjs` valida paridad de claves, valores no vacíos y placeholders; integrado en `scripts/verify.sh`, CI y `check-workflow.sh`; test vitest adicional. |
| 117-4 | **Major** | Fallback ante locale desconocido o clave faltante debe ser seguro y no lanzar; tests/script deben cubrirlo. | **Fixed** | `normalizeLocale` → `es`; `translate` cae a `es`, luego a la clave; unit tests de fallback/interpolación/desconocido. |
| 117-5 | **Major** | Fechas/horas podrían ignorar locale activo o romper timezone #72. | **Fixed** | `formatDateTime/formatTimeReciben timeZone + locale con cache por ambos; fallback de zona intacto; componentes pasan `locale` del hook; tests/E2E de #72 en español siguen. |
| 117-6 | **Major** | Migración parcial dejaría textos hardcodeados en componentes/pantallas (shell, Bandeja, Asistente, Onboarding, legal, login/públicas). | **Fixed** | Inventario explícito de todos los archivos con UI; migración archivo por archivo quitando literales de UI; labels accesibles incluidos. |
| 117-7 | **Major** | El cuerpo legal ya es bilingüe ES/EN; traducir contenido o romper su selector sería regresión. | **Fixed** | Cuerpo legal intacto; i18n solo rodea encabezados/controles/navegación/editor; E2E legales existentes preservados + nuevo de UI inglesa. |
| 117-8 | **Major** | Páginas públicas/login están fuera de `(app)/layout`; un provider solo en AppLayout no las cubriría. | **Fixed** | `I18nProvider` envuelve root `app/layout.tsx`; provider cliente compatible con server components hijos; públicas/login consumen locale/hook. |
| 117-9 | **Major** | Textos dinámicos del API (errores backend, conflicto, validaciones) no se traducen si se asume 100% i18n; expectativas E2E podrían romperse. | **Accepted / documentado** | Se traducen fallbacks/errores/labels del cliente; mensajes dinámicos del servidor/config/FAQ permanecen como hoy (fuera de alcance). E2E existentes de conflictos/mensajes se preservan. |
| 117-10 | **Minor** | `localStorage` puede lanzar en modo privado/cuota. | **Fixed** | Lectura/escritura con try/catch; fallback en memoria `es`. |
| 117-11 | **Minor** | Pluralización/interpolación de contadores en inglés/es. | **Fixed** | Placeholders `{count}` y textos compatibles con sing/plural `(s)`/*(s)* existentes; script valida placeholders. |
| 117-12 | **Minor** | Módulos puros (`config-model`, `onboarding-progress`, `preview`, `inbox`) no pueden usar hooks. | **Fixed** | Reciben `t`/`locale` por parámetro desde componentes; tests existentes adaptados. |
| 117-13 | **Minor** | Números/fechas legales (`legal-format`) ya usan locale del documento; no mezclar. | **Accepted / documentado** | Se conserva `legal-format` por documento; formato del shell usa locale UI. |
| 117-14 | **Minor** | Añadir vitest a dashboard y un nuevo gate debe mantener paridad local/CI. | **Fixed** | `vitest` devDependency + `vitest.config.ts` limitado a `lib/**/*.test.ts`; `pnpm i18n:check` añadido a verify.sh, ci.yml y check-workflow `gate_commands`; root `pnpm test` incluye dashboard tests. |
| 117-15 | **Minor** | Textos ingleses más largos pueden causar overflow móvil. | **Fixed** | E2E existente de overflow + nuevo caso en inglés a 375px; CSS actual con wrap/flex. |
| 117-16 | **Minor** | E2E local costoso/máquina restringida. | **Accepted** | Local typecheck/lint/unit/i18n check; CI full build/E2E autoridad. |

---

## Revisión por dimensiones

### Mecanismo / diccionarios
- JSON es/en con claves semánticas; `t` tipado con `MessageKey`; fallback
  robusto; validación automática de paridad/placeholders; tests unitarios.

### Persistencia / UX de idioma
- Selector accesible en menú de cuenta; provider global; localStorage con
  try/catch; `document.lang`; sin navegación ni pérdida de estado; default es.

### Pantallas cubiertas
- Shell, login/cambiar contraseña, Bandeja/Clientes, Resumen/Conocimiento/
  Configuración/Probar, Onboarding, editor legal, páginas públicas UI; cuerpo
  legal bilingüe intacto.

### Formatos / accesibilidad
- Fechas/horas locale-aware coordinadas con timezone #72; `formatNumber`;
  labels/aria/role/errores/estados traducidos; contraste/overflow sin cambios.

### Tests / gate
- Unit i18n (vitest dashboard) + script paridad en verify/CI/check-workflow +
  E2E español existentes + E2E inglés (shell/Bandeja/Asistente/Configuración/
  Onboarding/legal/públicas/login) + persistencia + móvil.

---

## Conclusión

El diseño centraliza textos, mantiene compatibilidad y guards existentes, y
cubre todas las superficies del issue con validación automática y E2E. **Listo
para implementación.**
