# Wasistant merged Warm Coral candidate — Stitch prompts (1–3)

> Source for the `warm-coral-merged` prompt set. One prompt = one desktop
> 1440 px screen in the project seeded with `docs/design/stitch-warm-coral-merged/DESIGN.md`
> + `tailwind.config.js`. Use the project `DESIGN.md` semantic tokens (unified
> coral/terracotta brand ramp, Warm Sand vs Soft Charcoal rail, three-surface
> rule, independent semantic status colors). Do not introduce raw hex values,
> fonts or arbitrary radius utilities in prompts. Keep mock data/layout
> consistent with the approved v2 content.

---

## PROMPT 1 — Inicio · Merged Warm Coral

Add a desktop 1440 px **Inicio** screen to this Canvas project using the seeded
DESIGN.md merged candidate. Use the **Warm Sand rail** as the sidebar variant.

- **Shell:** 248 px Warm Sand sidebar with brand block (Brand Solid rounded `W`
  mark with white `W`, **Casa Pelícano** primary text, **Wasistant** secondary
  caption), exact nav order Inicio, Bandeja, Clientes, Catálogo, Conocimiento,
  Asistente, Ayuda, Ajustes; parent items icon + left-aligned label + chevron;
  only active **Inicio** has Brand Soft Fill background + 3 px Brand Solid left
  indicator + primary text semibold; inactive items transparent with Secondary
  text/icons. No item looks like a button unless active. Clear group separators
  using rail divider.
- **Header:** white 64 px sticky header with bottom Hairline border. Left:
  sidebar toggle + separator + prominent page title `Inicio` in stronger
  semibold hierarchy; right: explicit semantic health pill `Asistente activo`
  with Success dot/text on success soft fill, and a clearly defined white
  account control with border/hover/focus, `CM` avatar, `Carlos Mendoza`,
  chevron. Health and account are visually distinct groups.
- **Page header/content:** greeting `Hola, Carlos Mendoza · Estado actual de tu
  asistente y accesos rápidos.`, freshness `Actualizado hace 2 min · Último
  evento: hoy, 09:42`, actions secondary outline `Actualizar resumen` and
  primary Brand Solid `✦ Probar asistente` with white text. Avoid duplicate
  noisy controls; keep content hierarchy tight.
- **Prioritized attention queue** (`Requiere tu atención`, `3 acciones
  pendientes`) is the dominant panel. Use **one accent per row**, not full
  flooded row backgrounds with multiple competing pills/borders:
  1. Warning left stripe + compact `Espera atención` badge (not a yellow flood):
     `1 conversación · Esperando 12 min`, `Atiende conversaciones que esperan a
     una persona`, Sophia Miller (+1 415 555 0137, EN) allergy question waiting
     for human, primary Brand Solid action `Abrir Bandeja` with white text.
  2. `Solicitud recibida, no confirmada · 1 pendiente`, `Revisa la solicitud de
     reserva por confirmar`, Ana López Viernes 20 at 20:30 for 4 people,
     secondary/outline action `Revisar solicitud`.
  3. `2 preguntas sin respuesta · 2 borradores`, `Mejora tu conocimiento`,
     secondary/outline `Abrir Conocimiento`.
- **Operational summary** (`Resumen operativo`, Casa Pelícano): use a **flat
  grouped layout with spacing and single dividers — no nested bordered cards
  inside bordered groups**. Groups:
  - Actividad operativa: Conversaciones abiertas 4 (2 con asistente · 1 con
    atención humana), Clientes nuevos 3.
  - Acciones pendientes: Handoffs activos 1 (links Requieren atención ·
    Conmigo), Reservas por confirmar 1 (Ana López · Viernes 20), Mejora de
    conocimiento 2 / 2 (2 sin respuesta 30 días · 2 borradores).
  - Contexto del sistema: Fallos registrados (histórico) 0.
  Use stronger typographic metric scale, clear grouping, no card-inside-card
  noise.
- **Balanced 12-column layout:** action queue full-width dominant. Below, align
  the left operational summary and right **Estado del asistente** panel in a
  balanced grid so there is no large L-shaped empty void beneath the health
  panel. Assistant health is secondary, concise, aligned in height/rhythm with
  the summary: `Asistente activo` state, `Canal de WhatsApp: Activo`, `Última
  respuesta correcta: hoy, 09:42`, `Errores recientes: Sin fallos recientes`,
  `Versión publicada: v3`, link `Ver estado del servicio`.
- Keep Plus Jakarta Sans, compact radii, restrained elevation, visible hairline
  borders, no charts/fake controls/mobile frames.

---

## PROMPT 2 — Bandeja · Merged Warm Coral (Warm Sand rail)

Add a desktop 1440 px **Bandeja** screen to the same project using the merged
candidate DESIGN.md and the **Warm Sand rail** sidebar. This is a high-density
stress test: preserve the three-column full-height operational layout from v2,
but apply the unified brand ramp and three-surface rule rigorously.

- **Shell:** Warm Sand 248 px sidebar (Bandeja active with Brand Soft Fill + 3 px
  Brand Solid indicator, primary text semibold; inactive Secondary text/icons),
  white 64 px sticky header with `Bandeja` title, semantic `Asistente activo`
  pill, defined account control. No page header or exterior padding; full-height
  viewport layout below header with no page scroll and independent scroll in
  each column.
- **Three surfaces:** conversation list rail = Warm Sand or subtle inset with
  hairline/strong column divider; conversation workspace = crisp White; context
  rail = Subtle Inset Panel `inset` with 1 px border; active selected
  conversation row = Brand Soft Fill + 3 px Brand Solid left indicator; avoid
  competing borders/pills.
- **Conversation list rail (~328 px):** title `Conversaciones` + `5 abiertas`;
  single-line horizontally scrollable compact filter chips (`Todas` active with
  Brand Soft Fill / primary text or brand indicator, `Asistente`, `Atención`,
  `Conmigo`); search `Buscar conversaciones…`; list rows not cards:
  - Sophia Miller (attention row): **one Warning accent** — either 3 px Warning
    left stripe with calm white/inset row + compact `Espera atención` badge;
    `12 min`, EN, peanut allergy preview; keep row background calm, not flooded
    yellow.
  - Ana López selected (Brand Soft Fill + left indicator), preview reservation
    request, owner `Asistente`.
  - Roberto Martínez, Elena Gómez (`La atiende una persona` with Human indigo
    dot/soft indicator), Mark Davis.
- **Conversation workspace (dominant, white):** header Ana López,
  `+52 662 555 0142`, `Asistente` ownership with brand dot; actions secondary
  `Contexto` and primary Brand Solid `Tomar conversación`. Clear ownership
  transition banner using subtle brand/soft or inset styling (not saturated
  warning): `El asistente responde automáticamente. Toma la conversación para
  responder. El asistente no responderá mientras tanto.` Messages: customer
  bubbles White + Strong Border; assistant bubbles Brand Soft Fill with primary
  text and `✦`; compact sender/time captions; grouped spacing. Dedicated
  `Solicitud capturada` structured block distinct from message bubbles:
  `Solicitud recibida, no confirmada` Warning soft text/badge, fields Intención
  Reserva, Fecha Viernes 20, Hora 20:30, Personas 4. Read-only composer anchored
  at bottom with clear disabled styling.
- **Context rail (~336 px, Subtle Inset Panel):** collapsible header `Contexto`
  + `Ocultar`; sections separated by single dividers, not nested bordered cards:
  Contacto (Nombre, Teléfono, Último mensaje, Conversación desde); Cliente ·
  relación y ciclo (lifecycle select `Nuevo`, link `Ver clientes`); Intención
  actual (Reserva, Viernes 20, Hora 20:30, Personas 4, `Solicitud recibida, no
  confirmada` Warning soft callout, action `Revisar solicitud en Clientes`).
  No fake `Abrir conversación` link.
- Validate contrast/scannability at 1440×1000; no mobile frames.

---

## PROMPT 3 — Bandeja · Merged Warm Coral (Soft Charcoal rail alternative)

Add a desktop 1440 px **Bandeja — Soft Charcoal rail** variant to the same
project using the merged candidate DESIGN.md. Keep **exactly the same content,
layout, columns, states, buttons, bubbles, badges and mock data** as Prompt 2;
change only the sidebar rail to the **Soft Charcoal** rail alternative defined
in DESIGN.md for direct comparison.

- **Sidebar:** 248 px Soft Charcoal rail (`nav` surface), white tenant/brand
  block with Brand Solid `W` mark, exact nav order and left-aligned parent
  labels; inactive items use Inverse Muted text/icons with verified contrast;
  active Bandeja item uses charcoal selected surface + 3 px Brand Solid left
  indicator + white semibold text + brand icon; neutral charcoal dividers,
  no flooded backgrounds on inactive items.
- **Everything else identical:** white 64 px sticky header, warm paper canvas,
  white conversation workspace, subtle inset context rail, same filter chips,
  same rows/attention accent rule (one Warning accent), same Brand Soft Fill
  selected row, same Brand Soft Fill assistant bubbles, same customer white +
  strong border bubbles, same ownership banner, same structured captured request
  block, same context sections, same bottom composer, same full-height
  independent column scroll and 1440×1000 viewport fit.
- Do not change content or invent additional controls; this screen exists to
  compare rail contrast/weight against the Warm Sand Bandeja.
