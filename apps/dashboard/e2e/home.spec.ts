import { expect, test, type Page } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-27T12:00:00.000Z";

const OPERATIONAL_HEALTH = {
  checkedAt: NOW,
  status: "operational",
  reasons: [],
  database: { ok: true },
  whatsapp: { configured: true, active: true },
  llm: { mode: "live" },
  pending: { handoffs: 2, humanOwned: 1 },
  lastSuccessAt: NOW,
  lastFailureAt: null,
  lastAlert: null,
};

const DISCONNECTED_HEALTH = {
  checkedAt: NOW,
  status: "disconnected",
  reasons: ["channel_inactive"],
  database: { ok: true },
  whatsapp: { configured: true, active: false },
  llm: { mode: "live" },
  pending: { handoffs: 0, humanOwned: 0 },
  lastSuccessAt: NOW,
  lastFailureAt: NOW,
  lastAlert: null,
};

const FULL_CONFIG = {
  schemaVersion: 1,
  retentionDays: 90,
  business: {
    name: "Casa Prueba",
    timezone: "America/Hermosillo",
    languages: ["es", "en"],
    defaultLanguage: "es",
  },
  assistant: {
    enabled: true,
    tone: "friendly",
    fallback: "polite_decline",
    autoReplyEnabled: true,
    maxReplyLength: 900,
  },
  modules: {
    faq: true,
    leadCapture: true,
    humanHandoff: false,
    vacationRental: false,
    tours: false,
    restaurant: false,
  },
  lead: { requiredFields: ["name", "service", "date", "partySize"] },
  handoff: { enabled: false, businessHoursOnly: false },
  notifications: {},
};

interface SummaryFixture {
  openConversations: number;
  automatedConversations: number;
  activeHandoffs: number;
  newLeads: number;
  failedMessages: number;
  pendingReservations: number;
  knowledgeGaps: number;
  knowledgeDrafts: number;
  lastEventAt: string | null;
}

interface HomeState {
  summary: SummaryFixture;
  summaryFailRemaining: number;
  summaryDelayMs: number;
  health: typeof OPERATIONAL_HEALTH | typeof DISCONNECTED_HEALTH;
  settings: {
    published: Record<string, unknown> | null;
    publishedVersion: number | null;
    draft: Record<string, unknown> | null;
    draftVersion: number | null;
  };
  knowledge: Array<{
    id: string;
    locale: string;
    category: string;
    question: string;
    answer: string;
    status: string;
    updatedAt: string;
  }>;
}

function initialState(): HomeState {
  return {
    summary: {
      openConversations: 3,
      automatedConversations: 2,
      activeHandoffs: 1,
      newLeads: 4,
      failedMessages: 1,
      pendingReservations: 2,
      knowledgeGaps: 3,
      knowledgeDrafts: 1,
      lastEventAt: NOW,
    },
    summaryFailRemaining: 0,
    summaryDelayMs: 0,
    health: OPERATIONAL_HEALTH,
    settings: {
      published: FULL_CONFIG,
      publishedVersion: 1,
      draft: null,
      draftVersion: null,
    },
    knowledge: [],
  };
}

async function mockApi(page: Page, state: HomeState): Promise<void> {
  await page.route("**/api/backend/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/backend\//, "");
    const method = request.method();
    const json = async (status: number, body: unknown) => {
      await route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    };

    if (path === "me") {
      return json(200, {
        user: {
          id: "user-1",
          email: "owner@demo.local",
          fullName: "Dueño Demo",
          role: "owner",
          platformRole: null,
          tenantId: "tenant-1",
          tenantName: "Casa Prueba",
          tenantTimezone: "America/Hermosillo",
        },
      });
    }
    if (path === "dashboard/summary") {
      if (state.summaryDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, state.summaryDelayMs));
      }
      if (state.summaryFailRemaining > 0) {
        state.summaryFailRemaining -= 1;
        return json(503, { error: "summary_unavailable" });
      }
      return json(200, state.summary);
    }
    if (path === "dashboard/health") return json(200, state.health);
    if (path === "settings" && method === "GET") return json(200, state.settings);
    if (path === "knowledge" && method === "GET") {
      return json(200, { items: state.knowledge });
    }
    if (path === "knowledge-gaps" && method === "GET") {
      return json(200, { gaps: [] });
    }
    if (path === "conversations" && method === "GET") {
      return json(200, { conversations: [] });
    }
    if (path === "leads" && method === "GET") return json(200, { leads: [] });
    return json(404, { error: "not_mocked", path });
  });
}

test.beforeEach(async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
});

test("home renders real summary, health, onboarding resume and canonical links", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
  await expect(page.getByText(/Hola, Dueño Demo/)).toBeVisible();
  await expect(
    page.locator('[data-slot="sidebar"]').getByText("Casa Prueba"),
  ).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await expect(nav.getByRole("link", { name: "Inicio" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(nav.getByRole("link", { name: "Bandeja" })).toHaveAttribute(
    "href",
    "/inbox",
  );
  await expect(nav.getByRole("button", { name: "Ajustes" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );

  const openLink = page.getByRole("link", { name: /^Conversaciones abiertas 3/ });
  await expect(openLink).toHaveAttribute("href", "/inbox");
  await expect(openLink).toContainText("3");
  await expect(openLink).toContainText("Conversaciones con estado abierto.");
  await expect(page.getByRole("link", { name: /Con el asistente/ })).toHaveAttribute(
    "href",
    "/inbox?owner=automated",
  );
  await expect(
    page.getByRole("link", { name: /Con el asistente/ }),
  ).toContainText("2");
  await expect(page.getByRole("link", { name: "Requieren atención" })).toHaveAttribute(
    "href",
    "/inbox?owner=handoff_requested",
  );
  await expect(page.getByRole("link", { name: "Conmigo" })).toHaveAttribute(
    "href",
    "/inbox?owner=human_owned",
  );
  const leadsLink = page.getByRole("link", { name: /^Clientes nuevos 4/ });
  await expect(leadsLink).toHaveAttribute("href", "/leads");
  await expect(leadsLink).toContainText("4");
  const pendingLink = page.getByRole("link", { name: /^Reservas por confirmar 2/ });
  await expect(pendingLink).toHaveAttribute("href", "/leads");
  await expect(pendingLink).toContainText(
    "Solicitudes completas con fecha, hora, personas y nombre en estado nuevo o contactado.",
  );
  const knowledgeCard = page.locator('[data-slot="home-knowledge-card"]');
  await expect(knowledgeCard.getByText("Mejora de conocimiento")).toBeVisible();
  await expect(knowledgeCard.getByText("Preguntas sin respuesta (30 días)")).toBeVisible();
  await expect(knowledgeCard.getByText("Borradores por publicar")).toBeVisible();
  await expect(knowledgeCard).toContainText("3");
  await expect(knowledgeCard).toContainText("1");
  await expect(
    knowledgeCard.getByRole("link", { name: "Abrir Conocimiento" }),
  ).toHaveAttribute("href", "/knowledge");
  await expect(page.getByText("Fallos registrados (histórico)")).toBeVisible();
  await expect(
    page.getByText("Mensajes con estado fallido (histórico)."),
  ).toBeVisible();
  await expect(page.getByText("Último evento:")).toBeVisible();

  await expect(page.getByText("Puesta en marcha · 5/7 pasos")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Continuar puesta en marcha" }),
  ).toHaveAttribute("href", "/onboarding?step=4");

  const healthCard = page.locator('[data-slot="home-health-card"]');
  await expect(
    healthCard.getByRole("heading", { name: "Estado del asistente" }),
  ).toBeVisible();
  await expect(healthCard.getByText("Operativo", { exact: true })).toBeVisible();
  await expect(healthCard.getByText("Configurado y activo")).toBeVisible();
  await expect(healthCard.getByRole("link", { name: "2 esperando atención" })).toHaveAttribute(
    "href",
    "/inbox?owner=handoff_requested",
  );
  await expect(
    healthCard.getByRole("link", { name: "1 atendidas por una persona" }),
  ).toHaveAttribute("href", "/inbox?owner=human_owned");
  await expect(
    healthCard.getByRole("link", { name: "Ver estado del servicio" }),
  ).toHaveAttribute("href", "/settings#estado");

  await expect(page.getByRole("heading", { name: "Próximamente" })).toHaveCount(0);
  await expect(page.getByText("Métricas del restaurante")).toHaveCount(0);
  const nextSteps = page.locator('[data-slot="home-next-steps"]');
  await expect(nextSteps.getByRole("heading", { name: "Requiere tu atención" })).toBeVisible();
  await expect(
    nextSteps.getByRole("link", { name: /Atiende conversaciones que esperan a una persona/ }),
  ).toHaveAttribute("href", "/inbox?owner=handoff_requested");
  await expect(
    nextSteps.getByRole("link", { name: /Revisa las solicitudes de reserva por confirmar/ }),
  ).toHaveAttribute("href", "/leads");
  await expect(
    nextSteps.getByRole("link", { name: /Mejora tu conocimiento/ }),
  ).toHaveAttribute("href", "/knowledge");
  await expect(
    nextSteps.getByRole("link", { name: /Revisa el estado del servicio/ }),
  ).toHaveAttribute("href", "/settings#estado");
  await expect(nextSteps.getByText("Conversaciones esperando atención humana: 1.")).toBeVisible();
  await expect(nextSteps.getByText("Preguntas sin respuesta: 3 · Borradores por publicar: 1.")).toBeVisible();
  await expect(page.getByText("86%")).toHaveCount(0);

  const tokens = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    return {
      acmeCanvas: root.getPropertyValue("--ws-canvas").trim(),
      legacyAccent: root.getPropertyValue("--legacy-accent").trim(),
    };
  });
  expect(tokens.acmeCanvas).toBe("#f7f5f2");
  expect(tokens.legacyAccent).toBe("");

  await openLink.click();
  await expect(page).toHaveURL(`${BASE_URL}/inbox`);
  await expect(page.getByRole("heading", { name: "Bandeja" })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(`${BASE_URL}/`);
  await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
  await page.getByRole("link", { name: /^Clientes nuevos 4/ }).click();
  await expect(page).toHaveURL(`${BASE_URL}/leads`);
  await expect(page.getByRole("heading", { name: "Clientes" })).toBeVisible();
});

test("home shows loading state before summary data resolves", async ({ page }) => {
  const state = initialState();
  state.summaryDelayMs = 250;
  await mockApi(page, state);
  await page.goto("/");

  await expect(
    page.getByRole("status").filter({ hasText: "Cargando resumen…" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /^Conversaciones abiertas 3/ }),
  ).toBeVisible();
});

test("home recovers from summary errors with retry", async ({ page }) => {
  const state = initialState();
  state.summaryFailRemaining = 1;
  await mockApi(page, state);
  await page.goto("/");

  const error = page
    .getByRole("alert")
    .filter({ hasText: "No se pudo cargar el resumen." });
  await expect(error).toBeVisible();
  await error.getByRole("button", { name: "Reintentar" }).click();
  await expect(
    page.getByRole("link", { name: /^Conversaciones abiertas 3/ }),
  ).toBeVisible();
});

test("home shows empty state when there is no activity", async ({ page }) => {
  const state = initialState();
  state.summary = {
    openConversations: 0,
    automatedConversations: 0,
    activeHandoffs: 0,
    newLeads: 0,
    failedMessages: 0,
    pendingReservations: 0,
    knowledgeGaps: 0,
    knowledgeDrafts: 0,
    lastEventAt: null,
  };
  await mockApi(page, state);
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Todo está al día" })).toBeVisible();
  await expect(
    page.getByText(
      "Cuando llegue un mensaje o un cliente nuevo, aparecerá aquí.",
    ),
  ).toBeVisible();
  await expect(page.getByText("Conversaciones abiertas", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Ver Bandeja" })).toHaveAttribute(
    "href",
    "/inbox",
  );
  const nextSteps = page.locator('[data-slot="home-next-steps"]');
  await expect(nextSteps.getByText("Todo al día")).toBeVisible();
  await expect(
    nextSteps.getByRole("link", { name: "Revisar catálogo" }),
  ).toHaveAttribute("href", "/catalog");
  await expect(
    nextSteps.getByRole("link", { name: "Revisar conocimiento" }),
  ).toHaveAttribute("href", "/knowledge");
  await expect(
    nextSteps.getByRole("link", { name: "Revisar asistente" }),
  ).toHaveAttribute("href", "/assistant");
});

test("home onboarding card resumes the next pending step", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/");

  const resume = page.getByRole("link", { name: "Continuar puesta en marcha" });
  await expect(resume).toHaveAttribute("href", "/onboarding?step=4");
  await resume.click();
  await expect(page).toHaveURL(`${BASE_URL}/onboarding?step=4`);
  await expect(page.getByRole("heading", { name: "Puesta en marcha" })).toBeVisible();
  await expect(page.getByText("Paso 4 de 7")).toBeVisible();
});

test("home onboarding card shows completed review state", async ({ page }) => {
  const state = initialState();
  state.knowledge = [
    {
      id: "kn-1",
      locale: "es",
      category: "General",
      question: "¿A qué hora abren?",
      answer: "A las 9:00.",
      status: "published",
      updatedAt: NOW,
    },
  ];
  await page.addInitScript(() => {
    window.sessionStorage.setItem("onboarding.try.tenant-1.user-1", "1");
  });
  await mockApi(page, state);
  await page.goto("/");

  await expect(page.getByText("Puesta en marcha completada")).toBeVisible();
  await expect(page.getByRole("link", { name: "Revisar", exact: true })).toHaveAttribute(
    "href",
    "/onboarding",
  );
});

test("home surfaces an unhealthy service alert without fake connection data", async ({
  page,
}) => {
  const state = initialState();
  state.health = DISCONNECTED_HEALTH;
  await mockApi(page, state);
  await page.goto("/");

  const alert = page.locator('[data-slot="home-health-alert"]');
  await expect(alert).toBeVisible();
  await expect(alert).toContainText("Sin conexión");
  await expect(alert).toContainText(
    "WhatsApp no está conectado; el canal está inactivo.",
  );
  await expect(
    alert.getByRole("link", { name: "Ver estado del servicio" }),
  ).toHaveAttribute("href", "/settings#estado");
  const healthCard = page.locator('[data-slot="home-health-card"]');
  await expect(healthCard.getByText("Inactivo", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /conectar/i })).toHaveCount(0);
});

test("home shows empty reservation and knowledge widgets without fake metrics", async ({
  page,
}) => {
  const state = initialState();
  state.summary = {
    ...state.summary,
    pendingReservations: 0,
    knowledgeGaps: 0,
    knowledgeDrafts: 0,
  };
  await mockApi(page, state);
  await page.goto("/");

  const pending = page.getByRole("link", { name: /^Reservas por confirmar 0/ });
  await expect(pending).toBeVisible();
  await expect(pending).toContainText(
    "No hay solicitudes de reserva pendientes por confirmar.",
  );
  const knowledgeCard = page.locator('[data-slot="home-knowledge-card"]');
  await expect(knowledgeCard).toContainText("Sin brechas ni borradores pendientes.");
  await expect(
    knowledgeCard.getByRole("link", { name: "Abrir Conocimiento" }),
  ).toHaveAttribute("href", "/knowledge");
});

test("home metrics stay usable on mobile without horizontal overflow", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);

  for (const viewport of [
    { width: 360, height: 800 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Reservas por confirmar 2/ })).toBeVisible();
    await expect(page.locator('[data-slot="home-knowledge-card"]')).toBeVisible();
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(noOverflow, `${viewport.width}px home`).toBe(true);
  }
});
