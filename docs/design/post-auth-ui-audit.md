# Auditoría UI/UX y consolidación post-auth — Dashboard

> Issue: #18. Evidencia visual: artifact `screenshots` del workflow
> `.github/workflows/screenshots.yml` (capturas full-page de #16). Inventario
> basado en `apps/dashboard` (código y API actuales). Fuera de alcance:
> implementar el rediseño (se divide en #23, #24 y #25).

## 1. Resumen ejecutivo

El dashboard funciona y cubre el flujo operativo, pero está dividido en cinco
secciones de primer nivel (Panel, Conversaciones, Clientes, Conocimiento,
Configuración) más el detalle de conversación. El operador cambia de pantalla
para atender un mensaje, revisar los datos del cliente o ajustar respuestas;
la navegación horizontal y las tablas anchas se vuelven incómodas en móvil.

Propuesta: consolidar el área post-auth en **dos secciones**:

1. **Bandeja** — conversaciones + hilo/respuesta + contexto del cliente/lead
   (absorbe Conversaciones, detalle y Clientes).
2. **Asistente** — resumen + conocimiento + configuración en pestañas
   (absorbe Panel, Conocimiento y Configuración).

Las páginas de login, cambio de contraseña y legales se mantienen fuera del
shell post-auth.

## 2. Inventario funcional actual

| Ruta actual | Capacidad | Endpoint(s) API | Datos / rol | Dependencias UI |
|---|---|---|---|---|
| `/login` | Login, enlace a legales | `POST /api/session` → `POST /auth/login` | Credenciales, cookie `ab_token` | `hardNavigate`, middleware |
| `/cambiar-password` | Cambio obligatorio de contraseña | `POST /api/backend/auth/change-password`, luego `POST /api/session` | Usuario autenticado | query `email`, cookie |
| `/` | Panel con 5 métricas y último evento | `GET /api/backend/dashboard/summary` | `Summary` | polling manual no; carga única |
| `/conversations` | Lista de conversaciones y filtro por owner | `GET /api/backend/conversations?owner=…` | `ConversationListItem[]` | tabla `table-wrap` |
| `/conversations/[id]` | Hilo, responder, tomar/devolver conversación; polling 5 s | `GET /api/backend/conversations/:id`; `POST .../takeover` o `/release`; `POST .../messages` | `ConversationDetail`, `MessageItem[]` | `data-sender`, clases assistant/staff/customer |
| `/leads` | Lista de clientes/leads y cambio de estado | `GET /api/backend/leads`; `PATCH /api/backend/leads/:id` | `Lead[]`, `payload` dinámico | tabla + select de estado |
| `/knowledge` | Alta/edición/archivo de preguntas FAQ | `GET/POST /api/backend/knowledge`; `PATCH/DELETE /api/backend/knowledge/:id` | `KnowledgeItem[]` (locale, categoría, pregunta, respuesta, estado) | formulario + tabla |
| `/settings` | Flags del asistente/módulos, JSON de configuración, guardar borrador/publicar | `GET /api/backend/settings`; `PUT /api/backend/settings/draft`; `POST /api/backend/settings/publish` | `SettingsResponse`, `SettingsConfig` | checkbox list + textarea JSON |
| `/privacy-policy`, `/terms`, `/data-rights` | Páginas legales públicas | Markdown `docs/security/public/*.md` | sin sesión | layout `(acme)/(public)` con ACME `public-pages` (#157) |
| `/api/*` (route handlers) | Proxy autenticado a API + sesión/logout/health | API Fastify `https://api...` | cookie `ab_token` | middleware |

Infraestructura de UI: `globals.css` único, tokens de color/espaciado,
`components/legal-body.tsx`, layout `(app)` con `LINKS` de 5 secciones y
logout.

## 3. Hallazgos priorizados

### P1 — Bloqueantes de eficiencia operativa
1. **Navegación fragmentada en 5 secciones**: atender una conversación, ver el
   lead asociado y ajustar conocimiento requiere saltar entre 3 pantallas. El
   usuario pierde contexto y aumenta el riesgo de responder sin ver el estado
   del lead.
2. **Datos de cliente/lead desconectados del hilo**: `/leads` es una tabla
   aparte; en `/conversations/[id]` solo se ve nombre/teléfono/owner. El
   operador no ve estado del lead, fechas/servicio/intención en el hilo.
3. **Marca de tenant hardcodeada**: el wordmark dice `Asistente — Casa Pelícano`
   aunque el tenant/producto desplegado sea Wasistant. Debe venir del tenant
   autenticado o configuración, no de un literal en el layout.

### P2 — Usabilidad y consistencia
4. **Configuración como JSON crudo**: `/settings` presenta un `textarea` JSON
   como editor principal de “Horario y servicios”; es propenso a errores para
   operadores no técnicos y mezcla flags con configuración libre.
5. **Panel aislado y pobre en acción**: 5 métricas sin accesos directos a
   conversaciones/handoffs/clientes; funciona mejor como resumen dentro de
   Asistente o cabecera de Bandeja.
6. **Listas/tablas poco responsivas**: `table` con `min-width: 560px` dentro de
   `table-wrap` obliga a scroll horizontal en móvil; el detalle de conversación
   no tiene patrón móvil dedicado.
7. **Estados de carga/error/éxito heterogéneos**: textos “Cargando…” sueltos,
   errores en `.error-box` sin acción de reintento, avisos de éxito limitados;
   falta un patrón común de feedback.

### P3 — Accesibilidad y detalles
8. **Navegación móvil horizontal con scroll oculto** (`nav-links` con
   `overflow-x: auto` y sin indicador); en pantallas pequeñas las 5 secciones
   compiten con el wordmark y logout.
9. **Foco/etiquetas**: en general hay labels y `aria-label` en select de leads,
   pero faltan `aria-live`/roles consistentes para cambios de estado y mensajes
   de éxito; revisar contraste de textos `--text-faint` en estados deshabilitados.
10. **Enlaces legales solo en login**: añadir acceso discreto en Asistente o
    menú de cuenta; hoy desaparecen tras autenticar.
11. **Deuda visual menor**: estilo inline en `cambiar-password`; clases legales
    ya resueltas en #6. Mantener tokens existentes y evitar estilos ad-hoc.

## 4. Propuesta de información (IA)

### Navegación post-auth (2 secciones)
- **Bandeja** (`/`): pantalla principal operativa.
- **Asistente** (`/asistente`): resumen, conocimiento y configuración.
- Cabecera única: tenant real + selector Bandeja/Asistente + menú de cuenta
  (cambiar contraseña, legales, salir). En móvil, tabs superiores o barra
  inferior con dos destinos.

### Mapa de rutas propuesto
| Ruta nueva | Contenido | Rutas legacy redirigidas |
|---|---|---|
| `/` | Bandeja (conversaciones + detalle + contexto) | `/conversations`, `/conversations/[id]` (seleccionar hilo) |
| `/?tab=clientes` (o vista interna) | Clientes/leads dentro de Bandeja | `/leads` |
| `/asistente` | Pestañas Resumen / Conocimiento / Configuración | `/knowledge`, `/settings`, panel actual `/` |
| `/asistente?tab=conocimiento` | Conocimiento | `/knowledge` |
| `/asistente?tab=configuracion` | Configuración | `/settings` |

`/login`, `/cambiar-password` y `(public)/*` no cambian.

### Wireframe — Bandeja (desktop)
```
┌──────────────────────────────────────────────────────────────────────────┐
│ [Wasistant ▾]        [ Bandeja ] [ Asistente ]        [Cuenta ▾]         │
├──────────────────┬───────────────────────────────────┬───────────────────┤
│ Conversaciones   │  María López · +52155…            │  Contexto         │
│ [Buscar…]  [+ ]  │  ● Asistente · [Tomar conversación]│  Lead: nuevo      │
│ [Todas|Asist|Per]│                                   │  Intención: cotiz.│
│                  │  Cliente: Hola, ¿disponibilidad?   │  Fechas: fin de   │
│ • María López    │  Asistente: ¡Hola! Sí, tenemos…    │  semana · 4 pers. │
│   ¿Disponibilidad│  Tú: Te confirmo los detalles…    │  Teléfono         │
│ • Juan Pérez     │                                   │  [Ver en Clientes]│
│                  ├───────────────────────────────────┤                   │
│                  │ [ Escribe tu respuesta…       ][→] │                   │
└──────────────────┴───────────────────────────────────┴───────────────────┘
```
- Pestaña/vista **Clientes** reutiliza tabla de leads dentro del panel
  izquierdo/central con cambio de estado rápida; al seleccionar un cliente se
  abre su conversación si existe.
- Móvil: lista a pantalla completa → al tocar abre hilo; contexto en sheet
  deslizable; botón volver a la lista.

### Wireframe — Asistente (desktop)
```
┌──────────────────────────────────────────────────────────────────────────┐
│ [Wasistant ▾]        [ Bandeja ] [ Asistente ]        [Cuenta ▾]         │
├──────────────────────────────────────────────────────────────────────────┤
│ [ Resumen ] [ Conocimiento ] [ Configuración ]                           │
├──────────────────────────────────────────────────────────────────────────┤
│ Resumen:  [3 abiertas] [2 con asistente] [1 handoff] [4 clientes] [0 fail]│
│           Último evento: …                                                │
│ Conocimiento: [Nueva pregunta form] + [tabla preguntas guardadas]        │
│ Configuración: [flags automáticos] [horario/servicios form] [borrador]/[publicar]│
└──────────────────────────────────────────────────────────────────────────┘
```
- **Configuración** conserva inicialmente el JSON avanzado (colapsable) para
  no romper capacidades mientras #25 introduce el formulario estructurado.
- **Resumen** puede mostrar además accesos rápidos a Bandeja filtrada
  (`owner=handoff_requested`, etc.).

## 5. Plan de implementación (issues creados)

1. **#23 — Bandeja unificada 3-panel** (conversaciones + clientes/contexto):
   layout 3-panel, shell de 2 secciones, wordmark real, redirecciones legacy,
   responsive y E2E con mocks.
2. **#24 — Pantalla Asistente con pestañas** Resumen/Conocimiento/Configuración:
   conserva capacidades actuales y URLs/estado navegables; E2E.
3. **#25 — Editor estructurado de configuración**: reemplaza JSON como UI
   principal, conserva modo avanzado, validación y E2E.

Cada issue se implementa en PR separado (un issue por PR). Las capturas
full-page de #16 (`pnpm screenshots`) se usarán antes/después para evidencia
visual; no se versionan.
