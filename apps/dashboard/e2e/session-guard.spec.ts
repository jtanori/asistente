import { expect, test, type Page } from "@playwright/test";
import { selectRadixOption } from "./select-helpers";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-24T12:00:00.000Z";
const SESSION_MESSAGE = "Tu sesión cambió. Recarga la página para continuar.";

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

const CONFIG = {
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
    fallback: "polite_decline",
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

interface RecordedRequest {
  method: string;
  path: string;
  headers: Record<string, string>;
}

interface SessionState {
  meTenantId: string;
  meUserId: string;
  meStatus: number;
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
  gaps: Array<{
    normalizedQuestion: string | null;
    sampleQuestion: string | null;
    locale: string | null;
    count: number;
    lastSeen: string | null;
  }>;
  requests: RecordedRequest[];
}

function initialState(): SessionState {
  return {
    meTenantId: "tenant-1",
    meUserId: "user-1",
    meStatus: 200,
    settings: {
      published: structuredClone(CONFIG),
      publishedVersion: 1,
      draft: null,
      draftVersion: null,
    },
    knowledge: [
      {
        id: "kn-1",
        locale: "es",
        category: "Check-in",
        question: "¿A qué hora es el check-in?",
        answer: "El check-in es a partir de las 15:00.",
        status: "published",
        updatedAt: NOW,
      },
    ],
    gaps: [
      {
        normalizedQuestion: "tienen estacionamiento",
        sampleQuestion: "¿Tienen estacionamiento?",
        locale: "es",
        count: 2,
        lastSeen: NOW,
      },
    ],
    requests: [],
  };
}

function switchSession(state: SessionState): void {
  state.meTenantId = "tenant-2";
  state.meUserId = "user-2";
}

async function mockApi(page: Page, state: SessionState): Promise<void> {
  await page.route("**/api/backend/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/backend\//, "");
    const method = request.method();
    state.requests.push({ method, path, headers: request.headers() });

    const json = async (status: number, body: unknown) => {
      await route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    };

    if (path === "me") {
      if (state.meStatus !== 200) {
        await json(state.meStatus, { error: "unavailable" });
        return;
      }
      await json(200, {
        user: {
          id: state.meUserId,
          email: `${state.meUserId}@demo.local`,
          fullName: state.meUserId === "user-1" ? "Dueño Demo" : "Otra Sesión",
          role: "owner",
          platformRole: null,
          tenantId: state.meTenantId,
          tenantName: state.meTenantId === "tenant-1" ? "Casa Prueba" : "Casa Dos",
        },
      });
      return;
    }

    if (path === "dashboard/health") {
      await json(200, HEALTH);
      return;
    }

    if (path === "settings" && method === "GET") {
      await json(200, state.settings);
      return;
    }

    if (path === "settings/draft" && method === "PUT") {
      const body = request.postDataJSON() as { config: Record<string, unknown> };
      state.settings = {
        ...state.settings,
        draft: body.config,
        draftVersion: (state.settings.draftVersion ?? 0) + 1,
      };
      await json(200, { ok: true, version: state.settings.draftVersion });
      return;
    }

    if (path === "settings/publish" && method === "POST") {
      const body = request.postDataJSON() as { config: Record<string, unknown> };
      state.settings = {
        published: body.config,
        publishedVersion: (state.settings.publishedVersion ?? 0) + 1,
        draft: null,
        draftVersion: null,
      };
      await json(200, { ok: true, version: state.settings.publishedVersion });
      return;
    }

    if (path === "knowledge" && method === "GET") {
      await json(200, { items: state.knowledge });
      return;
    }

    if (path === "knowledge" && method === "POST") {
      const body = request.postDataJSON() as { category: string; question: string; answer: string; locale: string };
      state.knowledge.push({
        id: `kn-${state.knowledge.length + 1}`,
        locale: body.locale,
        category: body.category,
        question: body.question,
        answer: body.answer,
        status: "published",
        updatedAt: NOW,
      });
      await json(201, { id: `kn-${state.knowledge.length}` });
      return;
    }

    if (path.startsWith("knowledge/") && (method === "PATCH" || method === "DELETE")) {
      await json(200, { ok: true });
      return;
    }

    if (path === "knowledge-gaps" && method === "GET") {
      await json(200, { gaps: state.gaps });
      return;
    }

    await json(404, { error: "not_mocked", path });
  });
}

function nonReadRequests(state: SessionState): RecordedRequest[] {
  return state.requests.filter(
    (entry) =>
      entry.method !== "GET" &&
      (entry.path.startsWith("knowledge") || entry.path.startsWith("settings")),
  );
}

test.beforeEach(async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
});

test("knowledge gap prefill cannot be saved under another tenant after session switch", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/knowledge");

  await expect(page.getByRole("heading", { name: "Preguntas" })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Por enseñar" })
    .click();
  await expect(page.getByRole("heading", { name: "Por enseñar" })).toBeVisible();
  await page.getByRole("button", { name: /Usar como pregunta/ }).click();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue(
    "¿Tienen estacionamiento?",
  );

  state.requests.length = 0;
  switchSession(state);
  await page.getByRole("button", { name: "Guardar" }).click();

  await expect(page.getByRole("alert").filter({ hasText: SESSION_MESSAGE })).toBeVisible();
  expect(nonReadRequests(state)).toEqual([]);
  await expect(page.getByRole("button", { name: "Recargar página" })).toBeVisible();
});

test("settings draft is blocked after session switch", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");
  await page.getByLabel("Nombre del negocio").fill("Casa Cambio");

  state.requests.length = 0;
  switchSession(state);
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByRole("alert").filter({ hasText: SESSION_MESSAGE })).toBeVisible();
  expect(nonReadRequests(state)).toEqual([]);
});

test("assistant draft save is blocked after session switch", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/assistant?tab=personalidad");
  await expect(page.getByLabel("Tono")).toBeVisible();
  await selectRadixOption(page, "Tono", "Formal");

  state.requests.length = 0;
  switchSession(state);
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByRole("alert").filter({ hasText: SESSION_MESSAGE })).toBeVisible();
  expect(nonReadRequests(state)).toEqual([]);
});

test("settings publish is blocked after session switch", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");
  await page.getByLabel("Nombre del negocio").fill("Casa Publicar");

  state.requests.length = 0;
  switchSession(state);
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: SESSION_MESSAGE })).toBeVisible();
  expect(nonReadRequests(state)).toEqual([]);
});

test("onboarding save is blocked after session switch", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/onboarding?step=1");
  await expect(page.getByRole("heading", { name: "Puesta en marcha" })).toBeVisible();
  await page.getByLabel("Nombre del negocio").fill("Casa Nueva");

  state.requests.length = 0;
  switchSession(state);
  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.getByRole("alert").filter({ hasText: SESSION_MESSAGE })).toBeVisible();
  expect(nonReadRequests(state)).toEqual([]);
});

test("onboarding FAQ creation is blocked after session switch", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/onboarding?step=4");
  await page.getByLabel("Categoría").fill("General");
  await page.getByLabel("Pregunta frecuente").fill("¿A qué hora es el check-in?");
  await page.getByLabel("Respuesta aprobada").fill("A las 15:00.");

  state.requests.length = 0;
  switchSession(state);
  await page.getByRole("button", { name: "Agregar pregunta" }).click();
  await expect(page.getByRole("alert").filter({ hasText: SESSION_MESSAGE })).toBeVisible();
  expect(nonReadRequests(state)).toEqual([]);
});

test("onboarding publish is blocked after session switch", async ({ page }) => {
  const state = initialState();
  state.settings = {
    published: null,
    publishedVersion: null,
    draft: structuredClone(CONFIG),
    draftVersion: 1,
  };
  await mockApi(page, state);
  await page.goto("/onboarding?step=7");
  await expect(page.getByRole("button", { name: "Publicar configuración" })).toBeEnabled();

  state.requests.length = 0;
  switchSession(state);
  await page.getByRole("button", { name: "Publicar configuración" }).click();
  await expect(page.getByRole("alert").filter({ hasText: SESSION_MESSAGE })).toBeVisible();
  expect(nonReadRequests(state)).toEqual([]);
});

test("focus/visibility check blocks a stale tab before any write", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");
  await expect(page.getByLabel("Nombre del negocio")).toBeVisible();

  state.requests.length = 0;
  switchSession(state);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));

  await expect(page.getByRole("alert").filter({ hasText: SESSION_MESSAGE })).toBeVisible();
  expect(nonReadRequests(state)).toEqual([]);
});

test("same tenant and user in two tabs keeps working and sends expected headers", async ({
  page,
  context,
}) => {
  const state = initialState();
  await mockApi(page, state);
  const second = await context.newPage();
  await mockApi(second, state);

  await page.goto("/settings");
  await second.goto("/settings");
  await expect(page.getByLabel("Nombre del negocio")).toBeVisible();
  await expect(second.getByLabel("Nombre del negocio")).toBeVisible();

  await page.getByLabel("Nombre del negocio").fill("Casa Pestaña 1");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Borrador guardado" })).toBeVisible();

  await second.getByLabel("Nombre del negocio").fill("Casa Pestaña 2");
  await second.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(second.getByRole("status").filter({ hasText: "Borrador guardado" })).toBeVisible();

  await expect(page.getByRole("alert").filter({ hasText: SESSION_MESSAGE })).toHaveCount(0);
  await expect(second.getByRole("alert").filter({ hasText: SESSION_MESSAGE })).toHaveCount(0);

  const saves = state.requests.filter(
    (entry) => entry.method === "PUT" && entry.path === "settings/draft",
  );
  expect(saves).toHaveLength(2);
  for (const save of saves) {
    expect(save.headers["x-ab-expected-tenant"]).toBe("tenant-1");
    expect(save.headers["x-ab-expected-user"]).toBe("user-1");
  }
});
