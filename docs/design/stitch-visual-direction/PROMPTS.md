# Wasistant visual direction exploration — Stitch prompts (1–2)

> Source for the `visual-direction` prompt set in
> `design-system/preview/stitch.mjs`. Each direction is generated in its own
> Canvas project seeded with that direction's `DESIGN.md` + `tailwind.config.js`.
> One prompt = one desktop 1440 px screen. Use the project `DESIGN.md` for every
> color, surface, typography, radius, spacing and component decision; do not add
> raw hex values, font names or arbitrary radius utilities to prompts. Keep the
> mock dataset and layout identical across directions so only the visual
> direction differs.

---

## PROMPT 1 — Design System Board

Add a desktop 1440 px **visual direction design-system board** to this Canvas
project using the seeded `DESIGN.md` direction. Spanish UI labels with English
component annotations are fine; this is a reference board, not an application
screen. Do not mix in the teal direction or other directions.

Show these groups clearly:

1. **Palette and surfaces:** the direction's application workspace, navigation
   surface, white/warm header, primary content surface, secondary/subtle
   surface, selected tint, brand coral accent, accessible primary action color,
   warm charcoal/ink, muted text, and visible borders. Show the four functional
   layers side by side (workspace, sidebar, header, cards) with a short note on
   how they separate without relying on shadows.
2. **Sidebar and header variations:** a primary 248 px sidebar state with the
   direction's navigation surface, brand block `W` mark + **Casa Pelícano** +
   **Wasistant**, exact nav order (Inicio, Bandeja, Clientes, Catálogo,
   Conocimiento, Asistente, Ayuda, Ajustes), parent items with icon +
   left-aligned label + chevron, active Inicio state with the direction's
   selected surface/left accent, and an inset showing Conocimiento expanded with
   Preguntas active. Show the 64 px white/warm header with sidebar toggle,
   section title `Inicio`, explicit `Asistente activo` health indicator and
   clearly defined `CM · Carlos Mendoza` account control. For direction 03
   (charcoal sidebar), include an alternate light-sidebar note only as a
   comparison variant, with dark charcoal as the primary. For directions 01/02,
   do not default to a dark sidebar.
3. **Typography hierarchy:** Plus Jakarta Sans roles Display, Heading 1,
   Heading 2, Heading 3, Body, Secondary, Caption and Overline with Spanish
   examples (page title, section title, reservation detail, customer row,
   metadata).
4. **Buttons and interaction states:** primary action in the direction's
   accessible burnt-orange/terracotta solid with white text; secondary; outline;
   ghost/tertiary; destructive; hover, focus-visible ring, disabled and loading
   examples. Show a coral brand/highlight accent example used as a non-text
   accent, never as white-text body button background.
5. **Cards and content treatments:** show the difference between a primary
   workspace (not every row in a card), a grouped panel, compact catalog item
   card, selected row with left accent, attention row, and secondary panel on
   the direction's subtle surface.
6. **Operational vs configuration status families:** separate examples for
   operational status badges (Disponible/No disponible, Publicada/Borrador,
   ES/EN/Solo ES/Falta traducción), attention callouts (`Requiere atención`,
   `Solicitud recibida, no confirmada`, `Faltan datos`, `Alérgenos sin revisar`),
   inline ownership indicators (`Asistente` brand-action dot, `Espera atención`
   amber, `La atiende una persona` indigo), configuration lifecycle statuses
   (`Producción · v3`, `Borrador v4 · No publicado`, `Cambios sin guardar`,
   publish failure), and system health rows for assistant/channel/services.
   Brand coral/orange must not replace success/warning/error semantics.
7. **Form controls and catalog allergen semantics:** text input, select,
   textarea, switch, checkbox with visible focus, helper and error states; show
   catalog item examples with **allergen declaration** separated from **review
   status** (`Alérgenos declarados: Pescado`, `Sin alérgenos declarados`,
   `Declaración incompleta` vs `Revisada`, `Pendiente de revisión`), noting that
   “sin alérgenos declarados” is not equivalent to allergen-free.

Keep the board organized, calm and legible; no mobile frames.

---

## PROMPT 2 — Inicio Warm Hospitality Composition

Add a desktop 1440 px **Inicio** screen to the same project using the seeded
`DESIGN.md` direction and the shared shell established on the design-system
board. This screen must use the exact same content, layout, hierarchy and mock
data as the v2 Inicio screen so the three directions can be compared fairly;
only visual direction/palette/surface/shell treatment changes.

- **Shell:** 248 px sidebar on the direction's navigation surface with brand
  block (burnt-orange/terracotta `W` mark, Casa Pelícano, Wasistant), nav order
  and left-aligned parent labels, active Inicio with the direction's selected
  surface/left accent. White/warm 64 px header with sidebar toggle, `Inicio`,
  explicit `Asistente activo` pill and clearly defined `CM · Carlos Mendoza`
  account control. For direction 03, use the dark charcoal sidebar as primary;
  for 01/02 use the light warm stone/cream sidebar.
- **Page header:** title `Inicio`, description `Hola, Carlos Mendoza · Estado
  actual de tu asistente y accesos rápidos.`, freshness line `Actualizado hace
  2 min · Último evento: hoy, 09:42`, actions secondary/outline `Actualizar
  resumen` and primary action `✦ Probar asistente` in the direction's
  accessible primary action color.
- **Prioritized attention queue** is the strongest visual element:
  `Requiere tu atención` panel with `3 acciones pendientes`; first row amber/
  orange attention treatment and left accent: `Espera atención · 1 conversación
  · Esperando 12 min` / `Atiende conversaciones que esperan a una persona` /
  Sophia Miller allergy question waiting for human; primary/clear destination
  `Abrir Bandeja`. Second row `Solicitud recibida, no confirmada · 1 pendiente`
  / `Revisa la solicitud de reserva por confirmar` / Ana López Friday 20 at
  20:30 for 4 / `Revisar solicitud`. Third row knowledge: `2 preguntas sin
  respuesta · 2 borradores` / `Mejora tu conocimiento` / `Abrir Conocimiento`.
  Make actions requiring intervention visually distinct from informational
  metrics.
- **Operational summary** grouped panel (`Resumen operativo` + Casa Pelícano):
  - Actividad operativa: Conversaciones abiertas 4 (2 con asistente · 1 con
    atención humana), Clientes nuevos 3.
  - Acciones pendientes: Handoffs activos 1 (links Requieren atención ·
    Conmigo), Reservas por confirmar 1 (Ana López · Viernes 20), Mejora de
    conocimiento 2 / 2 (2 sin respuesta 30 días · 2 borradores).
  - Contexto del sistema: Fallos registrados (histórico) 0.
  Use clearer typographic differentiation for metric values vs labels; avoid
  equal-weight glossy cards and avoid long explanatory paragraphs competing
  with numbers.
- **Assistant health panel** secondary to the queue: explicit `Asistente
  activo` state, separate rows `Canal de WhatsApp: Activo`, `Última respuesta
  correcta: hoy, 09:42`, `Errores recientes: Sin fallos recientes`, `Versión
  publicada: v3`, link `Ver estado del servicio`.
- Use the direction's charcoal/coral/warm surfaces with stronger separation
  between header, workspace, primary cards and secondary panels; borders
  visible; shadows only for real elevation. Do not add charts, fake controls or
  mobile frames.
