import { expect, test, type Page } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-23T12:00:00.000Z";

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

const ACTIVE_HEALTH = {
  checkedAt: NOW,
  status: "operational",
  reasons: [],
  database: { ok: true },
  whatsapp: { configured: true, active: true },
  llm: { mode: "live" },
  pending: { handoffs: 0, humanOwned: 0 },
  lastSuccessAt: null,
  lastFailureAt: null,
  lastAlert: null,
};

const INACTIVE_HEALTH = {
  ...ACTIVE_HEALTH,
  status: "disconnected",
  reasons: ["channel_inactive"],
  whatsapp: { configured: true, active: false },
};

const SUMMARY = {
  openConversations: 0,
  automatedConversations: 0,
  activeHandoffs: 0,
  newLeads: 0,
  failedMessages: 0,
  lastEventAt: null,
};

function fullConfig(name = "Casa Prueba") {
  return {
    schemaVersion: 1,
    retentionDays: 90,
    business: {
      name,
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
}

interface OnboardingMockState {
  health: typeof ACTIVE_HEALTH | typeof INACTIVE_HEALTH;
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
  requests: Array<{ method: string; path: string; body?: unknown }>;
  publishValidation?: Array<{ path: string; message: string }>;
  previewReply?: string;
}

function newTenantState(): OnboardingMockState {
  return {
    health: ACTIVE_HEALTH,
    settings: {
      published: null,
      publishedVersion: null,
      draft: null,
      draftVersion: null,
    },
    knowledge: [],
    requests: [],
    previewReply: "¡Hola! Soy el asistente de Casa Nueva. ¿En qué puedo ayudarte?",
  };
}

function seededState(): OnboardingMockState {
  const state = newTenantState();
  state.settings.published = fullConfig();
  state.settings.publishedVersion = 1;
  state.knowledge = [
    {
      id: "kn-1",
      locale: "es",
      category: "Check-in",
      question: "¿A qué hora es el check-in?",
      answer: "A las 15:00",
      status: "published",
      updatedAt: NOW,
    },
  ];
  return state;
}

async function mockApi(page: Page, state: OnboardingMockState): Promise<void> {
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

    if (path === "me") return json(200, ME);
    if (path === "dashboard/health") return json(200, state.health);
    if (path === "dashboard/summary") return json(200, SUMMARY);

    if (path === "settings" && method === "GET") {
      return json(200, state.settings);
    }
    if (path === "settings/draft" && method === "PUT") {
      const body = request.postDataJSON() as { config: Record<string, unknown> };
      state.requests.push({ method, path, body });
      state.settings.draft = body.config;
      state.settings.draftVersion = (state.settings.draftVersion ?? 0) + 1;
      return json(200, { ok: true, version: state.settings.draftVersion });
    }
    if (path === "settings/publish" && method === "POST") {
      const body = request.postDataJSON() as { config: Record<string, unknown> };
      state.requests.push({ method, path, body });
      if (state.publishValidation && state.publishValidation.length > 0) {
        return json(422, {
          error: "validation_failed",
          issues: state.publishValidation,
        });
      }
      state.settings.published = body.config;
      state.settings.publishedVersion = (state.settings.publishedVersion ?? 0) + 1;
      state.settings.draft = null;
      state.settings.draftVersion = null;
      return json(200, { ok: true, version: state.settings.publishedVersion });
    }

    if (path === "knowledge" && method === "GET") {
      return json(200, { items: state.knowledge });
    }
    if (path === "knowledge" && method === "POST") {
      const body = request.postDataJSON() as {
        locale: string;
        category: string;
        question: string;
        answer: string;
      };
      state.requests.push({ method, path, body });
      const id = `kn-${state.knowledge.length + 1}`;
      state.knowledge.push({ id, ...body, status: "published", updatedAt: NOW });
      return json(201, { id });
    }

    if (path === "assistant/preview" && method === "POST") {
      const body = request.postDataJSON() as {
        text: string;
        history: Array<{ role: string; content: string }>;
      };
      state.requests.push({ method, path, body });
      return json(200, {
        wouldReply: true,
        skipReason: null,
        tier: 0,
        reply: state.previewReply ?? "Respuesta de prueba",
        language: "es",
        intent: "greeting",
        answerType: "chitchat",
        explicitEscalation: false,
        isLead: false,
        lead: null,
        missingFields: [],
        needsHuman: false,
        handoffReason: null,
        wouldHandoff: false,
        usedKnowledgeIds: [],
        sources: [],
        context: {
          configSource: "draft",
          configVersion: state.settings.draftVersion ?? 1,
          knowledgePublished: state.knowledge.filter((item) => item.status === "published").length,
          knowledgeDraft: state.knowledge.filter((item) => item.status === "draft").length,
        },
      });
    }

    await json(404, { error: "not_mocked", path });
  });
}

test.beforeEach(async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
});

test("new tenant completes guided steps and publishes", async ({ page }) => {
  const state = newTenantState();
  await mockApi(page, state);
  await page.goto("/asistente/onboarding?step=1");

  await expect(page.getByRole("heading", { name: "Puesta en marcha" })).toBeVisible();
  await expect(page.getByText("Paso 1 de 7")).toBeVisible();
  await page.getByLabel("Nombre del negocio").fill("Casa Nueva");
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect.poll(() => state.requests.length).toBeGreaterThan(0);
  const firstDraft = state.requests.find(
    (entry) => entry.method === "PUT" && entry.path === "settings/draft",
  );
  expect((firstDraft?.body as { config: Record<string, unknown> }).config.business).toMatchObject({
    name: "Casa Nueva",
  });
  await expect(page.getByText("Paso 2 de 7")).toBeVisible();

  await page.getByLabel("Categoría").fill("General");
  await page.getByLabel("Pregunta frecuente").fill("¿A qué hora es el check-in?");
  await page.getByLabel("Respuesta aprobada").fill("El check-in es a las 15:00.");
  await page.getByRole("button", { name: "Agregar pregunta" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Pregunta creada y publicada." })).toBeVisible();
  await expect(page.getByText("Publicadas: 1 · Borradores: 0")).toBeVisible();
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Paso 3 de 7")).toBeVisible();
  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.getByText("Paso 4 de 7")).toBeVisible();
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Paso 5 de 7")).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "WhatsApp conectado y activo." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Paso 6 de 7")).toBeVisible();
  await page.getByLabel("Pregunta de prueba").fill("Hola");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(
    page.locator('[data-preview-role="assistant"]'),
  ).toContainText("¡Hola! Soy el asistente de Casa Nueva.");
  await expect(page.getByText("Ya probaste el asistente en esta sesión.")).toBeVisible();
  const tryStored = await page.evaluate(() =>
    window.sessionStorage.getItem("onboarding.try.tenant-1.user-1"),
  );
  expect(tryStored).toBe("1");
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Paso 7 de 7")).toBeVisible();
  await page.getByRole("button", { name: "Publicar configuración" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Tu asistente está publicado." })).toBeVisible();
  await expect(
    page.getByRole("status").filter({
      hasText: "Todo listo: tu asistente está configurado y publicado.",
    }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Ir a la Bandeja" })).toHaveAttribute("href", "/");
  await expect(page.getByRole("link", { name: "Probar asistente" })).toHaveAttribute(
    "href",
    "/asistente?tab=probar",
  );
  const publishRequest = state.requests.find(
    (entry) => entry.method === "POST" && entry.path === "settings/publish",
  );
  expect((publishRequest?.body as { config: Record<string, unknown> }).config.business).toMatchObject({
    name: "Casa Nueva",
  });
});

test("resumes requested step, opens the first incomplete step and shows all-complete state", async ({
  page,
}) => {
  const state = seededState();
  await mockApi(page, state);

  await page.goto("/asistente/onboarding?step=4");
  await expect(page.getByText("Paso 4 de 7")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Qué puede hacer" })).toBeVisible();

  await page.goto("/asistente/onboarding");
  await expect(page.getByText("Paso 6 de 7")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pruébalo" })).toBeVisible();

  await page.addInitScript(() => {
    window.sessionStorage.setItem("onboarding.try.tenant-1.user-1", "1");
  });
  await page.goto("/asistente/onboarding");
  await expect(
    page.getByRole("status").filter({
      hasText: "Todo listo: tu asistente está configurado y publicado.",
    }),
  ).toBeVisible();
});

test("summary banner shows onboarding progress and links to next step", async ({ page }) => {
  const state = seededState();
  await mockApi(page, state);
  await page.goto("/asistente");

  await expect(page.getByText("Puesta en marcha · 6/7 pasos")).toBeVisible();
  await expect(page.getByRole("link", { name: "Continuar puesta en marcha" })).toHaveAttribute(
    "href",
    "/asistente/onboarding?step=6",
  );
});

test("dirty wizard asks to save draft before leaving via shell navigation", async ({ page }) => {
  const state = newTenantState();
  await mockApi(page, state);
  await page.goto("/asistente/onboarding?step=1");

  await page.getByLabel("Nombre del negocio").fill("Casa Sin Guardar");
  await page.getByRole("link", { name: "Asistente", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar borrador y salir" }).click();
  await expect.poll(() => state.requests.some((entry) => entry.path === "settings/draft")).toBe(true);
  await expect(page).toHaveURL(/\/asistente(?:\?tab=resumen)?$/);
});

test("connect step shows inactive channel explanation and retries", async ({ page }) => {
  const state = newTenantState();
  state.health = INACTIVE_HEALTH;
  await mockApi(page, state);
  await page.goto("/asistente/onboarding?step=5");

  await expect(page.getByText("El canal de WhatsApp está inactivo.")).toBeVisible();
  await expect(
    page.getByText(/La conexión del canal la configura el equipo\/soporte de Wasistant/),
  ).toBeVisible();
  state.health = ACTIVE_HEALTH;
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "WhatsApp conectado y activo." }),
  ).toBeVisible();
});

test("publish 422 errors are shown on the publish step", async ({ page }) => {
  const state = seededState();
  state.settings.draft = fullConfig("Casa Borrador");
  state.settings.draftVersion = 2;
  state.publishValidation = [
    { path: "business.name", message: "Publish rule violated" },
  ];
  await mockApi(page, state);
  await page.goto("/asistente/onboarding?step=7");

  await page.getByRole("button", { name: "Publicar configuración" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Nombre del negocio: Publish rule violated" }),
  ).toBeVisible();
});
