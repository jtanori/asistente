import { expect, test, type Page } from "@playwright/test";
import { selectRadixOption } from "./select-helpers";
import { contrastRatio } from "../lib/contrast";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-24T12:00:00.000Z";

const ME = {
  user: {
    id: "user-1",
    email: "owner@demo.local",
    fullName: "Dueño Demo",
    role: "owner",
    platformRole: "admin",
    tenantId: "tenant-1",
    tenantName: "Casa Prueba",
  },
};

const HEALTH = {
  checkedAt: NOW,
  status: "operational",
  reasons: [],
  database: { ok: true },
  whatsapp: { configured: true, active: true },
  llm: { mode: "live" },
  pending: { handoffs: 0, humanOwned: 0 },
  lastSuccessAt: NOW,
  lastFailureAt: null,
  lastAlert: null,
};

const SETTINGS_CONFIG = {
  schemaVersion: 1,
  business: {
    name: "Casa Prueba",
    timezone: "America/Hermosillo",
    languages: ["es"],
    defaultLanguage: "es",
  },
  assistant: {
    enabled: true,
    autoReplyEnabled: true,
    tone: "friendly",
    fallback: "human_handoff",
    maxReplyLength: 600,
  },
  retentionDays: 30,
  modules: {
    faq: true,
    leadCapture: true,
    humanHandoff: true,
    vacationRental: false,
    tours: false,
    restaurant: false,
  },
  lead: { requiredFields: ["name"] },
  handoff: { enabled: false, businessHoursOnly: false },
  notifications: {},
};

interface UiQualityState {
  summaryFailRemaining: number;
  summaryDelayMs: number;
  conversationsFailRemaining: number;
  settingsFailRemaining: number;
  leadPatchFailRemaining: number;
  knowledgeValidationOnce?: Array<{ path: string | string[]; message: string }>;
  leads: Array<{
    id: string;
    status: string;
    payload: Record<string, unknown>;
    createdAt: string;
    contactName: string;
    phone: string;
  }>;
}

function initialState(): UiQualityState {
  return {
    summaryFailRemaining: 0,
    summaryDelayMs: 0,
    conversationsFailRemaining: 0,
    settingsFailRemaining: 0,
    leadPatchFailRemaining: 0,
    leads: [
      {
        id: "lead-1",
        status: "new",
        payload: { intent: "booking_request", partySize: 4 },
        createdAt: NOW,
        contactName: "María López",
        phone: "+5215550000001",
      },
    ],
  };
}

const CONVERSATIONS = [
  {
    id: "conv-1",
    owner: "handoff_requested",
    status: "open",
    lastMessageAt: NOW,
    contactName: "María López",
    phone: "+5215550000001",
    lastMessage: { body: "¿Tienen disponibilidad para el fin de semana?", createdAt: NOW },
  },
];

const CONVERSATION_DETAIL = {
  conversation: {
    id: "conv-1",
    owner: "handoff_requested",
    status: "open",
    lastMessageAt: NOW,
    createdAt: NOW,
    contactName: "María López",
    phone: "+5215550000001",
  },
  messages: [
    {
      id: "m-1",
      sender: "customer",
      direction: "inbound",
      status: "received",
      body: "¿Tienen disponibilidad para el fin de semana?",
      createdAt: NOW,
    },
  ],
};

const SUMMARY = {
  openConversations: 1,
  automatedConversations: 0,
  activeHandoffs: 1,
  newLeads: 1,
  failedMessages: 0,
  lastEventAt: NOW,
};

const KNOWLEDGE = [
  {
    id: "kn-1",
    locale: "es",
    category: "Check-in",
    question: "¿A qué hora es el check-in?",
    answer: "El check-in es a partir de las 15:00.",
    status: "published",
    updatedAt: NOW,
  },
];

const GAPS = [
  {
    normalizedQuestion: "tienen estacionamiento",
    sampleQuestion: "¿Tienen estacionamiento?",
    locale: "es",
    count: 2,
    lastSeen: NOW,
  },
];

async function mockApi(page: Page, state: UiQualityState): Promise<void> {
  await page.route("**/api/backend/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/backend\//, "");
    const method = request.method();

    if (path === "me") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(ME),
      });
      return;
    }

    if (path === "dashboard/health") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(HEALTH),
      });
      return;
    }

    if (path === "dashboard/summary") {
      if (state.summaryDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, state.summaryDelayMs));
      }
      if (state.summaryFailRemaining > 0) {
        state.summaryFailRemaining -= 1;
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "summary_unavailable" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(SUMMARY),
      });
      return;
    }

    if (path === "settings") {
      if (state.settingsFailRemaining > 0) {
        state.settingsFailRemaining -= 1;
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "unavailable" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          published: SETTINGS_CONFIG,
          publishedVersion: 1,
          draft: null,
          draftVersion: null,
        }),
      });
      return;
    }

    if (path === "knowledge" && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: KNOWLEDGE }),
      });
      return;
    }

    if (path === "knowledge" && method === "POST") {
      if (state.knowledgeValidationOnce && state.knowledgeValidationOnce.length > 0) {
        const issues = state.knowledgeValidationOnce;
        state.knowledgeValidationOnce = undefined;
        await route.fulfill({
          status: 422,
          contentType: "application/json",
          body: JSON.stringify({ error: "validation_failed", issues }),
        });
        return;
      }
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ id: "kn-new" }),
      });
      return;
    }

    if (path === "knowledge-gaps") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ gaps: GAPS }),
      });
      return;
    }

    if (path === "conversations" && method === "GET") {
      if (state.conversationsFailRemaining > 0) {
        state.conversationsFailRemaining -= 1;
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "unavailable" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ conversations: CONVERSATIONS }),
      });
      return;
    }

    if (path === "conversations/conv-1" && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(CONVERSATION_DETAIL),
      });
      return;
    }

    if (path === "leads" && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ leads: state.leads }),
      });
      return;
    }

    if (path.startsWith("leads/") && method === "PATCH") {
      if (state.leadPatchFailRemaining > 0) {
        state.leadPatchFailRemaining -= 1;
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "lead_update_unavailable" }),
        });
        return;
      }
      const id = path.slice("leads/".length);
      const body = request.postDataJSON() as { status: string };
      const lead = state.leads.find((item) => item.id === id);
      if (lead) lead.status = body.status;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, status: body.status }),
      });
      return;
    }

    await route.fulfill({
      status: 404,
      contentType: "application/json",
      body: JSON.stringify({ error: "not_mocked", path }),
    });
  });
}

test.beforeEach(async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
});

test("shared feedback shows loading, error with retry, success and empty states", async ({
  page,
}) => {
  const state = initialState();
  state.summaryFailRemaining = 1;
  state.summaryDelayMs = 250;
  await mockApi(page, state);
  await page.goto("/");

  await expect(
    page.getByRole("status").filter({ hasText: "Cargando resumen…" }),
  ).toBeVisible();
  const error = page.getByRole("alert").filter({ hasText: "No se pudo cargar el resumen." });
  await expect(error).toBeVisible();
  await error.getByRole("button", { name: "Reintentar" }).click();

  await expect(page.getByText("Conversaciones abiertas", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Actualizar resumen" }).click();
  await expect(page.getByRole("button", { name: "Actualizando…" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Actualizar resumen" })).toBeEnabled();
  await expect(page.getByText("Conversaciones abiertas", { exact: true })).toBeVisible();

  state.leads = [];
  await page.goto("/leads");
  await expect(
    page.getByText(
      "Aún no hay clientes. Cuando el asistente tome los datos de un mensaje aparecerán aquí.",
    ),
  ).toBeVisible();
  await expect(page.locator(".empty-state")).toBeVisible();
});

test("clients status update announces error and success accessibly", async ({ page }) => {
  const state = initialState();
  state.leadPatchFailRemaining = 1;
  await mockApi(page, state);
  await page.goto("/leads");

  const select = page.getByLabel("Estado de María López");
  await selectRadixOption(page, "Estado de María López", "Contactado");
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "No se pudo actualizar el estado del cliente." }),
  ).toBeVisible();

  await selectRadixOption(page, "Estado de María López", "Contactado");
  await expect(
    page.getByRole("status").filter({ hasText: "Estado del cliente actualizado." }),
  ).toBeVisible();
  await expect(select).toHaveText("Contactado");
});

test("knowledge validation normalizes array paths and marks the field", async ({ page }) => {
  const state = initialState();
  state.knowledgeValidationOnce = [{ path: ["question"], message: "Required" }];
  await mockApi(page, state);
  await page.goto("/knowledge");

  const input = page.getByLabel("Pregunta", { exact: true });
  await input.fill("Pregunta sin respuesta");
  await page.getByRole("button", { name: "Guardar" }).click();

  await expect(
    page.getByRole("alert").filter({ hasText: "question: Required" }),
  ).toBeVisible();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveAttribute("aria-describedby", "err-question");
});

test("inbox and settings recover from failed loads with retry", async ({ page }) => {
  const state = initialState();
  state.conversationsFailRemaining = 1;
  state.settingsFailRemaining = 1;
  await mockApi(page, state);

  await page.goto("/inbox");
  const inboxError = page
    .getByRole("alert")
    .filter({ hasText: "No se pudieron cargar las conversaciones." });
  await expect(inboxError).toBeVisible();
  await inboxError.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByRole("button", { name: /María López/ })).toBeVisible();

  await page.goto("/settings");
  const settingsError = page
    .getByRole("alert")
    .filter({ hasText: "No se pudo cargar la configuración." });
  await expect(settingsError).toBeVisible();
  await settingsError.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByLabel("Nombre del negocio")).toBeVisible();
});

test("keyboard navigation exposes skip link, account menu and mobile context dialog", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page, initialState());
  await page.goto("/inbox");
  await expect(page.getByRole("heading", { name: "Bandeja" })).toBeVisible();

  const skipLink = page.getByRole("link", { name: "Saltar al contenido" });
  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#contenido$/);

  const accountButton = page.getByRole("button", { name: "Cuenta" });
  await accountButton.click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(accountButton).toBeFocused();

  await page.getByRole("button", { name: /María López/ }).click();
  await expect(page.getByRole("heading", { name: "María López" })).toBeVisible();
  const contextButton = page.getByRole("button", { name: "Contexto" });
  await contextButton.click();
  const dialog = page.getByRole("dialog", { name: "Contexto" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(contextButton).toBeFocused();
});

test("ACME theme tokens meet Warm Coral contrast for key text, status and focus pairs", async ({
  page,
}) => {
  await mockApi(page, initialState());
  await page.goto("/inbox");

  const tokens = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    const names = [
      "--ws-ink",
      "--ws-canvas",
      "--ws-surface",
      "--ws-muted",
      "--ws-secondary-text",
      "--ws-success-text",
      "--ws-warning-text",
      "--ws-danger-text",
      "--ws-info-text",
      "--ws-human-text",
      "--ws-link",
      "--ws-focus-ring",
    ];
    return Object.fromEntries(
      names.map((name) => [name, style.getPropertyValue(name).trim()]),
    ) as Record<string, string>;
  });

  const pairs: Array<[string, string, number]> = [
    ["--ws-ink", "--ws-canvas", 13.5],
    ["--ws-muted", "--ws-canvas", 4.5],
    ["--ws-muted", "--ws-surface", 4.5],
    ["--ws-secondary-text", "--ws-canvas", 4.5],
    ["--ws-secondary-text", "--ws-surface", 4.5],
    ["--ws-success-text", "--ws-surface", 4.5],
    ["--ws-warning-text", "--ws-surface", 4.5],
    ["--ws-danger-text", "--ws-surface", 4.5],
    ["--ws-info-text", "--ws-surface", 4.5],
    ["--ws-human-text", "--ws-surface", 4.5],
    ["--ws-link", "--ws-canvas", 4.5],
    ["--ws-link", "--ws-surface", 4.5],
    ["--ws-focus-ring", "--ws-canvas", 3],
    ["--ws-focus-ring", "--ws-surface", 3],
  ];

  for (const [foreground, background, min] of pairs) {
    const fg = tokens[foreground] ?? "";
    const bg = tokens[background] ?? "";
    expect(fg, `${foreground} token is defined`).toBeTruthy();
    expect(bg, `${background} token is defined`).toBeTruthy();
    const ratio = contrastRatio(fg, bg);
    expect(
      ratio,
      `${foreground} on ${background} measured ${ratio.toFixed(2)}:1`,
    ).toBeGreaterThanOrEqual(min);
  }
});

test("production focus rings use 2px outline/ring geometry with full-opacity Warm Coral ring", async ({
  page,
}) => {
  await page.context().clearCookies();
  await page.goto("/login");
  const input = page.locator("input").first();
  await input.focus();
  const styles = await input.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      outlineColor: style.outlineColor,
      outlineOffset: style.outlineOffset,
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
      boxShadow: style.boxShadow,
    };
  });
  const usesOutline =
    styles.outlineStyle === "solid" &&
    styles.outlineWidth === "2px" &&
    styles.outlineOffset === "2px" &&
    styles.outlineColor === "rgb(177, 62, 34)";
  const usesRing =
    styles.boxShadow.includes("rgb(177, 62, 34)") &&
    !styles.boxShadow.includes("rgba(177, 62, 34") &&
    styles.boxShadow.includes("2px");
  expect(usesOutline || usesRing, JSON.stringify(styles)).toBe(true);
});

test("critical routes do not overflow and keep actions usable at 360 and 390 px", async ({
  page,
}) => {
  await mockApi(page, initialState());
  const routes = [
    {
      path: "/",
      ready: async () => {
        await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
        await expect(page.getByText("Conversaciones abiertas", { exact: true })).toBeVisible();
      },
    },
    {
      path: "/inbox",
      ready: async () => {
        await expect(page.getByRole("heading", { name: "Bandeja" })).toBeVisible();
        await expect(page.getByRole("button", { name: /María López/ })).toBeVisible();
      },
    },
    {
      path: "/leads",
      ready: async () => {
        await expect(page.getByRole("heading", { name: "Clientes" })).toBeVisible();
        await expect(page.getByLabel("Estado de María López")).toBeVisible();
      },
    },
    {
      path: "/knowledge",
      ready: async () => {
        await expect(page.getByRole("heading", { name: "Conocimiento" })).toBeVisible();
        await expect(page.getByLabel("Pregunta", { exact: true })).toBeVisible();
        await expect(page.locator('[data-slot="knowledge-cards"]')).toBeVisible();
        await expect(page.getByRole("button", { name: "Guardar" })).toBeVisible();
      },
    },
    {
      path: "/assistant?tab=personalidad",
      ready: async () => {
        await expect(page.getByLabel("Tono")).toBeVisible();
        await expect(page.getByRole("button", { name: "Guardar borrador" })).toBeVisible();
        await expect(page.getByRole("button", { name: "Publicar" })).toBeVisible();
      },
    },
    {
      path: "/settings",
      ready: async () => {
        await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible();
        await expect(page.getByLabel("Nombre del negocio")).toBeVisible();
        await expect(page.getByRole("button", { name: "Publicar" })).toBeVisible();
      },
    },
    {
      path: "/assistant?preview=1",
      ready: async () => {
        await expect(page.getByLabel("Pregunta de prueba")).toBeVisible();
        await expect(page.getByRole("button", { name: "Enviar" })).toBeVisible();
      },
    },
    {
      path: "/onboarding",
      ready: async () => {
        await expect(page.getByRole("heading", { name: "Puesta en marcha" })).toBeVisible();
        await expect(page.getByText(/Paso \d de 7/)).toBeVisible();
      },
    },
  ];

  for (const viewport of [
    { width: 360, height: 800 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    for (const entry of routes) {
      await page.goto(entry.path);
      await entry.ready();
      const noOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(noOverflow, `${entry.path} at ${viewport.width}px`).toBe(true);
    }
  }
});
