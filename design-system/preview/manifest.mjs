/**
 * Shared CI design manifest.
 *
 * This is a design-preview inventory, not an application route map. `prompts`
 * refers to numbered sections in STITCH-PROMPTS.md. `stitch: false` marks a
 * secondary static state that is captured by step 1 but excluded from the
 * default step-2 generation batch.
 */

const screens = [];

export const routeGroups = [
  { id: "login", label: "Login", prompt: 19 },
  { id: "password", label: "Change password", prompt: 20 },
  { id: "home", label: "Inicio", prompt: 1 },
  { id: "inbox", label: "Bandeja", prompt: 2 },
  { id: "reservations", label: "Reservas / Solicitudes", prompt: 4 },
  { id: "menu", label: "Menú / Catálogo", prompt: 6 },
  { id: "knowledge", label: "Conocimiento", prompt: 7 },
  { id: "assistant", label: "Asistente", prompt: 9 },
  { id: "settings", label: "Ajustes", prompt: 18 },
  { id: "onboarding", label: "Onboarding", prompt: 11 },
];

const routeGroupByTemplate = {
  login: "login",
  password: "password",
  home: "home",
  inbox: "inbox",
  reservations: "reservations",
  board: "reservations",
  menu: "menu",
  knowledge: "knowledge",
  assistant: "assistant",
  simulator: "assistant",
  onboarding: "onboarding",
  settings: "settings",
};

function add(id, title, group, template, prompts, device = "DESKTOP", options = {}) {
  const mobile = device === "MOBILE";
  const kind = options.kind ?? (["shell", "overlay", "legal", "simulator"].includes(template) ? (template === "simulator" ? "overlay" : template) : "view");
  screens.push({
    id,
    title,
    group,
    template,
    kind,
    routeGroup: routeGroupByTemplate[template] ?? null,
    prompts,
    device,
    width: mobile ? 375 : 1440,
    height: mobile ? 812 : 1000,
    variant: options.variant ?? "default",
    composition: options.composition ?? null,
    stitch: options.stitch ?? true,
  });
}

add("shell-desktop", "Shared shell — desktop", "Shell", "shell", [0]);
add("shell-mobile", "Shared shell — mobile", "Shell", "shell", [0], "MOBILE");

add("home-desktop", "Inicio — desktop", "Inicio", "home", [0, 1]);
add("home-mobile", "Inicio — mobile", "Inicio", "home", [0, 1], "MOBILE");
add("home-attention-desktop", "Inicio — human attention first", "Inicio", "home", [0, 1], "DESKTOP", { variant: "attention", stitch: false });

add("inbox-desktop", "Bandeja — desktop", "Bandeja", "inbox", [0, 2]);
add("inbox-mobile", "Bandeja — mobile thread", "Bandeja", "inbox", [0, 3, 2], "MOBILE");
add("inbox-human-desktop", "Bandeja — human handoff", "Bandeja", "inbox", [0, 2], "DESKTOP", { variant: "human", stitch: false });

add("reservations-desktop", "Reservas — list and detail", "Reservas", "reservations", [0, 4]);
add("reservations-mobile", "Reservas — mobile detail", "Reservas", "reservations", [0, 4], "MOBILE");
add("reservations-board-desktop", "Reservas — board", "Reservas", "board", [0, 5, 4]);
add("reservations-board-mobile", "Reservas — mobile board fallback", "Reservas", "board", [0, 5, 4], "MOBILE");
add("reservations-incomplete-desktop", "Reservas — incomplete request", "Reservas", "reservations", [0, 4, 5], "DESKTOP", { variant: "incomplete", stitch: false });

add("menu-desktop", "Menú — catalog", "Menú", "menu", [0, 6]);
add("menu-mobile", "Menú — mobile catalog", "Menú", "menu", [0, 6], "MOBILE");
add("menu-editor-desktop", "Menú — dish editor", "Menú", "menu", [0, 6], "DESKTOP", { variant: "editor", stitch: false });
add("menu-empty-desktop", "Menú — empty catalog", "Menú", "menu", [0, 6], "DESKTOP", { variant: "empty", stitch: false });
add("menu-loading-desktop", "Menú — loading state", "Menú", "menu", [0, 6], "DESKTOP", { variant: "loading", stitch: false });
add("menu-error-desktop", "Menú — error state", "Menú", "menu", [0, 6], "DESKTOP", { variant: "error", stitch: false });

add("knowledge-desktop", "Conocimiento — bilingual editor", "Conocimiento", "knowledge", [0, 7]);
add("knowledge-mobile", "Conocimiento — mobile editor", "Conocimiento", "knowledge", [0, 7], "MOBILE");
add("knowledge-gaps-desktop", "Conocimiento — Por enseñar", "Conocimiento", "knowledge", [0, 8], "DESKTOP", { variant: "gaps" });
add("knowledge-gaps-mobile", "Conocimiento — Por enseñar mobile", "Conocimiento", "knowledge", [0, 8], "MOBILE", { variant: "gaps" });
add("knowledge-info-desktop", "Conocimiento — Información y políticas", "Conocimiento", "knowledge", [0, 8], "DESKTOP", { variant: "info" });
add("knowledge-info-mobile", "Conocimiento — Información mobile", "Conocimiento", "knowledge", [0, 8], "MOBILE", { variant: "info" });
add("knowledge-missing-translation-desktop", "Conocimiento — missing translation", "Conocimiento", "knowledge", [0, 7, 8], "DESKTOP", { variant: "missing-translation", stitch: false });

add("assistant-desktop", "Asistente — Personalidad", "Asistente", "assistant", [0, 9]);
add("assistant-mobile", "Asistente — mobile configuration", "Asistente", "assistant", [0, 9], "MOBILE");
add("assistant-reservations-desktop", "Asistente — Reservas", "Asistente", "assistant", [0, 9], "DESKTOP", { variant: "reservations", stitch: false });
add("assistant-human-desktop", "Asistente — Atención humana", "Asistente", "assistant", [0, 9], "DESKTOP", { variant: "human", stitch: false });
add("assistant-fallback-desktop", "Asistente — Si no sabe", "Asistente", "assistant", [0, 9], "DESKTOP", { variant: "fallback", stitch: false });

add("simulator-desktop", "Probar asistente — desktop sheet", "Probar", "simulator", [0, 10, 2]);
add("simulator-mobile", "Probar asistente — mobile", "Probar", "simulator", [0, 10, 3], "MOBILE");
add("simulator-disconnected-desktop", "Probar asistente — disconnected warning", "Probar", "simulator", [0, 10], "DESKTOP", { variant: "disconnected", stitch: false });

for (let step = 1; step <= 7; step += 1) {
  const titles = [
    "Tu negocio",
    "Horarios y reglas",
    "Tu menú",
    "Revisa lo que sabe",
    "Cómo responderá",
    "Pruébalo",
    "Revisa, conecta y publica",
  ];
  add(`onboarding-${step}-desktop`, `Onboarding ${step} — ${titles[step - 1]}`, "Onboarding", "onboarding", [0, 10 + step], "DESKTOP", { variant: String(step) });
  add(`onboarding-${step}-mobile`, `Onboarding ${step} — mobile`, "Onboarding", "onboarding", [0, 10 + step], "MOBILE", { variant: String(step) });
}
add("onboarding-live-desktop", "Onboarding — live completion", "Onboarding", "onboarding", [0, 17], "DESKTOP", { variant: "live", stitch: false });
add("onboarding-ready-desktop", "Onboarding — ready not connected", "Onboarding", "onboarding", [0, 17], "DESKTOP", { variant: "ready", stitch: false });
add("onboarding-incomplete-desktop", "Onboarding — saved incomplete", "Onboarding", "onboarding", [0, 17], "DESKTOP", { variant: "incomplete", stitch: false });
add("onboarding-ready-mobile", "Onboarding — ready not connected mobile", "Onboarding", "onboarding", [0, 17], "MOBILE", { variant: "ready", stitch: false });

const settingSections = [
  ["business", "Negocio"],
  ["whatsapp", "WhatsApp"],
  ["alerts", "Avisos"],
  ["integrations", "Integraciones"],
  ["health", "Estado del servicio"],
  ["account", "Cuenta"],
  ["advanced", "Avanzado"],
];
for (const [variant, label] of settingSections) {
  add(`settings-${variant}-desktop`, `Ajustes — ${label}`, "Ajustes", "settings", [0, 18], "DESKTOP", { variant });
  add(`settings-${variant}-mobile`, `Ajustes — ${label} mobile`, "Ajustes", "settings", [0, 18], "MOBILE", { variant, stitch: variant === "business" });
}
add("settings-dirty-desktop", "Ajustes — dirty SaveBar", "Ajustes", "settings", [0, 18], "DESKTOP", { variant: "dirty", stitch: false });

add("login-desktop", "Login — centered (fixture override)", "Auth", "login", [0, 19], "DESKTOP", { composition: "centered" });
add("login-mobile", "Login — centered mobile (fixture override)", "Auth", "login", [0, 19], "MOBILE", { composition: "centered" });
add("login-error-desktop", "Login — error state", "Auth", "login", [0, 19], "DESKTOP", { variant: "error", stitch: false });
add("password-desktop", "Change password — desktop", "Auth", "password", [0, 20]);
add("password-mobile", "Change password — mobile", "Auth", "password", [0, 20], "MOBILE");
add("password-error-desktop", "Change password — validation error", "Auth", "password", [0, 20], "DESKTOP", { variant: "error", stitch: false });
add("password-success-desktop", "Change password — success", "Auth", "password", [0, 20], "DESKTOP", { variant: "success", stitch: false });

add("publish-desktop", "Publish review — desktop", "Overlays", "overlay", [0, 21], "DESKTOP", { variant: "publish" });
add("publish-mobile", "Publish review — mobile", "Overlays", "overlay", [0, 21], "MOBILE", { variant: "publish" });
add("status-desktop", "Assistant status — desktop", "Overlays", "overlay", [0, 21], "DESKTOP", { variant: "status" });
add("status-mobile", "Assistant status — mobile", "Overlays", "overlay", [0, 21], "MOBILE", { variant: "status" });
add("status-disconnected-desktop", "Assistant status — disconnected", "Overlays", "overlay", [0, 21], "DESKTOP", { variant: "disconnected", stitch: false });

add("legal-privacy", "Privacidad", "Legal", "legal", [], "DESKTOP", { variant: "privacy", stitch: false });
add("legal-terms", "Términos", "Legal", "legal", [], "DESKTOP", { variant: "terms", stitch: false });
add("legal-data-rights", "Derechos de datos", "Legal", "legal", [], "DESKTOP", { variant: "data-rights", stitch: false });

export const manifest = {
  version: 1,
  design: "Wasistant restaurant-first Warm Operational SaaS",
  note: "CI-only static design fixtures. No application routes or real integrations.",
  routeGroups,
  fixtureOverrides: {
    login: {
      composition: "centered",
      source: "User-selected CI fixture composition; Prompt 19 source remains split teal for Stitch comparison.",
    },
  },
  stitchPromptNumbers: Array.from({ length: 21 }, (_, index) => index),
  screens,
};

export default manifest;
