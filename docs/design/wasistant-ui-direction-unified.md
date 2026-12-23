# Wasistant — Dirección UI/UX unificada (reconciliación)

> Documento de reconciliación entre:
> - `docs/design/post-auth-ui-audit.md` (auditoría operativa, issue #18)
> - `docs/design/wasistant-design-review-and-direction.md` (dirección de diseño)
>
> Objetivo: alinear ambos reviews con el estado real del producto y con el
> feature set de los issues de UI (`#23`–`#25`, `#66`–`#70`) antes de
> implementar.

## 1. Dirección adoptada

**Warm Precision + dirección A (Airbnb-inspired business companion) con
eficiencia de inbox tipo Linear.**

- Principio: *“Make running an intelligent WhatsApp assistant feel as
  effortless as running a small, well-organized business.”*
- Paleta base: Crimson `#C8103E`, Canvas `#F8F7F5`, Surface `#FFFFFF`, Ink
  `#22252B`, Muted `#737780`.
- Lenguaje amigable, progressive disclosure, smart defaults, confirmación
  visual y estados claros de publicación/conexión.
- No convertir el producto en un panel de automatización técnica ni en un
  dashboard de vanity metrics.

## 2. Decisión de arquitectura de información

### Shell de 2 secciones para este milestone

La auditoría detecta que 5 secciones de primer nivel fragmentan la operación.
El design review imagina un workspace más amplio (Overview / Inbox / Customers
/ Insights / Assistant / Knowledge / Behavior / Automations / Business /
Settings), pero construirlo ahora incrementaría la complejidad de navegación.

**Decisión: mantener 2 destinos primarios y un menú de cuenta:**

1. **Bandeja (`/`)** — operación diaria: conversaciones + hilo/respuesta +
   contexto cliente/lead + vista Clientes.
2. **Asistente (`/asistente`)** — pestañas Resumen / Conocimiento /
   Configuración.
3. **Cuenta (menú)** — cambiar contraseña, páginas legales públicas, salir y,
   para roles `admin`/`legal`, acceso a **Contenido legal**
   (`/settings/legal`).

El mapa ampliado del design review queda como evolución futura (#70):
Customers/Insights/Automations/Behavior/Business no se convierten en destinos
de primer nivel hasta que existan datos y uso real.

### Home y Resumen

- `/` será **Bandeja**, no un panel de métricas.
- El **Resumen** vive en `/asistente?tab=resumen` y responde a:
  - ¿Está trabajando el asistente? (estado de conexión/salud, #69)
  - ¿Está ayudando al negocio? (conversaciones abiertas/con asistente, leads
    nuevos, handoffs activos, mensajes fallidos)
  - ¿Hay algo que hacer? (accesos filtrados a handoffs/clientes/fallos)
- Con los endpoints actuales (`/api/dashboard/summary`) solo existen contadores
  y `lastEventAt`; no hay tendencias “hoy/semana/% automático”. No se inventan:
  el Resumen de #24 usa datos reales; métricas avanzadas quedan para #70.

## 3. Reconciliación de conceptos y conflictos

| Tema | Auditoría (#18) | Design review | Decisión unificada |
|---|---|---|---|
| Navegación | 2 secciones | 3 grupos / 10 pantallas | Shell de 2 secciones + tabs internas; mapa ampliado como #70 |
| Home | `/` Bandeja; Panel a Resumen | Overview como home P0 | `/` Bandeja; Resumen dentro de Asistente + salud en shell (#69) |
| Clientes vs Leads | Clientes dentro de Bandeja (reutiliza `/leads`) | Customers + leads separados/recientes | Un solo “Clientes” (= leads actuales) dentro de Bandeja; separar Customers solo si el modelo de datos lo justifica (#70) |
| Filtros Inbox | owner: Todas/Asistente/Handoff/Persona | All/Needs attention/Waiting/Handed/Resolved + unread/idioma | Fase 1 en #23: filtros soportados por `owner/status` (Todas, Asistente, Requieren atención, Conmigo). `waiting/resolved/unread/idioma` requieren API/esquema → #68 |
| Contexto derecho | Datos cliente/lead | Request, reservas, historial, notas, sugerencias | Fase 1 #23: contacto, teléfono, owner, datos de leads existentes, intent y campos capturados. Notas internas/sugerencias → #68 |
| Configuración | Formulario estructurado (#25), JSON avanzado | Guided setup 7 pasos + preview | #25 formulario estructurado ahora; onboarding guiado #67 y preview #66 después de #23–#25 |
| Preview | No incluido | “Esencial” antes de publicar | Issue #66; requiere endpoint autenticado con config borrador y sin efectos secundarios |
| Publicación | Borrador/publicar config; legal DRAFT/aprobar | Publicación explícita y confirmación visual | Se mantiene el modelo actual de config (borrador/publicar). Legal conserva su flujo DRAFT/Aprobar independiente (`/settings/legal`) |
| Conocimiento | CRUD actual | “Teach your assistant” intuitivo + knowledge gaps | #24 incluye CRUD actual y superficie de knowledge gaps (`GET /api/knowledge-gaps`, #48) con prefill de nueva FAQ |
| Salud/conexión | No incluido | Nunca dudar si el asistente trabaja | #69 endpoint + indicador visible en shell/Resumen |
| Marca | Wordmark real del tenant | Wasistant workspace | Wordmark desde `/api/me` (tenant real), nunca “Casa Pelícano” hardcodeado |
| Legal | Enlaces solo login | No detallado | Enlaces públicos en menú de cuenta; `/settings/legal` para `admin`/`legal`; páginas legales sin cambios de shell |

## 4. Inventario actual vs propuestas

### Hoy disponible (base real)

- **API:** `/api/me`, `/api/dashboard/summary`, `/api/conversations`,
  `/api/conversations/:id` (+ takeover/release/messages), `/api/leads` (+PATCH),
  `/api/knowledge` (CRUD), `/api/knowledge-gaps` (agregado), `/api/settings`
  (draft/publish), `/api/platform/legal` y `/api/public/legal`, `/api/health`.
- **Dashboard:** login, cambiar contraseña, Panel (5 stats), Conversaciones
  (tabla + filtro owner), detalle de conversación (polling 5s, takeover,
  responder), Clientes (tabla leads), Conocimiento (CRUD), Configuración (flags
  + JSON borrador/publicar), Contenido legal (admin/legal), páginas legales.
- **Datos:** conversations `owner` (`automated`/`handoff_requested`/
  `human_owned`) y `status` (`open`/`closed`); contacts con `locale` (no
  actualizado por el pipeline); leads con payload de intención/campos; messages
  con estados de entrega; events con alertas/handoffs/leads/knowledge gaps.

### Brechas frente a lo propuesto

- **Bandeja (#23):** endpoints existentes alcanzan para lista/hilo/contexto
  básico y cambio de estado de lead. No hay endpoint de notas internas,
  unread, idioma actualizado, sugerencias ni estados `waiting/resolved`.
- **Asistente (#24):** tabs reutilizan endpoints; `knowledge-gaps` ya tiene API
  pero falta UI; Resumen solo tiene contadores actuales, no tendencias.
- **Configuración (#25):** schema actual soporta formulario estructurado,
  incluyendo `notifications.ownerAlerts` (#47); no requiere API nueva.
- **Preview (#66):** no existe endpoint ni lectura de config/conocimiento en
  borrador para simulación; requiere trabajo de API y UI.
- **Onboarding (#67):** reutiliza settings/knowledge/conexión; el progreso
  puede derivarse del estado real; depende de #24/#25/#66/#69.
- **Bandeja enriquecida (#68):** requiere decisiones de producto y posible
  migración/API para unread, idioma, notas, estados y sugerencias.
- **Workspace (#70):** depende de features de producto aparcadas y de uso real.

## 5. Feature set y secuencia del milestone UI Polish

### Ola 1 — Núcleo UI Polish (bloqueante)

1. **#23 — Bandeja + shell** (Warm Precision base, wordmark real, 2 secciones,
   3-panel, Clientes dentro de Bandeja, filtros fase 1, contexto con leads
   actuales, responsive, menú de cuenta con legales y acceso a Contenido legal).
2. **#24 — Asistente con pestañas** (Resumen con métricas reales y accesos de
   atención, Conocimiento con CRUD + knowledge gaps, Configuración actual,
   preserva enlace/route `/settings/legal`).
3. **#25 — Editor estructurado de configuración** (formularios amigables,
   `ownerAlerts`, validación inline, JSON avanzado colapsable, borrador/publicar).

### Ola 2 — Extensiones UI Polish (después de #23–#25)

4. **#69 — Salud de conexión** (endpoint + indicador en shell/Resumen; sin
   secretos; primera versión derivada de datos existentes).
5. **#66 — Preview del asistente** (simulación sin WhatsApp ni escrituras).
6. **#67 — Onboarding guiado de 7 pasos** (sobre #24/#25/#66/#69).

### Ola 2.5 — Calidad UI transversal (gate final antes de #53)

7. **#71 — Calidad UI transversal:** estados consistentes de carga/error/éxito
   con reintento, accesibilidad (teclado/foco/`aria-live`/contraste) y
   responsive de todas las pantallas nuevas (#23–#25, #66, #67, #69). Cierra
   los hallazgos P2/P3 de la auditoría y es requisito de certificación en #53.
   Planes detallados y revisión adversarial en `docs/planning/ui-polish/`.

### Futuro / requiere discusión antes de implementar

8. **#68 — Enriquecer datos de Bandeja** (unread, idioma, waiting/resolved,
   notas internas, sugerencias): definir semántica, modelo de datos, retención
   y API antes de codificar. Fase 1 (filtros soportados) se absorbe en #23.
9. **#70 — Evolución del workspace** (Customers, Insights, Automations,
   Behavior & languages, Business/Integrations): no bloquea UI Polish; evaluar
   con uso real y features de producto aparcadas (#49–#52).

## 6. Conflictos/inconsistencias que siguen abiertos (requieren decisión)

1. **Filtros “Waiting for customer” / “Resolved”:** no existen estados
   formales; `conversations.status` solo `open/closed` y no hay endpoint para
   cerrar. Decidir si se agregan o se omiten.
2. **Unread:** ¿por conversación o por operador? Con un solo operador puede ser
   por conversación; con multi-agente requiere tabla de lecturas.
3. **Idioma:** `contacts.locale` existe pero el pipeline no lo actualiza; usar
   solo como hint o actualizarlo con `classification.language`.
4. **Notas internas:** nueva tabla con autor/fecha; definir retención y si son
   visibles para todos los roles del tenant.
5. **Sugerencia del asistente:** ¿basada en reglas/lead faltante o en LLM? Debe
   ser sugerencia explícita, nunca fingir acciones ejecutadas.
6. **Overview como home:** se propone Bandeja como `/`; validar si el dueño
   prefiere Overview como primer pantallazo más adelante.
7. **Onboarding obligatorio vs checklist:** para el tenant existente debe ser
   opcional/reanudable, no bloquear la operación.

## 7. Criterios de coherencia para revisar PRs de UI

- Mantener shell de 2 secciones y patrón responsive.
- Usar tokens Warm Precision; no colores/estilos ad-hoc.
- No prometer datos/estados que la API no tenga (mostrar “—” o vacío).
- No exponer secretos ni PII innecesaria en health/contexto/logs.
- Preservar login, cambiar contraseña, páginas legales y `/settings/legal`.
- Cada issue conserva su alcance; features nuevos se agregan como issues.

## 8. Cobertura de brechas: issue por hallazgo

| Hallazgo / brecha | Issue | Estado |
|---|---|---|
| Navegación fragmentada, contexto lead en hilo, wordmark real | #23 | UI Polish Ola 1 |
| Panel aislado, conocimiento, pestañas Asistente | #24 | UI Polish Ola 1 |
| Configuración JSON cruda, `ownerAlerts`, validación | #25 | UI Polish Ola 1 |
| Tablas/charts responsivas, estados de carga/error/éxito, `aria-live`, foco/contraste, deuda inline | #71 | UI Polish Ola 2.5 (gate final de #53) |
| Preview del asistente sin efectos secundarios | #66 | UI Polish Ola 2 |
| Guided onboarding 7 pasos | #67 | UI Polish Ola 2 |
| Salud de conexión visible | #69 | UI Polish Ola 2 |
| Unread, idioma actualizado, waiting/resolved, notas internas, sugerencias | #68 | Parqueado (fase 2+, requiere decisiones) |
| Insights, Customers, Automations, Behavior, Business/Integrations | #70 | Parqueado (uso real / #49–#52) |
| Follow-up automático de leads | #51 (mención) | Parqueado; prerrequisitos: plantillas #50 y opt-out real #52; no crear issue ejecutable hasta priorizar |
| Formato de fechas con zona horaria del negocio | #72 | Production Ready V1 (follow-up de #25) |
| Revisión legal y certificación de release | #9, #53 | Production Ready V1 |

Los pendientes que requieren decisión de producto están listados en la sección 6;
no se crean issues ejecutables nuevos hasta resolverlos.
