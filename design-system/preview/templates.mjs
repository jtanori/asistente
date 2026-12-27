const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}[character]));

const badge = (text, tone = "") => `<span class="badge ${tone}">${escapeHtml(text)}</span>`;
const button = (label, tone = "secondary", options = {}) => `<button type="button" class="btn btn-${tone} ${options.className ?? ""}" ${options.disabled ? "disabled" : ""}>${options.icon ? `<span aria-hidden="true">${options.icon}</span>` : ""}${escapeHtml(label)}</button>`;
const linkButton = (label, href = "#", tone = "secondary") => `<a class="btn btn-${tone}" href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
const avatar = (name, tone = "") => `<span class="avatar ${tone}" aria-hidden="true">${escapeHtml(name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase())}</span>`;
const field = (label, value = "", options = {}) => {
  const id = options.id ?? `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const control = options.textarea
    ? `<textarea class="textarea" id="${id}" placeholder="${escapeHtml(options.placeholder ?? "")}">${escapeHtml(value)}</textarea>`
    : options.select
      ? `<select class="select" id="${id}">${(options.options ?? []).map((option) => `<option ${option === value ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}</select>`
      : `<input class="input" id="${id}" value="${escapeHtml(value)}" placeholder="${escapeHtml(options.placeholder ?? "")}" ${options.type ? `type="${escapeHtml(options.type)}"` : ""} ${options.disabled ? "disabled" : ""}>`;
  return `<div class="field"><label class="label" for="${id}">${escapeHtml(label)}</label>${control}${options.help ? `<span class="help">${escapeHtml(options.help)}</span>` : ""}${options.error ? `<span class="error-text">${escapeHtml(options.error)}</span>` : ""}</div>`;
};
const card = (title, body, options = {}) => `<section class="card ${options.className ?? ""}">${title ? `<div class="card-head"><div><h2>${escapeHtml(title)}</h2>${options.subtitle ? `<p class="muted small flush">${escapeHtml(options.subtitle)}</p>` : ""}</div>${options.action ? `<div class="card-action">${options.action}</div>` : ""}</div>` : ""}${body}</section>`;
const pageHead = (title, subtitle, actions = "") => `<div class="page-head"><div><h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p></div>${actions ? `<div class="row wrap">${actions}</div>` : ""}</div>`;
const notice = (text, tone = "") => `<div class="notice ${tone}" role="status">${escapeHtml(text)}</div>`;
const empty = (title, text, action = "") => `<div class="empty"><strong>${escapeHtml(title)}</strong><p>${escapeHtml(text)}</p>${action}</div>`;
const skeleton = () => `<div aria-label="Cargando"><div class="skeleton medium"></div><div class="skeleton"></div><div class="skeleton short"></div></div>`;

const navItems = [
  ["home", "Inicio", "⌂"],
  ["inbox", "Bandeja", "💬"],
  ["reservations", "Reservas", "▣"],
  ["menu", "Menú", "☰"],
  ["knowledge", "Conocimiento", "✦"],
  ["assistant", "Asistente", "⚙"],
];

function sidebar(activeGroup) {
  const primary = navItems.map(([group, label, icon]) => `<li><a class="nav-item ${activeGroup === group ? "active" : ""}" href="#${group}"><span><span aria-hidden="true">${icon}</span> ${label}</span>${group === "inbox" ? badge("2", "warning") : group === "reservations" ? badge("1", "outline") : ""}</a></li>`).join("");
  return `<aside class="sidebar" aria-label="Navegación principal"><div class="brand"><span class="brand-mark" aria-hidden="true">✦</span><span class="brand-text">Wasistant</span></div><div class="tenant"><strong>Casa Pelícano</strong><span>Restaurante</span></div><div class="nav-label">ATENDER</div><ul class="nav-list">${primary}</ul><div class="sidebar-bottom">${linkButton("✦ Probar asistente", "#probar", "secondary")}<a class="nav-item ${activeGroup === "settings" ? "active" : ""}" href="#settings"><span>⚙ Ajustes</span></a><div class="account">${avatar("Carlos Mendoza")}<div><strong>Carlos Mendoza</strong><span>Propietario</span></div></div></div></aside>`;
}

function bottomNav(activeGroup) {
  const items = [["home", "Inicio", "⌂"], ["inbox", "Bandeja", "💬"], ["reservations", "Reservas", "▣"], ["menu", "Menú", "☰"], ["more", "Más", "⋯"]];
  return `<nav class="bottom-nav" aria-label="Navegación móvil">${items.map(([group, label, icon]) => `<a class="${activeGroup === group || (group === "more" && ["knowledge", "assistant", "settings"].includes(activeGroup)) ? "active" : ""}" href="#${group}"><span class="nav-icon" aria-hidden="true">${icon}</span><span>${label}</span></a>`).join("")}</nav>`;
}

function statusPill(text = "Activo", tone = "success") {
  return `<span class="badge ${tone} status-pill">● ${escapeHtml(text)}</span>`;
}

function shell(entry, content, options = {}) {
  const mobile = entry.device === "MOBILE";
  const activeGroup = options.activeGroup ?? entry.group.toLowerCase();
  const title = options.title ?? entry.group;
  const topbarTitle = content.includes("<h1")
    ? `<div class="topbar-title">${escapeHtml(title)}</div>`
    : `<h1 class="topbar-title">${escapeHtml(title)}</h1>`;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="design-fixture" content="true"><title>${escapeHtml(entry.title)} · Wasistant</title><link rel="stylesheet" href="./preview.css"></head><body class="${mobile ? "mobile" : ""}"><div class="fixture-only">Static design fixture; no application routes or real integrations.</div><div class="shell">${sidebar(activeGroup)}<div class="app"><header class="topbar">${topbarTitle}<div class="topbar-actions">${statusPill(options.status ?? "Activo", options.statusTone ?? "success")}${options.draft ? `<span class="badge warning">3 cambios sin publicar · Revisar</span>` : ""}${linkButton("✦ Probar asistente", "#probar", "secondary")}${avatar("Carlos Mendoza")}</div></header><main class="main">${content}</main></div></div>${bottomNav(activeGroup)}</body></html>`;
}

function publicShell(entry, content) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="design-fixture" content="true"><title>${escapeHtml(entry.title)} · Wasistant</title><link rel="stylesheet" href="./preview.css"></head><body class="${entry.device === "MOBILE" ? "mobile" : ""}"><header class="topbar"><a class="brand" href="#"><span class="brand-mark" aria-hidden="true">✦</span><span>Wasistant</span></a><div class="topbar-actions">${linkButton("Iniciar sesión", "#login", "secondary")}</div></header><main class="main">${content}</main></body></html>`;
}

function metrics() {
  return `<div class="metric-grid">${[["18", "Solicitudes recibidas"], ["11", "Confirmadas por el equipo"], ["6", "Fuera de horario"], ["24", "Atendidas por el asistente"]].map(([value, label]) => `<div class="card metric"><span class="metric-label">${label}</span><strong class="metric-value">${value}</strong><span class="tiny muted">Esta semana</span></div>`).join("")}</div>`;
}

function humanCard() {
  return card("Necesitan una persona", `<div class="row">${avatar("Sophia Miller", "attention")}<div class="list-item-main"><strong>Sophia Miller · EN</strong><span>esperando 12 min</span></div>${badge("Necesita atención", "warning")}</div><p class="mt">Pregunta sobre alergia</p>${button("Abrir chat", "primary")}`, { className: "warning", action: badge("1", "warning") });
}

function reservationCard() {
  return card("Reservas por confirmar", `<div class="row">${avatar("Ana López")}<div class="list-item-main"><strong>Ana López · ES</strong><span>esperando 3 min</span></div>${badge("Por confirmar", "warning")}</div><p class="mt"><strong>Viernes 20 · 20:30 · 4 comensales</strong><br><span class="muted">Terraza · Solicitud completa</span></p><div class="row-between"><a href="#reservations" class="small">1 solicitud incompleta · Falta fecha u hora</a>${button("Revisar", "primary", { className: "btn-small" })}</div>`, { action: badge("1", "outline") });
}

function knowledgeCard() {
  return card("Por enseñar · 3", `<ul class="list">${[["¿Tienen opciones sin gluten?", "6"], ["Is there a kids’ menu?", "4"], ["¿Aceptan mascotas?", "2"]].map(([question, count]) => `<li class="list-item"><div class="list-item-main"><strong>${question}</strong><span>×${count} · Sin respuesta aprobada</span></div>${button("Enseñar", "secondary", { className: "btn-small" })}</li>`).join("")}</ul><a href="#knowledge" class="small">Ver todas →</a>`, { action: badge("3", "outline") });
}

function renderHome(entry) {
  const attention = entry.variant === "attention";
  const content = `<div class="stack">${attention ? notice("Sophia Miller espera 12 min: pregunta sobre alergia. Abrir la conversación antes que la confirmación administrativa.", "warning") : ""}${pageHead("Buenos días, Carlos", "Tu asistente atendió 24 conversaciones esta semana. · Jueves 25 de diciembre · America/Hermosillo")}${humanCard()}${reservationCard()}<section><div class="row-between mb"><h2>Esta semana</h2><div class="tabs"><span class="tab active">7 días</span><span class="tab">30 días</span></div></div>${metrics()}</section><div class="grid grid-main">${knowledgeCard()}${card("Menú por revisar", `<p><strong>2 platillos</strong> necesitan revisión.</p><p class="muted">1 próximo a vencer.</p>${button("Revisar menú", "secondary")}`, { action: badge("2", "warning") })}</div></div>`;
  return shell(entry, content, { activeGroup: "home", title: "Inicio" });
}

const conversations = [
  { name: "Ana López", time: "10:14", preview: "¿Tienen disponibilidad para el viernes?", tone: "", status: "Por confirmar" },
  { name: "Sophia Miller", time: "10:05", preview: "I'm allergic to nuts. Is this safe?", tone: "urgent", status: "Necesita atención" },
  { name: "Roberto Martínez", time: "09:42", preview: "¿Cuál es su horario?", tone: "", status: "✦ Asistente IA" },
  { name: "Elena Gómez", time: "09:15", preview: "Quiero cambiar mi reserva.", tone: "human-owned", status: "Persona (Tú)" },
];

function conversationList(selected = "Ana López") {
  return `<div class="card flush-card"><div style="padding:16px"><div class="row-between"><h2>Bandeja</h2>${badge("2", "warning")}</div><input class="input" aria-label="Buscar conversación o teléfono" placeholder="Buscar conversación o teléfono..."><div class="tabs mt"><span class="tab active">Todas</span><span class="tab">Requieren atención</span><span class="tab">Asistente</span><span class="tab">Conmigo</span></div></div><ul class="list" style="padding:0 10px 10px">${conversations.map((conversation) => `<li class="list-item ${conversation.tone} ${selected === conversation.name ? "selected" : ""}">${avatar(conversation.name, conversation.tone === "urgent" ? "attention" : conversation.tone === "human-owned" ? "human" : "")}<div class="list-item-main"><div class="row-between"><strong>${conversation.name}</strong><span class="tiny muted">${conversation.time}</span></div><span>${conversation.preview}</span><span class="tiny">${conversation.status}</span></div></li>`).join("")}</ul></div>`;
}

function thread(selected = "Ana López") {
  const human = selected === "Sophia Miller";
  return `<section class="card flush-card"><div style="padding:16px;border-bottom:1px solid var(--border)"><div class="row-between"><div class="row">${avatar(selected, human ? "attention" : "")}<div><strong>${selected}</strong><div class="tiny muted">+52 55 1234 5678 · ${human ? "EN" : "ES"}</div></div></div>${human ? badge("⚠ Necesita atención", "warning") : badge("Por confirmar", "warning")}</div></div><div class="chat">${human ? `<div class="bubble">I'm allergic to nuts. Is this dish safe?</div><div class="divider">⚠ Pidió hablar con una persona · 10:05</div>` : `<div class="bubble">¿Tienen disponibilidad para una mesa el viernes 20 a las 20:30 para 4 personas?<span class="time">10:14</span></div><div class="bubble ai">✦ ¡Hola, Ana! Puedo tomar tu solicitud. ¿A nombre de quién la registro?<span class="time">10:14</span></div><div class="bubble">Ana López.<span class="time">10:15</span></div><div class="bubble ai">✦ Recibí tu solicitud: viernes 20, 20:30, 4 personas. <strong>Aún no está confirmada</strong>; el equipo te confirmará por este chat.<span class="time">10:15</span></div>`}</div><div class="composer"><span>✦ ${human ? "El cliente requiere un operador humano." : "El asistente está atendiendo. Tómala para responder tú."}</span>${button("Tomar conversación", "primary")}</div></section>`;
}

function contextPanel(selected = "Ana López") {
  const human = selected === "Sophia Miller";
  return `<aside class="stack"><div class="context-card"><div class="row-between"><strong>${selected}</strong>${avatar(selected, human ? "attention" : "")}</div><p class="tiny muted">+52 55 1234 5678 · ${human ? "EN" : "ES"}</p>${badge(human ? "Necesita atención" : "Por confirmar", human ? "warning" : "outline")}</div><div class="context-card"><h4>${human ? "POR QUÉ SE ESCALÓ" : "DATOS CAPTURADOS"}</h4>${human ? `<p>Pregunta sobre alergia. Seguridad alimentaria.</p>` : `<dl class="kv"><dt>Fecha</dt><dd>Viernes 20</dd><dt>Hora</dt><dd>20:30</dd><dt>Personas</dt><dd>4</dd><dt>Nombre</dt><dd>Ana López</dd></dl><div class="card-footer small">✓ Completo</div>`}</div><div class="context-card"><h4>ACTIVIDAD</h4><ul class="timeline"><li>${human ? "Pregunta recibida 10:05" : "Solicitud creada 10:15"}</li><li>${human ? "Escalado a persona 10:05" : "Enviada a Reservas 10:15"}</li></ul><a href="#${human ? "inbox" : "reservations"}" class="small">Abrir en ${human ? "Bandeja" : "Reservas"} →</a></div></aside>`;
}

function renderInbox(entry) {
  const human = entry.variant === "human";
  const selected = human ? "Sophia Miller" : "Ana López";
  if (entry.device === "MOBILE") {
    const content = `<div class="stack">${pageHead("Bandeja", "Conversación de Ana López", button("Detalles", "secondary"))}<div class="row">${linkButton("←", "#inbox", "ghost")}${avatar("Ana López")}<strong>Ana López</strong>${badge("Por confirmar", "warning")}</div>${thread("Ana López")}<div class="card"><h3>Detalles</h3><p class="muted small">La hoja de detalles contiene los datos capturados y la actividad.</p></div></div>`;
    return shell(entry, content, { activeGroup: "inbox", title: "Bandeja" });
  }
  return shell(entry, `<div class="grid grid-inbox">${conversationList(selected)}${thread(selected)}${contextPanel(selected)}</div>`, { activeGroup: "inbox", title: "Bandeja", draft: false });
}

const reservationRows = [
  ["Ana López", "Por confirmar", "Viernes 20 · 20:30 · 4 comensales", "warning"],
  ["Lucía Ramírez", "En seguimiento", "Sábado 21 · 14:00 · 2 comensales", "outline"],
  ["Tom Becker", "Confirmada", "Domingo 22 · 13:30 · 2 comensales", "success"],
];

function reservationList(incomplete = false) {
  return `<div class="card flush-card"><div style="padding:16px"><div class="row-between"><h2>Reservas</h2><div class="tabs"><span class="tab active">Por confirmar</span><span class="tab">Todas</span></div></div><div class="row-between mt"><input class="input" aria-label="Buscar reservas" placeholder="Buscar..."><div class="tabs"><span class="tab active">≡ Lista</span><span class="tab">▦ Tablero</span></div></div></div><ul class="list" style="padding:0 10px 10px">${reservationRows.map(([name, status, detail, tone]) => `<li class="list-item ${name === "Ana López" ? "selected" : ""}">${avatar(name)}<div class="list-item-main"><strong>${name}</strong><span>${detail}</span></div>${badge(status, tone)}</li>`).join("")}<li class="list-item" style="opacity:.72">${avatar("Mark Davis", "attention")}<div class="list-item-main"><strong>Mark Davis</strong><span>Falta fecha u hora</span></div>${badge("Incompleta", "warning")}</li></ul>${incomplete ? `<div style="padding:0 16px 16px">${notice("1 solicitud incompleta · Falta fecha u hora. No se mezcla con las solicitudes listas para revisión.", "warning")}</div>` : ""}</div>`;
}

function reservationDetail() {
  return `<section class="stack">${card("Ana López", `<div class="row-between"><div><strong>+52 55 1234 5678 · ES</strong><div class="mt">${badge("Por confirmar", "warning")}</div></div>${linkButton("💬 Abrir conversación", "#inbox", "primary")}</div>`, { action: badge("Por confirmar", "warning") })}${card("SOLICITUD", `<dl class="kv"><dt>Fecha</dt><dd>Viernes 20</dd><dt>Hora</dt><dd>20:30</dd><dt>Personas</dt><dd>4</dd><dt>Nombre</dt><dd>Ana López</dd><dt>Área</dt><dd>Terraza</dd></dl>`)}${card("ACTIVIDAD", `<ul class="timeline"><li>Capturado por el asistente · 10:15</li><li>Enviada a Reservas · 10:15</li><li>Esperando revisión del equipo</li></ul>`)}${card("Acciones del equipo", `<div class="row wrap">${button("Confirmar", "primary")}${button("Proponer otra hora", "secondary")}${button("Sin lugar", "ghost")}</div><p class="small muted mt">La confirmación ocurre aquí, no desde Inicio.</p>`)}</section>`;
}

function renderReservations(entry) {
  const incomplete = entry.variant === "incomplete";
  const content = `${pageHead("Reservas", "Solicitudes de reserva y revisión del equipo", `<div class="tabs"><span class="tab active">Lista</span><span class="tab">Tablero</span></div>`)}${incomplete ? notice("Mark Davis · Falta fecha u hora. Solicitud incompleta, fuera de la cola de confirmación.", "warning") : ""}<div class="grid grid-master">${reservationList(incomplete)}${reservationDetail()}</div>`;
  return shell(entry, content, { activeGroup: "reservations", title: "Reservas" });
}

function renderBoard(entry) {
  const columns = [["Por confirmar", "1", ["Ana López · Viernes 20 · 20:30 · 4"]], ["En seguimiento", "1", ["Lucía Ramírez · Sábado 21 · 14:00 · 2"]], ["Confirmada", "1", ["Tom Becker · Domingo 22 · 13:30 · 2 ✓"]], ["No concretada", "1", ["Elena Gómez · Solicitud no concretada"]]];
  const content = `${pageHead("Reservas", "Vista Tablero · las solicitudes incompletas permanecen separadas", `<div class="tabs"><span class="tab">≡ Lista</span><span class="tab active">▦ Tablero</span></div>`)}<div class="board">${columns.map(([title, count, cards]) => `<section class="board-column"><h3>${title} <span class="badge outline">${count}</span></h3>${cards.map((text) => `<div class="board-card"><strong>${text.split(" · ")[0]}</strong><p class="small muted">${text.split(" · ").slice(1).join(" · ")}</p>${button("Revisar", "secondary", { className: "btn-small" })}</div>`).join("")}</section>`).join("")}</div><div class="mt">${notice("1 solicitud incompleta · Falta fecha u hora · Mark Davis", "warning")}</div>`;
  return shell(entry, content, { activeGroup: "reservations", title: "Reservas · Tablero" });
}

function renderMenu(entry) {
  const variant = entry.variant;
  let body;
  if (variant === "empty") {
    body = card("Menú", empty("Aún no hay platillos", "Agrega tu primer platillo para que el asistente pueda responder sobre el menú.", button("Agregar platillo", "primary")));
  } else if (variant === "loading") {
    body = `<div class="grid grid-2">${Array.from({ length: 4 }, () => card("Cargando platillo", skeleton())).join("")}</div>`;
  } else if (variant === "error") {
    body = card("No pudimos cargar el menú", `<div class="notice error">Ocurrió un error al cargar los datos. Inténtalo de nuevo.</div><div class="row mt">${button("Reintentar", "primary")}${button("Volver", "ghost")}</div>`);
  } else if (variant === "editor") {
    body = `<div class="page-head"><div><h1>Editar platillo</h1><p>Actualiza la descripción, el precio y la información de alergénicos.</p></div>${linkButton("← Volver al menú", "#menu", "ghost")}</div><div class="editor-grid"><div class="stack">${card("INFORMACIÓN DEL PLATILLO", `<div class="stack">${field("Nombre", "Ceviche de pescado")}${field("Descripción", "Pescado fresco, leche de tigre, cebolla morada y cilantro.", { textarea: true })}${field("Categoría", "Platos fuertes", { select: true, options: ["Entradas", "Platos fuertes", "Postres", "Bebidas", "Infantil"] })}<div class="grid grid-2">${field("Precio (MXN)", "280")}${field("Precio (USD)", "16")}</div>${field("Etiquetas", "Sin gluten, Pescado", { help: "Las etiquetas no sustituyen la revisión de alergénicos." })}</div>`)}${card("ALERGÉGENOS Y REVISIÓN", `<div class="row-between"><div><strong>Requiere revisión</strong><p class="small muted flush">No declares que el platillo es seguro para una alergia sin revisión.</p></div>${badge("Pendiente", "warning")}</div><label class="checkbox mt"><input type="checkbox" checked> Revisar ingredientes con el equipo</label></div>`)}</div><div class="stack">${card("VISTA PREVIA", `<div class="dish"><span class="badge primary">Platos fuertes</span><h2 class="mt">Ceviche de pescado</h2><p class="muted">Pescado fresco, leche de tigre, cebolla morada y cilantro.</p><strong class="dish-price">$280 MXN</strong></div>`)}${card("ESTADO", `<p class="small muted">Este es un fixture estático. No se guarda ningún cambio.</p>${badge("Borrador", "outline")}`)}</div></div>`;
  } else {
    const dishes = [
      ["Ceviche de pescado", "Platos fuertes", "Sin gluten · Pescado", "$280", "warning", "Revisión de alergénicos"],
      ["Tacos de pescado", "Platos fuertes", "Sin revisar", "$240", "outline", ""],
      ["Arroz con mariscos", "Platos fuertes", "Mariscos", "$320", "outline", ""],
      ["Flan de coco", "Postres", "Lácteos · Huevo", "$110", "outline", ""],
    ];
    body = `${pageHead("Menú", "Catálogo de Casa Pelícano · 4 platillos de ejemplo", button("Agregar platillo", "primary", { icon: "+" }))}<div class="tabs mb"><span class="tab active">Todos</span><span class="tab">Entradas</span><span class="tab">Platos fuertes</span><span class="tab">Postres</span><span class="tab">Bebidas</span><span class="tab">Infantil</span></div><div class="row-between mb"><input class="input" style="max-width:360px" aria-label="Buscar en el menú" placeholder="Buscar platillo..."><div class="row">${badge("2 por revisar", "warning")}${button("Filtros", "secondary")}</div></div><div class="dish-grid">${dishes.map(([name, category, dietary, price, tone, review]) => `<article class="card dish"><div class="row-between"><span class="badge outline">${category}</span>${review ? badge("Revisión", tone) : ""}</div><h2 class="mt">${name}</h2><p class="muted">${dietary}</p><div class="row-between"><strong class="dish-price">${price} MXN</strong>${linkButton("Editar", "#menu-editor", "secondary")}</div></article>`).join("")}</div>`;
  }
  return shell(entry, body, { activeGroup: "menu", title: variant === "editor" ? "Menú · Editar platillo" : "Menú" });
}

const knowledgeTopics = [
  ["Ubicación", "Location", "Frente al muelle · Av. del Mar 123"],
  ["Horarios", "Hours", "Mar–Dom · 13:00–22:00"],
  ["Reservas", "Reservations", "Solicitud recibida, no confirmada"],
  ["Estacionamiento", "Parking", "Do you have parking?"],
  ["Mascotas", "Pets", "¿Aceptan mascotas?"],
  ["Niños", "Children", "Is there a kids’ menu?"],
];

function renderKnowledge(entry) {
  const variant = entry.variant;
  if (variant === "missing-translation") {
    const body = `${pageHead("Conocimiento", "Revisa la información que el asistente puede usar", button("Agregar tema", "primary"))}<div class="card error-card"><div class="row-between"><div><h2>Falta la traducción EN</h2><p class="muted flush">El tema “Estacionamiento” tiene respuesta ES, pero no EN.</p></div>${badge("Incompleto", "danger")}</div><div class="language-grid mt"><div class="language-panel"><strong>ES</strong><p class="mt">Sí, hay estacionamiento gratuito frente al restaurante.</p></div><div class="language-panel"><span class="error-text">Falta la versión EN</span></div></div></div>`;
    return shell(entry, body, { activeGroup: "knowledge", title: "Conocimiento" });
  }
  if (variant === "gaps") {
    const body = `${pageHead("Por enseñar", "Preguntas sin respuesta aprobada · 3 temas", button("Revisar respuestas", "primary"))}${notice("Estas preguntas todavía no tienen una respuesta aprobada. No las inventes.", "warning")}<div class="stack mt">${[["Mark Davis", "Do you have parking?", "2"], ["Roberto Martínez", "Is there a kids’ menu?", "4"], ["Ana López", "¿Tienen opciones sin gluten?", "6"]].map(([name, question, count]) => `<div class="card"><div class="row-between"><div class="row">${avatar(name)}<div><strong>${name}</strong><div class="small muted">${question}</div></div></div>${badge(`×${count}`, "outline")}</div><div class="row mt">${button("Enseñar", "primary")}${button("Ignorar", "ghost")}</div></div>`).join("")}</div>`;
    return shell(entry, body, { activeGroup: "knowledge", title: "Por enseñar" });
  }
  if (variant === "info") {
    const body = `${pageHead("Información y políticas", "Reglas aprobadas para responder preguntas frecuentes", button("Editar políticas", "secondary"))}<div class="grid grid-2">${[["Ubicación y horario", "Dirección, horarios y zona horaria del restaurante."], ["Reservas", "Capturar solicitud sin confirmar una mesa."], ["Alergias y seguridad", "Escalar siempre a una persona; no prometer que un platillo es seguro."], ["Mascotas y niños", "Responder solo con información aprobada."], ["Pagos y delivery", "No prometer servicios no confirmados."], ["Grupos y eventos", "Capturar la solicitud y derivarla al equipo."]].map(([title, text]) => card(title, `<p class="muted flush">${text}</p>`)).join("")}</div>`;
    return shell(entry, body, { activeGroup: "knowledge", title: "Información y políticas" });
  }
  const body = `${pageHead("Conocimiento", "Base de conocimiento bilingüe · ES / EN", `<div class="tabs"><span class="tab active">Temas</span><span class="tab">Por enseñar</span><span class="tab">Información y políticas</span></div>`)}<div class="row-between mb"><input class="input" style="max-width:360px" aria-label="Buscar conocimiento" placeholder="Buscar tema o pregunta..."><div class="row">${badge("12 temas", "outline")}${button("Agregar tema", "primary")}</div></div><div class="card flush-card"><table class="data-table"><thead><tr><th>Tema</th><th>ES</th><th>EN</th><th>Estado</th><th></th></tr></thead><tbody>${knowledgeTopics.map(([es, en, value], index) => `<tr><td><strong>${es}</strong><div class="tiny muted">${en}</div></td><td>${value}</td><td>${index === 3 ? '<span class="error-text">Falta traducción</span>' : en === "Hours" ? "Mon–Sun · 1:00–10:00 PM" : "Approved answer"}</td><td>${index === 3 ? badge("Incompleto", "danger") : badge("Aprobado", "success")}</td><td>${button("Editar", "ghost", { className: "btn-small" })}</td></tr>`).join("")}</tbody></table></div><div class="mt">${notice("Las respuestas aprobadas se usan en español e inglés. Las preguntas sin respuesta van a Por enseñar.", "")}</div>`;
  return shell(entry, body, { activeGroup: "knowledge", title: "Conocimiento" });
}

function renderAssistant(entry) {
  const variant = entry.variant;
  const sections = [
    ["Personalidad", "Tono cálido, claro y directo.", "reservations"],
    ["Reservas", "Captura la solicitud; no confirmes la mesa.", "reservations"],
    ["Atención humana", "Las alergias y preguntas de seguridad siempre escalan.", "human"],
    ["Si no sabe", "Di que no sabe y ofrece pasar con una persona.", "fallback"],
  ];
  if (entry.device === "MOBILE") {
    const body = `${pageHead("Asistente", "Configuración en móvil", button("Guardar", "primary"))}<div class="stack">${sections.map(([title, text]) => card(title, `<p class="muted">${text}</p><label class="checkbox mt"><input type="checkbox" checked> Activo</label>`)).join("")}</div>`;
    return shell(entry, body, { activeGroup: "assistant", title: "Asistente" });
  }
  const body = `${pageHead("Asistente", "Configura cómo responderá el asistente de Casa Pelícano", `<div class="row">${statusPill("Activo")}${button("Guardar cambios", "primary")}</div>`)}<div class="grid grid-assistant"><nav class="card settings-nav" aria-label="Secciones del asistente">${sections.map(([title], index) => `<a class="settings-link ${index === 0 ? "active" : ""}" href="#assistant">${title}</a>`).join("")}</nav><div class="stack">${card("PERSONALIDAD", `<div class="stack">${field("Tono", "Cálido, claro y directo", { select: true, options: ["Cálido, claro y directo", "Formal", "Informal"] })}${field("Instrucciones", "Responde en español o inglés según el cliente. Sé breve y humano. No confirmes reservas sin revisión del equipo.", { textarea: true })}<label class="checkbox"><input type="checkbox" checked> Usar el nombre del cliente cuando esté disponible</label></div>`)}${card("COMPORTAMIENTO", `<div class="stack">${[["Responder solo con conocimiento aprobado", true], ["Escalar alergias a una persona", true], ["Confirmar reservas automáticamente", false]].map(([label, checked]) => `<label class="checkbox"><input type="checkbox" ${checked ? "checked" : ""}> ${label}</label>`).join("")}</div>`)}</div><aside class="stack">${card("VISTA PREVIA EN VIVO", `<div class="chat"><div class="bubble">¿Tienen opciones sin gluten?</div><div class="bubble ai">✦ Permíteme revisar esa información con el equipo. ¿Quieres que te ayude con una persona?<span class="time">Ahora</span></div></div><p class="tiny muted">Vista previa ilustrativa, no una respuesta real.</p>`)}${card("ESTADO", `${statusPill("Activo")}<p class="small muted mt">El asistente solo usa respuestas aprobadas.</p>`)}</aside></div>`;
  if (variant === "reservations") {
    return shell(entry, `${pageHead("Asistente · Reservas", "Reglas para solicitudes de mesa", linkButton("← Personalidad", "#assistant", "ghost"))}${card("RESERVAS", `<p>El asistente captura fecha, hora, número de personas y nombre.</p><div class="notice warning mt">Solicitud recibida, no confirmada. El equipo decide en Reservas.</div>`)}`, { activeGroup: "assistant", title: "Asistente · Reservas" });
  }
  if (variant === "human") {
    return shell(entry, `${pageHead("Asistente · Atención humana", "Escalamiento y contexto para el equipo", linkButton("← Personalidad", "#assistant", "ghost"))}${card("ATENCIÓN HUMANA", `<p>Las preguntas sobre alergias y seguridad alimentaria siempre se envían a una persona.</p><div class="notice warning mt">Sophia Miller · Pregunta sobre alergia · Esperando 12 min</div>`)}`, { activeGroup: "assistant", title: "Asistente · Atención humana" });
  }
  if (variant === "fallback") {
    return shell(entry, `${pageHead("Asistente · Si no sabe", "Comportamiento cuando no hay una respuesta aprobada", linkButton("← Personalidad", "#assistant", "ghost"))}${card("SI NO SABE", `<p>No inventes información. Reconoce la pregunta y ofrece escalamiento.</p><div class="chat mt"><div class="bubble">¿Tienen opciones veganas?</div><div class="bubble ai">✦ No tengo esa respuesta aprobada. ¿Quieres que un miembro del equipo te ayude?</div></div>`)}`, { activeGroup: "assistant", title: "Asistente · Si no sabe" });
  }
  return shell(entry, body, { activeGroup: "assistant", title: "Asistente" });
}

function renderSimulator(entry) {
  const disconnected = entry.variant === "disconnected";
  if (entry.device === "MOBILE") {
    const body = `${pageHead("Probar asistente", "Conversa con el asistente de Casa Pelícano", statusPill(disconnected ? "Desconectado" : "Activo", disconnected ? "danger" : "success"))}${disconnected ? notice("El asistente está desconectado. Conecta WhatsApp antes de probar.", "warning") : `<div class="phone"><div class="phone-notch"></div><div class="phone-screen"><div class="chat"><div class="bubble ai">✦ ¡Hola! Soy el asistente de Casa Pelícano. ¿En qué te ayudo?</div><div class="bubble">¿Tienen disponibilidad el viernes?</div><div class="bubble ai">✦ Puedo tomar tu solicitud. ¿Para cuántas personas?</div></div></div></div>`}`;
    return shell(entry, body, { activeGroup: "assistant", title: "Probar asistente" });
  }
  const body = `${pageHead("Probar asistente", "Conversa con el asistente en un entorno de prueba", `<div class="row">${statusPill(disconnected ? "Desconectado" : "Activo", disconnected ? "danger" : "success")}${button("Reiniciar", "secondary")}</div>`)}${disconnected ? notice("WhatsApp está desconectado. La prueba es ilustrativa; conecta el canal antes de usar el asistente real.", "warning") : ""}<div class="grid grid-main"><section class="card"><div class="chat" style="min-height:430px">${[["ai", "✦ ¡Hola! Soy el asistente de Casa Pelícano. ¿En qué te ayudo?"], ["user", "¿Tienen disponibilidad para una mesa el viernes?"], ["ai", "✦ Claro. ¿Para cuántas personas y a qué hora?"], ["user", "Somos 4 a las 20:30."], ["ai", "✦ Recibí tu solicitud: viernes, 20:30, 4 personas. Aún no está confirmada; el equipo te confirmará por este chat."]] .map(([tone, text]) => `<div class="bubble ${tone === "ai" ? "ai" : ""}">${text}</div>`).join("")}</div><div class="composer"><label class="checkbox"><input type="checkbox" checked> Simular respuesta del asistente</label><div class="row">${field("Mensaje de prueba", "", { placeholder: "Escribe un mensaje..." })}${button("Enviar", "primary")}</div></div></section><aside class="stack">${card("CONTEXTO DEL CLIENTE", `<dl class="kv"><dt>Nombre</dt><dd>Ana López</dd><dt>Idioma</dt><dd>ES</dd><dt>Canal</dt><dd>WhatsApp</dd></dl>`)}${card("DATOS CAPTURADOS", `<dl class="kv"><dt>Fecha</dt><dd>Viernes 20</dd><dt>Hora</dt><dd>20:30</dd><dt>Personas</dt><dd>4</dd></dl><div class="card-footer">${badge("Solicitud completa", "success")}</div>`)}${card("REGISTRO", `<ul class="timeline"><li>Mensaje recibido</li><li>Solicitud capturada</li><li>Enviada a Reservas</li></ul>`)}</aside></div>`;
  return shell(entry, body, { activeGroup: "assistant", title: "Probar asistente" });
}

const onboardingSteps = [
  { title: "Tu negocio", description: "Cuéntanos lo básico para personalizar el asistente.", fields: [["Nombre del negocio", "Casa Pelícano"], ["Tipo de negocio", "Restaurante"], ["Zona horaria", "America/Hermosillo"]] },
  { title: "Horarios y reglas", description: "Define cuándo atiende y cómo toma solicitudes.", fields: [["Horario de atención", "Martes a domingo · 13:00–22:00"], ["Zona horaria", "America/Hermosillo"]] },
  { title: "Tu menú", description: "Agrega platillos o continúa más tarde.", fields: [["Categoría", "Platos fuertes"], ["Platillo", "Ceviche de pescado"], ["Precio", "$280 MXN"]] },
  { title: "Revisa lo que sabe", description: "Confirma la información que podrá usar el asistente.", fields: [["Ubicación", "Av. del Mar 123"], ["Horarios", "Mar–Dom · 13:00–22:00"], ["Reservas", "Captura solicitud, no confirma"]] },
  { title: "Cómo responderá", description: "Elige el tono y las reglas de escalamiento.", fields: [["Tono", "Cálido, claro y directo"], ["Alergias", "Siempre escalar a una persona"]] },
  { title: "Pruébalo", description: "Haz una prueba con un cliente de ejemplo.", fields: [["Mensaje de prueba", "¿Tienen disponibilidad el viernes?"], ["Resultado", "Solicitud capturada, no confirmada"]] },
  { title: "Revisa, conecta y publica", description: "La configuración queda en borrador hasta que la revises.", fields: [["Resumen", "Casa Pelícano · Restaurante"], ["WhatsApp", "Pendiente de conexión manual"], ["Publicación", "Requiere revisión"]] },
];

function onboardingShell(entry, content, step) {
  const mobile = entry.device === "MOBILE";
  const progress = step === "live" || step === "ready" ? 100 : step === "incomplete" ? 86 : Math.round((Number(step) / 7) * 100);
  const heading = content.includes("<h1") ? "" : `<h1 class="onboarding-title">${escapeHtml(entry.title)}</h1>`;
  const completion = ["live", "ready", "incomplete"].includes(step);
  const headerAction = completion ? `<span class="badge outline">Fixture estático</span>` : linkButton("Guardar borrador", "#onboarding", "ghost");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="design-fixture" content="true"><title>${escapeHtml(entry.title)} · Wasistant</title><link rel="stylesheet" href="./preview.css"></head><body class="${mobile ? "mobile" : ""}"><div class="onboarding"><header class="onboarding-header"><a class="brand" href="#"><span class="brand-mark" aria-hidden="true">✦</span><span>Wasistant</span></a><div class="row"><span class="small muted">Casa Pelícano</span>${headerAction}</div></header><div class="onboarding-progress"><div class="row-between small muted"><span>Configuración de tu asistente</span><span>${progress}%</span></div><div class="progress-track mt"><div class="progress-fill" style="width:${progress}%"></div></div></div><main class="onboarding-body">${heading}${content}</main></div></body></html>`;
}

function renderOnboarding(entry) {
  const variant = entry.variant;
  const stepNumber = Number(variant);
  const step = onboardingSteps[stepNumber - 1] ?? onboardingSteps[6];
  let form;
  if (["1", "2", "3", "4", "5"].includes(variant)) {
    form = card(step.title.toUpperCase(), `<p class="muted">${step.description}</p><div class="stack">${step.fields.map(([label, value], index) => field(label, value, { id: `onboarding-${variant}-${index}`, textarea: label === "Instrucciones" })).join("")}${variant === "2" ? `<label class="checkbox"><input type="checkbox" checked> Capturar solicitudes fuera de horario</label>` : variant === "3" ? `<div class="row">${button("Agregar platillo", "secondary")}${button("Continuar más tarde", "ghost")}</div>` : variant === "5" ? `<label class="checkbox"><input type="checkbox" checked> Escalar alergias a una persona</label>` : ""}</div>` , { className: "onboarding-form" });
  } else if (variant === "6") {
    form = card("PRUÉBALO", `<p class="muted">${step.description}</p><div class="chat">${[["customer", "¿Tienen disponibilidad el viernes?"], ["ai", "✦ Puedo tomar tu solicitud. ¿Para cuántas personas y a qué hora?"], ["customer", "Somos 4 a las 20:30."], ["ai", "✦ Recibí tu solicitud. Aún no está confirmada; el equipo te confirmará por este chat."]].map(([tone, text]) => `<div class="bubble ${tone === "ai" ? "ai" : ""}">${text}</div>`).join("")}</div><div class="row mt">${field("Mensaje de prueba", "¿Tienen disponibilidad el viernes?")}${button("Enviar prueba", "primary")}</div>`, { className: "onboarding-form" });
  } else if (variant === "7") {
    form = `<div class="stack">${card("REVISA TU CONFIGURACIÓN", `<dl class="kv"><dt>Negocio</dt><dd>Casa Pelícano · Restaurante</dd><dt>Tono</dt><dd>Cálido, claro y directo</dd><dt>Reservas</dt><dd>Solicitud recibida, no confirmada</dd></dl>`)}${card("CONECTA WHATSAPP", `<p class="muted">La conexión se realiza de forma manual o con acompañamiento.</p>${button("Conectar WhatsApp", "primary")}${badge("Pendiente", "warning")}`)}${card("PUBLICACIÓN", `<p class="muted">La configuración todavía está en borrador. Revisa los cambios antes de publicar.</p>${badge("Borrador", "outline")}`)}</div>`;
  } else if (variant === "live") {
    form = `<div class="stack">${notice("Fixture del estado en vivo: la configuración está publicada y el asistente está activo en el diseño. La conexión real de WhatsApp requiere verificación manual/concierge.", "success")}${card("ASISTENTE ACTIVO · FIXTURE", `<div class="row-between"><div><h2>Casa Pelícano</h2><p class="muted flush">Respuestas aprobadas · conexión real no verificada</p></div>${statusPill("Activo · fixture")}</div>`)}${card("CONEXIÓN WHATSAPP", `<p class="muted">No se simula una conexión. Complete la verificación manual o concierge antes de operar el canal real.</p>${badge("Pendiente de verificación", "warning")}`)}${card("PRÓXIMO PASO", `<p class="muted">Prueba una conversación en el simulador estático.</p>${button("Probar asistente", "primary")}`)}</div>`;
  } else if (variant === "ready") {
    form = `<div class="stack">${notice("La configuración está lista. Falta conectar WhatsApp para que el asistente esté en vivo.", "warning")}${card("CONEXIÓN PENDIENTE", `<p class="muted">No se simula una conexión. Completa la conexión manual o solicita acompañamiento.</p>${button("Conectar WhatsApp", "primary")}</div>`)}${card("ESTADO", `<dl class="kv"><dt>Configuración</dt><dd>Lista</dd><dt>Publicación</dt><dd>Pendiente</dd><dt>Asistente</dt><dd>No en vivo</dd></dl>`)}</div>`;
  } else {
    form = `<div class="stack">${notice("Quedaron cambios sin guardar. Revisa la configuración antes de continuar.", "warning")}${card("BORRADOR INCOMPLETO", `<p class="muted">Falta confirmar los horarios y las reglas de reservación.</p>${button("Continuar configuración", "primary")}</div>`)}</div>`;
  }
  const summaryNote = variant === "live"
    ? "Estado ilustrativo; no representa una conexión real."
    : variant === "ready"
      ? "Configuración lista; publicación y activación pendientes."
      : variant === "incomplete"
        ? "Borrador incompleto; requiere revisión."
        : "Los cambios se guardan como borrador.";
  const summary = card("RESUMEN", `<div class="row">${avatar("Casa Pelícano")}<div><strong>Casa Pelícano</strong><div class="small muted">Restaurante · ES / EN</div></div></div><div class="card-footer small muted">${summaryNote}</div>`, { className: "onboarding-summary" });
  const actions = variant === "live"
    ? `${linkButton("Volver a Inicio", "#home", "ghost")}${linkButton("Probar asistente", "#simulator", "primary")}`
    : variant === "ready"
      ? `${linkButton("Revisar configuración", "#settings-business", "ghost")}${linkButton("Conectar WhatsApp", "#settings-whatsapp", "primary")}`
      : variant === "incomplete"
        ? `${linkButton("Volver a Inicio", "#home", "ghost")}${linkButton("Continuar configuración", "#onboarding-1", "primary")}`
        : `${linkButton("← Atrás", "#onboarding", "ghost")}${linkButton(stepNumber === 7 ? "Guardar y revisar" : "Continuar", "#onboarding", "primary")}`;
  const content = `<section>${form}</section>${summary}<div class="onboarding-actions" style="grid-column:1/-1">${actions}</div>`;
  return onboardingShell(entry, content, variant);
}

const settingsCopy = {
  business: ["Negocio", "Información general de Casa Pelícano.", [["Nombre", "Casa Pelícano"], ["Tipo", "Restaurante"], ["Dirección", "Av. del Mar 123 · dirección de ejemplo"], ["Zona horaria", "America/Hermosillo"], ["Moneda", "MXN"], ["Idioma predeterminado", "ES"], ["Guardar conversaciones durante", "90 días"]]],
  whatsapp: ["WhatsApp", "Conexión manual o acompañamiento para el canal.", [["Estado", "Pendiente de conexión"], ["Número", "No conectado"], ["Modo", "Manual / concierge"]]],
  alerts: ["Avisos", "Define qué necesita la atención del equipo.", [["Alergias", "Escalar siempre"], ["Reservas incompletas", "Avisar al equipo"], ["Cambios sin publicar", "Recordatorio"]]],
  integrations: ["Integraciones", "Canales y servicios disponibles en esta versión.", [["WhatsApp Business", "Pendiente"], ["Calendario", "No disponible"], ["Pagos", "No disponible"]]],
  health: ["Estado del servicio", "Estado operativo del asistente y del canal.", [["Asistente", "Activo"], ["WhatsApp", "Desconectado"], ["Base de conocimiento", "Actualizada"]]],
  account: ["Cuenta", "Perfil y preferencias de la cuenta.", [["Nombre", "Carlos Mendoza"], ["Correo", "carlos@casapelicano.example"], ["Rol", "Propietario"]]],
  advanced: ["Avanzado", "Opciones técnicas para administración.", [["Zona horaria", "America/Hermosillo"], ["Moneda", "MXN / USD"], ["Idioma predeterminado", "ES"]]],
};

function renderSettings(entry) {
  const variant = entry.variant;
  const dirty = variant === "dirty";
  const key = dirty ? "business" : variant;
  const [title, description, rows] = settingsCopy[key] ?? settingsCopy.business;
  const controls = rows.map(([label, value], index) => {
    if (["alerts"].includes(key)) return `<div class="row-between"><div><strong>${label}</strong><div class="small muted">Notificación operativa</div></div><span class="switch-track ${index !== 1 ? "on" : ""}" aria-hidden="true"></span></div>`;
    if (["whatsapp", "integrations", "health"].includes(key) && index === 0) return `<div class="row-between"><div><strong>${label}</strong><div class="small muted">${value}</div></div>${badge(value, value === "Activo" || value === "Actualizada" ? "success" : value === "Desconectado" ? "danger" : "warning")}</div>`;
    return field(label, value, { id: `settings-${key}-${index}`, disabled: key === "health" });
  }).join("");
  const content = `${pageHead(`Ajustes · ${title}`, description, `<div class="row">${statusPill(key === "health" && rows[1][1] === "Desconectado" ? "Desconectado" : "Activo", key === "health" && rows[1][1] === "Desconectado" ? "danger" : "success")}${button("Guardar cambios", "primary", { disabled: !dirty })}</div>`)}<div class="grid grid-settings"><nav class="card settings-nav" aria-label="Secciones de ajustes">${Object.entries(settingsCopy).map(([id, [label]]) => `<a class="settings-link ${id === key ? "active" : ""}" href="#settings-${id}">${label}</a>`).join("")}</nav><div class="stack">${card(title.toUpperCase(), `<div class="stack">${controls}</div>`)}${key === "whatsapp" ? notice("La conexión de WhatsApp es manual o concierge. Este fixture no simula una conexión.", "warning") : ""}${key === "health" ? notice("Estado ilustrativo: el canal está desconectado y el asistente no está en vivo.", "warning") : ""}</div></div>${dirty ? `<div class="savebar"><span class="small muted">Tienes cambios sin guardar</span>${button("Descartar", "ghost")}${button("Guardar cambios", "primary")}</div>` : ""}`;
  return shell(entry, content, { activeGroup: "settings", title: `Ajustes · ${title}`, draft: dirty });
}

function authShell(entry, content, options = {}) {
  const mobile = entry.device === "MOBILE";
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="design-fixture" content="true"><meta name="login-composition" content="${escapeHtml(options.composition ?? "centered")}"><title>${escapeHtml(entry.title)} · Wasistant</title><link rel="stylesheet" href="./preview.css"></head><body class="${mobile ? "mobile" : ""}"><main class="auth-page"><a class="brand auth-brand" href="#"><span class="brand-mark" aria-hidden="true">✦</span><span>Wasistant</span></a><section class="card auth-card ${options.className ?? ""}" data-composition="${escapeHtml(options.composition ?? "centered")}">${content}</section><p class="small muted auth-footer">Acceso de demostración · sin integración real</p></main></body></html>`;
}

function renderLogin(entry) {
  const error = entry.variant === "error";
  const content = `<div class="auth-heading"><span class="brand-mark" aria-hidden="true">✦</span><h1>Iniciar sesión</h1><p class="muted">Accede a tu panel de Wasistant.</p></div>${error ? `<div class="notice error mb">El correo o la contraseña no son correctos. Inténtalo de nuevo.</div>` : ""}<form class="stack" onsubmit="return false"><div>${field("Correo electrónico", "", { type: "email", placeholder: "tu@negocio.com", error: error ? "Revisa el correo o la contraseña." : undefined })}</div>${field("Contraseña", "", { type: "password", placeholder: "••••••••" })}<label class="checkbox"><input type="checkbox"> Recordarme</label>${button("Entrar", "primary", { className: "btn-large" })}</form><p class="small muted auth-help">Acceso de demostración · sin registro ni OAuth</p>`;
  return authShell(entry, content, { composition: entry.composition ?? "centered" });
}

function renderPassword(entry) {
  const variant = entry.variant;
  const success = variant === "success";
  const error = variant === "error";
  const content = success ? `<div class="auth-heading"><span class="brand-mark" aria-hidden="true">✓</span><h1>Contraseña actualizada</h1><p class="muted">Tu contraseña se cambió correctamente.</p></div>${notice("Ya puedes continuar con tu sesión.", "success")}<div class="mt">${linkButton("Volver al inicio de sesión", "#login", "primary")}</div>` : `<div class="auth-heading"><span class="brand-mark" aria-hidden="true">✦</span><h1>Cambia tu contraseña</h1><p class="muted">Elige una contraseña segura para tu cuenta.</p></div>${error ? `<div class="notice error mb">Las contraseñas no coinciden.</div>` : ""}<form class="stack" onsubmit="return false">${field("Contraseña actual", "", { type: "password" })}${field("Nueva contraseña", "", { type: "password", error: error ? "Las contraseñas no coinciden." : undefined })}${field("Confirmar nueva contraseña", "", { type: "password" })}<p class="help">Usa al menos 12 caracteres. Los campos no se guardan automáticamente.</p>${button("Guardar contraseña", "primary", { className: "btn-large" })}</form><div class="mt">${linkButton("← Volver al inicio de sesión", "#login", "ghost")}</div>`;
  return authShell(entry, content, { composition: "centered", className: success ? "auth-success" : "" });
}

function renderOverlay(entry) {
  const publish = entry.variant === "publish";
  const disconnected = entry.variant === "disconnected";
  if (publish) {
    const body = `${pageHead("Revisar cambios", "3 cambios sin publicar", linkButton("Cerrar", "#", "ghost"))}<div class="overlay"><div class="scrim" aria-hidden="true"></div><aside class="sheet" aria-label="Revisión de publicación"><div class="sheet-head"><div><h1>Revisa antes de publicar</h1><p class="muted">Los cambios todavía no están en vivo.</p></div>${button("×", "ghost")}</div><div class="stack">${card("CAMBIOS", `<ul class="list"><li class="list-item"><div class="list-item-main"><strong>Asistente · Personalidad</strong><span>Tono y reglas actualizados</span></div>${badge("Modificado", "outline")}</li><li class="list-item"><div class="list-item-main"><strong>Conocimiento · Estacionamiento</strong><span>Traducción EN agregada</span></div>${badge("Modificado", "outline")}</li><li class="list-item"><div class="list-item-main"><strong>Reservas · Reglas</strong><span>Solicitud sigue sin confirmar</span></div>${badge("Modificado", "outline")}</li></ul>`)}${notice("Publicar activará la configuración revisada. No confirma reservas ni conecta WhatsApp automáticamente.", "warning")}${card("ESTADO", `<dl class="kv"><dt>Configuración</dt><dd>Lista para revisión</dd><dt>WhatsApp</dt><dd>Pendiente</dd></dl>`)}${button("Publicar cambios", "primary", { className: "btn-large" })}</div></aside></div>`;
    return shell(entry, body, { activeGroup: "settings", title: "Revisar cambios" });
  }
  const body = `${pageHead("Inicio", "Estado del asistente", linkButton("Cerrar", "#", "ghost"))}<div class="overlay"><div class="scrim" aria-hidden="true"></div><section class="popover" aria-label="Estado del asistente"><div class="row-between"><div><h2>Asistente</h2><p class="small muted flush">Casa Pelícano</p></div>${statusPill(disconnected ? "Desconectado" : "Activo", disconnected ? "danger" : "success")}</div><div class="divider"></div><dl class="kv"><dt>Canal</dt><dd>${disconnected ? "WhatsApp desconectado" : "Verificación manual/concierge pendiente"}</dd><dt>Conocimiento</dt><dd>Aprobado</dd><dt>Reservas</dt><dd>Requiere revisión</dd></dl>${disconnected ? notice("Conecta WhatsApp manualmente antes de usar el asistente.", "warning") : notice("El asistente responde solo con conocimiento aprobado; el estado real del canal no está verificado.")}${linkButton("Abrir Ajustes", "#settings", "secondary")}</section></div>`;
  return shell(entry, body, { activeGroup: "home", title: "Estado del asistente", status: disconnected ? "Desconectado" : "Activo", statusTone: disconnected ? "danger" : "success" });
}

function renderLegal(entry) {
  const titles = { privacy: "Privacidad", terms: "Términos del servicio", "data-rights": "Derechos de datos" };
  const title = titles[entry.variant] ?? "Privacidad";
  const body = `<article class="legal"><a class="brand" href="#"><span class="brand-mark" aria-hidden="true">✦</span><span>Wasistant</span></a><h1>${title}</h1><p class="muted">Última actualización: diciembre de 2026 · Fixture estático</p><h2>Información que recopilamos</h2><p>Este documento de diseño describe los tipos de información que una implementación real podría utilizar para operar el servicio. No hay datos reales en este fixture.</p><h2>Cómo se utiliza</h2><ul><li>Para responder preguntas aprobadas.</li><li>Para capturar solicitudes de reservación.</li><li>Para derivar casos que requieren una persona.</li></ul><h2>Tu control</h2><p>Puedes solicitar acceso, corrección o eliminación de la información según la política aplicable.</p><h2>Contacto</h2><p>Para preguntas sobre esta política, contacta al equipo del negocio.</p></article>`;
  return publicShell(entry, body);
}

export function renderFixture(entry) {
  switch (entry.template) {
    case "shell": return shell(entry, `<div class="card"><div class="empty"><strong>Shell de Wasistant</strong><p>Placeholder neutral para el master design system.</p>${badge(entry.device, "outline")}</div></div>`, { activeGroup: "home", title: "Shell" });
    case "home": return renderHome(entry);
    case "inbox": return renderInbox(entry);
    case "reservations": return renderReservations(entry);
    case "board": return renderBoard(entry);
    case "menu": return renderMenu(entry);
    case "knowledge": return renderKnowledge(entry);
    case "assistant": return renderAssistant(entry);
    case "simulator": return renderSimulator(entry);
    case "onboarding": return renderOnboarding(entry);
    case "settings": return renderSettings(entry);
    case "login": return renderLogin(entry);
    case "password": return renderPassword(entry);
    case "overlay": return renderOverlay(entry);
    case "legal": return renderLegal(entry);
    default: throw new Error(`Unknown fixture template: ${entry.template}`);
  }
}
