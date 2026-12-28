import { expect, test, type Page } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-21T12:00:00.000Z";
const CONFLICT_TIME = "2026-12-22T00:00:00.000Z";
const EDIT_CONFLICT_TIME = "2026-12-23T00:00:00.000Z";
const OPERATIONAL_HEALTH = {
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

interface MockState {
  meStatus: number;
  meTenantId: string;
  tenantTimezone?: string;
  knowledgeFailLoads: boolean;
  publishDelayMs: number;
  summaryErrorRemaining: number;
  summary: {
    openConversations: number;
    automatedConversations: number;
    activeHandoffs: number;
    newLeads: number;
    failedMessages: number;
    lastEventAt: string | null;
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
  knowledgeValidationOnce?: Array<{ path: string; message: string }>;
  knowledgeHiddenIds: string[];
  gaps: Array<{
    normalizedQuestion: string | null;
    sampleQuestion: string | null;
    locale: string | null;
    count: number;
    lastSeen: string | null;
  }>;
  gapsErrorRemaining: number;
  gapsRequests: string[];
  settings: {
    published: Record<string, unknown> | null;
    publishedVersion: number | null;
    draft: Record<string, unknown> | null;
    draftVersion: number | null;
  };
  publishValidation?: Array<{ path: string; message: string }>;
  publishConflictRemaining: number;
  editConflictRemaining: number;
  lastDraftPut?: unknown;
  lastPublishPost?: unknown;
  knowledgeRequests: Array<{ method: string; path: string; body?: unknown }>;
}

function initialState(): MockState {
  return {
    meStatus: 200,
    meTenantId: "tenant-1",
    tenantTimezone: "America/Hermosillo",
    knowledgeFailLoads: false,
    publishDelayMs: 0,
    summaryErrorRemaining: 0,
    summary: {
      openConversations: 3,
      automatedConversations: 2,
      activeHandoffs: 1,
      newLeads: 4,
      failedMessages: 0,
      lastEventAt: NOW,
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
      {
        id: "kn-2",
        locale: "en",
        category: "Parking",
        question: "Is parking included?",
        answer: "Yes, parking is included.",
        status: "draft",
        updatedAt: NOW,
      },
    ],
    gaps: [
      {
        normalizedQuestion: "tienen estacionamiento",
        sampleQuestion: "¿Tienen estacionamiento?",
        locale: "es",
        count: 3,
        lastSeen: NOW,
      },
    ],
    gapsErrorRemaining: 0,
    gapsRequests: [],
    settings: {
      published: {
        schemaVersion: 1,
        business: { name: "Casa Prueba" },
        assistant: { enabled: true, autoReplyEnabled: true },
        modules: { leadCapture: true, humanHandoff: false, vacationRental: true },
      },
      publishedVersion: 1,
      draft: null,
      draftVersion: null,
    },
    publishConflictRemaining: 0,
    editConflictRemaining: 0,
    knowledgeHiddenIds: [],
    knowledgeRequests: [],
  };
}

async function mockApi(page: Page, state: MockState): Promise<void> {
  await page.route("**/api/backend/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/backend\//, "");
    const method = request.method();

    if (path === "me") {
      if (state.meStatus !== 200) {
        await route.fulfill({
          status: state.meStatus,
          contentType: "application/json",
          body: JSON.stringify({ error: "unavailable" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          user: {
            id: "user-1",
            email: "owner@demo.local",
            fullName: "Dueño Demo",
            role: "owner",
            platformRole: "admin",
            tenantId: state.meTenantId,
            tenantName: "Casa Prueba",
            ...(state.tenantTimezone !== undefined
              ? { tenantTimezone: state.tenantTimezone }
              : {}),
          },
        }),
      });
      return;
    }

    if (path === "platform/legal") {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ error: "forbidden" }),
      });
      return;
    }

    if (path === "dashboard/health") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(OPERATIONAL_HEALTH),
      });
      return;
    }

    if (path === "dashboard/summary") {
      if (state.summaryErrorRemaining > 0) {
        state.summaryErrorRemaining -= 1;
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "unavailable" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state.summary),
      });
      return;
    }

    if (path === "knowledge" && method === "GET") {
      if (state.knowledgeFailLoads) {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "unavailable" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: state.knowledge.filter(
            (item) => !state.knowledgeHiddenIds.includes(item.id),
          ),
        }),
      });
      return;
    }

    if (path === "knowledge" && method === "POST") {
      const body = request.postDataJSON() as {
        locale: string;
        category: string;
        question: string;
        answer: string;
      };
      state.knowledgeRequests.push({ method, path, body });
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
      const id = `kn-${state.knowledge.length + 1}`;
      state.knowledge.push({ id, ...body, status: "published", updatedAt: NOW });
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ id }),
      });
      return;
    }

    const knowledgeMatch = path.match(/^knowledge\/([^/]+)$/);
    if (knowledgeMatch) {
      const id = decodeURIComponent(knowledgeMatch[1] ?? "");
      const item = state.knowledge.find((entry) => entry.id === id);
      if (!item) {
        await route.fulfill({ status: 404, body: JSON.stringify({ error: "not_found" }) });
        return;
      }
      if (method === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ item }),
        });
        return;
      }
      if (method === "PATCH") {
        const body = request.postDataJSON() as Record<string, unknown>;
        state.knowledgeRequests.push({ method, path, body });
        if (body.status === "published" && state.publishConflictRemaining > 0) {
          state.publishConflictRemaining -= 1;
          item.updatedAt = CONFLICT_TIME;
          await route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({
              error: "conflict",
              message: "knowledge item changed; reload and review again",
            }),
          });
          return;
        }
        if (body.status !== "published" && state.editConflictRemaining > 0) {
          state.editConflictRemaining -= 1;
          item.updatedAt = EDIT_CONFLICT_TIME;
          item.answer = "El check-in es a las 16:00.";
          await route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({
              error: "conflict",
              message: "knowledge item changed; reload and review again",
            }),
          });
          return;
        }
        const expected = body.expectedUpdatedAt;
        if (body.status === "published") {
          if (typeof expected !== "string") {
            await route.fulfill({
              status: 422,
              contentType: "application/json",
              body: JSON.stringify({
                error: "validation_failed",
                issues: [{ path: "expectedUpdatedAt", message: "required" }],
              }),
            });
            return;
          }
          if (expected !== item.updatedAt || item.status !== "draft") {
            await route.fulfill({
              status: 409,
              contentType: "application/json",
              body: JSON.stringify({
                error: "conflict",
                message: "knowledge item changed; reload and review again",
              }),
            });
            return;
          }
        } else if (expected !== undefined && expected !== item.updatedAt) {
          await route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({
              error: "conflict",
              message: "knowledge item changed; reload and review again",
            }),
          });
          return;
        }
        if (state.publishDelayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, state.publishDelayMs));
        }
        const updates = { ...body };
        delete updates.expectedUpdatedAt;
        Object.assign(item, updates, { updatedAt: NOW });
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ ok: true }),
        });
        return;
      }
      if (method === "DELETE") {
        state.knowledgeRequests.push({ method, path });
        state.knowledge = state.knowledge.filter((entry) => entry.id !== id);
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ ok: true, status: "archived" }),
        });
        return;
      }
    }

    if (path === "knowledge-gaps" && method === "GET") {
      state.gapsRequests.push(request.url());
      if (state.gapsErrorRemaining > 0) {
        state.gapsErrorRemaining -= 1;
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "unavailable" }),
        });
        return;
      }
      const days = Number(url.searchParams.get("days") ?? "30");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ gaps: days === 30 ? state.gaps : [] }),
      });
      return;
    }

    if (path === "settings" && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state.settings),
      });
      return;
    }

    if (path === "settings/draft" && method === "PUT") {
      const body = request.postDataJSON() as { config: Record<string, unknown> };
      state.lastDraftPut = body;
      state.settings.draft = body.config;
      state.settings.draftVersion = 2;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, version: 2 }),
      });
      return;
    }

    if (path === "settings/publish" && method === "POST") {
      const body = request.postDataJSON() as { config: Record<string, unknown> };
      state.lastPublishPost = body;
      if (state.publishValidation && state.publishValidation.length > 0) {
        await route.fulfill({
          status: 422,
          contentType: "application/json",
          body: JSON.stringify({ error: "validation_failed", issues: state.publishValidation }),
        });
        return;
      }
      state.settings.published = body.config;
      state.settings.publishedVersion = (state.settings.publishedVersion ?? 0) + 1;
      state.settings.draft = null;
      state.settings.draftVersion = null;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, version: state.settings.publishedVersion }),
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

test("assistant summary shows real metrics, actions, tabs and handles retry", async ({ page }) => {
  const state = initialState();
  state.summaryErrorRemaining = 1;
  await mockApi(page, state);
  await page.goto("/asistente");

  await expect(page.getByRole("heading", { name: "Asistente" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Resumen/ })).toHaveAttribute("aria-current", "page");

  const errorAlert = page.getByRole("alert").filter({ hasText: "No se pudo cargar el resumen." });
  await expect(errorAlert).toBeVisible();
  await page.getByRole("button", { name: "Reintentar" }).click();

  await expect(page.getByText("Conversaciones abiertas")).toBeVisible();
  await expect(page.getByText("Fallos registrados (histórico)")).toBeVisible();
  await expect(page.getByText("Último evento:")).toBeVisible();

  await expect(page.getByRole("link", { name: /Conversaciones abiertas/ })).toHaveAttribute(
    "href",
    "/inbox",
  );
  await expect(page.getByRole("link", { name: /Con el asistente/ })).toHaveAttribute(
    "href",
    "/inbox?owner=automated",
  );
  await expect(page.getByRole("link", { name: /Clientes nuevos/ })).toHaveAttribute(
    "href",
    "/leads",
  );
  await expect(page.getByRole("link", { name: "Requieren atención" })).toHaveAttribute(
    "href",
    "/inbox?owner=handoff_requested",
  );
  await expect(page.getByRole("link", { name: "Conmigo" })).toHaveAttribute(
    "href",
    "/inbox?owner=human_owned",
  );

  await expect(page.getByRole("link", { name: "Conocimiento" })).toHaveAttribute(
    "href",
    "/knowledge",
  );
  await page.getByRole("link", { name: "Conocimiento" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByRole("heading", { name: "Conocimiento" })).toBeVisible();

  await page.goto("/asistente");
  await page.getByRole("link", { name: "Configuración" }).click();
  await expect(page).toHaveURL(/tab=configuracion/);

  await page.goto("/asistente?tab=inventada");
  await expect(page.getByRole("link", { name: "Resumen" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByText("Conversaciones abiertas")).toBeVisible();
});

test("assistant times follow the tenant timezone with a safe fallback", async ({ page }) => {
  const state = initialState();
  state.tenantTimezone = "UTC";
  await mockApi(page, state);
  await page.goto("/asistente");

  const lastEvent = page.locator("p.meta", { hasText: "Último evento:" });
  await expect(lastEvent).toContainText(/12:00/);

  state.tenantTimezone = "America/Mexico_City";
  await page.reload();
  await expect(lastEvent).toContainText(/6:00/);

  state.tenantTimezone = "Zona/Invalida";
  await page.reload();
  await expect(lastEvent).toContainText(/5:00/);

  state.tenantTimezone = undefined;
  await page.reload();
  await expect(lastEvent).toContainText(/5:00/);
});

test("knowledge route exposes active FAQ/gaps views and disabled upcoming sections", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/knowledge");

  await expect(page.getByRole("heading", { name: "Conocimiento" })).toBeVisible();
  const tabs = page.getByRole("tablist", { name: "Secciones de Conocimiento" });
  await expect(tabs.getByRole("tab", { name: "Preguntas" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(tabs.getByRole("tab", { name: "Por enseñar" })).toHaveAttribute(
    "aria-selected",
    "false",
  );
  const infoTab = tabs.getByRole("tab", { name: /Información y políticas/ });
  await expect(infoTab).toBeDisabled();
  await expect(infoTab.getByText("Próximamente", { exact: true })).toBeVisible();
  const translation = page.locator('[data-disabled="true"]');
  await expect(translation).toContainText("Traducción ES/EN");
  await expect(translation.getByText("Próximamente", { exact: true })).toBeVisible();
  await expect(page.locator('a[href="/asistente?tab=conocimiento"]')).toHaveCount(0);

  await tabs.getByRole("tab", { name: "Por enseñar" }).click();
  await expect(tabs.getByRole("tab", { name: "Por enseñar" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("tabpanel")).toContainText("Preguntas sin respuesta");
  await expect(page.getByLabel("Periodo")).toHaveValue("30");
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);

  await tabs.getByRole("tab", { name: "Preguntas" }).click();
  await expect(page.getByLabel("Pregunta", { exact: true })).toBeVisible();
});

test("knowledge route manages FAQ CRUD, publishes drafts and prefills from gaps", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/knowledge");

  await expect(page.getByRole("heading", { name: "Conocimiento" })).toBeVisible();
  await expect(page.getByText("El asistente solo responde con preguntas publicadas.")).toBeVisible();

  const draftRow = page.getByRole("row", { name: /Is parking included\?/ });
  await expect(draftRow.getByText("Borrador")).toBeVisible();

  // Publishing the row currently open in the editor is blocked so edits cannot
  // be stranded on an obsolete revision.
  await draftRow.getByRole("button", { name: "Editar" }).click();
  await expect(draftRow.getByRole("button", { name: "Publicar" })).toBeDisabled();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(draftRow.getByRole("button", { name: "Publicar" })).toBeEnabled();

  state.publishConflictRemaining = 1;
  await draftRow.getByRole("button", { name: "Publicar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "knowledge item changed; reload and review again" }),
  ).toBeVisible();
  await expect(page.getByRole("row", { name: /Is parking included\?/ }).getByText("Borrador")).toBeVisible();
  state.publishDelayMs = 200;
  await page.getByRole("row", { name: /Is parking included\?/ }).getByRole("button", { name: "Publicar" }).click();
  await expect(
    page.getByRole("row", { name: /Is parking included\?/ }).getByRole("button", { name: "Editar" }),
  ).toBeDisabled();
  await expect.poll(() => state.knowledge.find((item) => item.id === "kn-2")?.status).toBe(
    "published",
  );
  await expect(
    page.getByRole("row", { name: /Is parking included\?/ }).getByRole("button", { name: "Editar" }),
  ).toBeEnabled();
  const publishRequests = state.knowledgeRequests.filter(
    (entry) =>
      entry.method === "PATCH" &&
      entry.path === "knowledge/kn-2" &&
      (entry.body as { status?: string }).status === "published",
  );
  const firstAttempt = publishRequests.at(-2);
  const retriedAttempt = publishRequests.at(-1);
  expect(firstAttempt).toBeTruthy();
  expect((firstAttempt?.body as { expectedUpdatedAt?: string }).expectedUpdatedAt).toBe(NOW);
  expect((retriedAttempt?.body as { expectedUpdatedAt?: string }).expectedUpdatedAt).toBe(
    CONFLICT_TIME,
  );

  await page.getByLabel("Categoría").fill("Servicios");
  await page.getByLabel("Pregunta", { exact: true }).fill("¿Hay kayaks?");
  await page.getByLabel("Respuesta aprobada").fill("Sí, hay dos kayaks.");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect.poll(() => state.knowledge.some((item) => item.question === "¿Hay kayaks?")).toBe(
    true,
  );
  await expect(page.getByRole("status")).toContainText("Pregunta guardada");

  const editRow = page.getByRole("row", { name: /¿A qué hora es el check-in\?/ });
  await editRow.getByRole("button", { name: "Editar" }).click();
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue("¿A qué hora es el check-in?");
  await page.getByLabel("Respuesta aprobada").fill("El check-in es a las 16:00.");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect.poll(() => state.knowledge.find((item) => item.id === "kn-1")?.answer).toBe(
    "El check-in es a las 16:00.",
  );

  const archiveRow = page.getByRole("row", { name: /¿Hay kayaks\?/ });
  await archiveRow.getByRole("button", { name: "Archivar" }).click();
  await expect.poll(() => state.knowledge.some((item) => item.question === "¿Hay kayaks?")).toBe(
    false,
  );
  await expect(page.getByRole("status")).toContainText("Pregunta archivada");

  await page.getByLabel("Categoría").fill("Borrador temporal");
  await page.getByRole("tab", { name: "Por enseñar" }).click();
  await expect(page.getByText("¿Tienen estacionamiento?")).toBeVisible();
  expect(state.gapsRequests.at(-1)).toContain("days=30");
  await page.getByRole("button", { name: /Usar como pregunta/ }).click();
  const replaceDialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(replaceDialog).toBeVisible();
  await replaceDialog.getByRole("button", { name: "Descartar y salir" }).click();
  await expect(replaceDialog).toHaveCount(0);
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue("¿Tienen estacionamiento?");
  await expect(page.getByLabel("Categoría")).toHaveValue("");
  await expect(page.getByLabel("Idioma")).toHaveValue("es");
  expect(
    state.knowledgeRequests.filter((entry) => entry.method === "POST").length,
  ).toBe(1);

  await page.getByRole("tab", { name: "Por enseñar" }).click();
  await page.getByLabel("Periodo").selectOption("7");
  await expect.poll(() => state.gapsRequests.at(-1)).toContain("days=7");
  await expect(
    page.getByText("Sin preguntas sin respuesta en los últimos 7 días."),
  ).toBeVisible();

  await page.getByRole("tab", { name: "Preguntas" }).click();

  // A stale tab must not save tenant-owned text after the browser session
  // switched to another tenant.
  state.meTenantId = "tenant-2";
  const postsBeforeTenantChange = state.knowledgeRequests.filter(
    (entry) => entry.method === "POST",
  ).length;
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Tu sesión cambió. Recarga la página para continuar." }),
  ).toBeVisible();
  expect(
    state.knowledgeRequests.filter((entry) => entry.method === "POST").length,
  ).toBe(postsBeforeTenantChange);
});

test("knowledge edit conflict preserves local text and allows loading the current version", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/knowledge");

  const row = page.getByRole("row", { name: /¿A qué hora es el check-in\?/ });
  await row.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel("Respuesta aprobada").fill("El check-in es a las 17:00.");
  state.editConflictRemaining = 1;
  await page.getByRole("button", { name: "Guardar" }).click();

  const conflictAlert = page
    .getByRole("alert")
    .filter({ hasText: "Otra persona actualizó esta pregunta" });
  await expect(conflictAlert).toBeVisible();
  await expect(page.getByLabel("Respuesta aprobada")).toHaveValue(
    "El check-in es a las 17:00.",
  );
  await expect(conflictAlert).toContainText("El check-in es a las 16:00.");
  await expect(conflictAlert).toContainText("Versión actual");
  const patchRequests = () =>
    state.knowledgeRequests.filter(
      (entry) => entry.method === "PATCH" && entry.path === "knowledge/kn-1",
    );
  expect(patchRequests()).toHaveLength(1);

  await conflictAlert
    .getByRole("button", { name: "Descartar mi texto y cargar versión actual" })
    .click();
  await expect(conflictAlert).toHaveCount(0);
  await expect(page.getByLabel("Respuesta aprobada")).toHaveValue(
    "El check-in es a las 16:00.",
  );
  await expect(page.getByRole("status")).toContainText("Versión actual cargada.");
  expect(patchRequests()).toHaveLength(1);
});

test("knowledge edit conflict requires explicit adoption before retrying", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/knowledge");

  const row = page.getByRole("row", { name: /¿A qué hora es el check-in\?/ });
  await row.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel("Respuesta aprobada").fill("El check-in es a las 17:00.");
  state.editConflictRemaining = 1;
  await page.getByRole("button", { name: "Guardar" }).click();

  const conflictAlert = page
    .getByRole("alert")
    .filter({ hasText: "Otra persona actualizó esta pregunta" });
  await expect(conflictAlert).toBeVisible();
  await expect(page.getByLabel("Respuesta aprobada")).toHaveValue(
    "El check-in es a las 17:00.",
  );
  const patchRequests = () =>
    state.knowledgeRequests.filter(
      (entry) => entry.method === "PATCH" && entry.path === "knowledge/kn-1",
    );
  expect(patchRequests()).toHaveLength(1);

  await conflictAlert
    .getByRole("button", { name: "Usar revisión actual con mi texto" })
    .click();
  await expect(conflictAlert).toHaveCount(0);
  await expect(page.getByLabel("Respuesta aprobada")).toHaveValue(
    "El check-in es a las 17:00.",
  );
  await expect(page.getByRole("status")).toContainText("Revisión actual adoptada");
  // Adopting is explicit and does not silently retry the write.
  expect(patchRequests()).toHaveLength(1);

  await page.getByRole("button", { name: "Guardar" }).click();
  await expect
    .poll(() => state.knowledge.find((item) => item.id === "kn-1")?.answer)
    .toBe("El check-in es a las 17:00.");
  await expect(page.getByRole("status")).toContainText("Pregunta actualizada");
  const requests = patchRequests();
  expect(requests).toHaveLength(2);
  expect((requests[0]?.body as { expectedUpdatedAt?: string }).expectedUpdatedAt).toBe(NOW);
  expect((requests[1]?.body as { expectedUpdatedAt?: string }).expectedUpdatedAt).toBe(
    EDIT_CONFLICT_TIME,
  );
});

test("knowledge conflict recovery uses direct id lookup outside the active list", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/knowledge");

  const row = page.getByRole("row", { name: /¿A qué hora es el check-in\?/ });
  await row.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel("Respuesta aprobada").fill("El check-in es a las 17:00.");
  state.editConflictRemaining = 1;
  state.knowledgeHiddenIds = ["kn-1"];
  await page.getByRole("button", { name: "Guardar" }).click();

  const conflictAlert = page
    .getByRole("alert")
    .filter({ hasText: "Otra persona actualizó esta pregunta" });
  await expect(conflictAlert).toBeVisible();
  await expect(conflictAlert).toContainText("El check-in es a las 16:00.");
  await expect(page.getByLabel("Respuesta aprobada")).toHaveValue(
    "El check-in es a las 17:00.",
  );

  await conflictAlert
    .getByRole("button", { name: "Usar revisión actual con mi texto" })
    .click();
  await expect(conflictAlert).toHaveCount(0);
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect
    .poll(() => state.knowledge.find((item) => item.id === "kn-1")?.answer)
    .toBe("El check-in es a las 17:00.");
});

test("knowledge validation errors are visible and accessible", async ({ page }) => {
  const state = initialState();
  state.knowledgeValidationOnce = [{ path: "question", message: "Required" }];
  await mockApi(page, state);
  await page.goto("/knowledge");

  await page.getByLabel("Pregunta", { exact: true }).fill("Pregunta sin respuesta");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "question: Required" })).toBeVisible();

  // Archiving must stay available for containment even if the account probe fails.
  state.meStatus = 500;
  const row = page.getByRole("row", { name: /¿A qué hora es el check-in\?/ });
  await row.getByRole("button", { name: "Archivar" }).click();
  await expect.poll(() => state.knowledge.some((item) => item.id === "kn-1")).toBe(false);
  await expect(page.getByRole("status")).toContainText("Pregunta archivada");
});

test("retrying knowledge load does not overwrite text typed over a stored draft", async ({
  page,
}) => {
  const state = initialState();
  state.knowledgeFailLoads = true;
  await page.addInitScript(() => {
    window.sessionStorage.setItem(
      "ab.knowledge.draft.v1:tenant-1:user-1",
      JSON.stringify({
        id: null,
        category: "General",
        question: "Borrador viejo",
        answer: "Respuesta vieja",
        locale: "es",
        updatedAt: null,
      }),
    );
  });
  await mockApi(page, state);
  await page.goto("/knowledge");

  await expect(
    page.getByRole("alert").filter({ hasText: "No se pudieron cargar las preguntas." }),
  ).toBeVisible();
  await page.getByLabel("Pregunta", { exact: true }).fill("Texto nuevo");
  state.knowledgeFailLoads = false;
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue("Texto nuevo");
  await expect(page.getByText("Recuperamos un borrador sin guardar.")).toHaveCount(0);
});

test("knowledge form confirms before discarding unsaved changes on navigation", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/knowledge");

  await page.getByLabel("Pregunta", { exact: true }).fill("Borrador sin guardar");
  const beforeUnloadPrevented = await page.evaluate(() => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(beforeUnloadPrevented).toBe(true);

  await page
    .getByRole("navigation", { name: "Secciones" })
    .getByRole("link", { name: "Asistente" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);

  await dialog.getByRole("button", { name: "Seguir editando" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue("Borrador sin guardar");

  await page
    .getByRole("navigation", { name: "Secciones" })
    .getByRole("link", { name: "Asistente" })
    .click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Descartar y salir" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/asistente`);
  await expect(page.getByText("Conversaciones abiertas")).toBeVisible();
});

test("browser back guard preserves knowledge form on cancel and supports explicit discard", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/asistente");
  await expect(page.getByText("Conversaciones abiertas")).toBeVisible();
  await page.getByRole("link", { name: "Conocimiento" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await page.getByLabel("Pregunta", { exact: true }).fill("Borrador con historial");

  const dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await page.goBack();
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue("Borrador con historial");

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue("Borrador con historial");

  await page.goBack();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Seguir editando" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue("Borrador con historial");

  await page.goBack();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Descartar y salir" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/asistente`);
  await expect(page.getByText("Conversaciones abiertas")).toBeVisible();

  await page.goForward();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByRole("heading", { name: "Conocimiento" })).toBeVisible();
});

test("browser forward history stays available after a knowledge form becomes dirty", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/knowledge");
  await expect(page.getByLabel("Pregunta", { exact: true })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Secciones" })
    .getByRole("link", { name: "Asistente" })
    .click();
  await expect(page).toHaveURL(`${BASE_URL}/asistente`);

  await page.goBack();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByLabel("Pregunta", { exact: true })).toBeVisible();
  await page.getByLabel("Pregunta", { exact: true }).fill("Borrador con Forward");

  const dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await page.goForward();
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue("Borrador con Forward");

  await dialog.getByRole("button", { name: "Seguir editando" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue("Borrador con Forward");

  await page.goForward();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Descartar y salir" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/asistente`);
  await expect(page.getByText("Conversaciones abiertas")).toBeVisible();
});

test("browser back guard can save a settings draft before leaving", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/asistente");
  await page.getByRole("link", { name: "Configuración" }).click();
  await expect(page).toHaveURL(/tab=configuracion/);
  await expect(page.getByLabel("Nombre del negocio")).toBeVisible();
  await page.getByLabel("Nombre del negocio").fill("Cambio con Back");

  const dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await page.goBack();
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/tab=configuracion/);
  await dialog.getByRole("button", { name: "Guardar borrador y salir" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draftBody = state.lastDraftPut as { config: Record<string, unknown> };
  expect(draftBody.config.business).toMatchObject({ name: "Cambio con Back" });
  await expect(page).toHaveURL(/\/asistente$/);
  await expect(page.getByText("Conversaciones abiertas")).toBeVisible();
});

test("browser back and forward navigate normally without unsaved changes", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/asistente");
  await page.getByRole("link", { name: "Conocimiento" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByRole("heading", { name: "Conocimiento" })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Secciones" })
    .getByRole("link", { name: "Asistente" })
    .click();
  await expect(page).toHaveURL(`${BASE_URL}/asistente`);
  await expect(page.getByText("Conversaciones abiertas")).toBeVisible();
  await page.getByRole("link", { name: "Configuración" }).click();
  await expect(page).toHaveURL(/tab=configuracion/);
  await expect(page.getByLabel("Nombre del negocio")).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(`${BASE_URL}/asistente`);
  await expect(page.getByRole("dialog", { name: "Cambios sin guardar" })).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByRole("heading", { name: "Conocimiento" })).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(`${BASE_URL}/asistente`);
  await page.goForward();
  await expect(page).toHaveURL(/tab=configuracion/);
  await expect(page.getByLabel("Nombre del negocio")).toBeVisible();
});

test("settings structured editor saves draft, publishes and maps errors", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/asistente?tab=configuracion");

  await expect(page.getByLabel("Nombre del negocio")).toHaveValue("Casa Prueba");
  await expect(page.getByLabel("Zona horaria")).toHaveValue("America/Hermosillo");
  await expect(page.getByLabel("schemaVersion")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Contenido legal" })).toBeVisible();

  await page.getByLabel("Nombre del negocio").fill("  Casa Actualizada  ");
  await page.getByLabel("Tono").selectOption("formal");
  await page.getByLabel("Restaurante").check();

  // Publish rules are validated locally before calling the API.
  await page.getByLabel("Activar traspaso a una persona").check();
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "URL del webhook de traspaso" }),
  ).toBeVisible();
  expect(state.lastPublishPost).toBeUndefined();

  await page.getByLabel(/Avisarme por WhatsApp/).check();
  await page.getByLabel("URL del webhook de traspaso").fill("https://hooks.example.test/handoff");
  await page.getByLabel("Ofrecer traspaso a una persona").check();
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Teléfono del dueño" }),
  ).toBeVisible();

  await page.getByLabel(/Avisarme por WhatsApp/).uncheck();
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draftBody = state.lastDraftPut as { config: Record<string, unknown> };
  expect(draftBody.config.schemaVersion).toBe(1);
  expect(draftBody.config.business).toMatchObject({ name: "Casa Actualizada" });
  expect(draftBody.config.assistant).toMatchObject({ tone: "formal" });
  expect(draftBody.config.modules).toMatchObject({ restaurant: true, humanHandoff: true });
  expect(draftBody.config.handoff).toMatchObject({
    enabled: true,
    notifyWebhookUrl: "https://hooks.example.test/handoff",
  });
  expect(draftBody.config.notifications).toEqual({});
  await expect(page.getByRole("status")).toContainText("Borrador guardado");
  await expect(page.getByText("Borrador v2 sin publicar")).toBeVisible();

  state.publishValidation = [
    { path: "business.name", message: "Publish rule violated" },
  ];
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Nombre del negocio: Publish rule violated" }),
  ).toBeVisible();

  state.publishValidation = undefined;
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect.poll(() => state.lastPublishPost).toBeTruthy();
  const publishBody = state.lastPublishPost as { config: Record<string, unknown> };
  expect(publishBody.config.business).toMatchObject({ name: "Casa Actualizada" });
  await expect(page.getByRole("status")).toContainText("Configuración publicada");

  await page.goto("/knowledge");
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByRole("heading", { name: "Conocimiento" })).toBeVisible();
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/asistente\?tab=configuracion$/);
  await expect(page.getByLabel("Nombre del negocio")).toBeVisible();
  await page.goto("/settings/legal");
  await expect(page).toHaveURL(/\/settings\/legal$/);
});

test("settings JSON advanced stays in sync and blocks invalid JSON", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/asistente?tab=configuracion");

  await page.getByText("Opciones avanzadas (JSON)").click();
  const jsonField = page.getByLabel("Configuración avanzada (JSON)");
  await expect(jsonField).toBeVisible();
  const original = JSON.parse(await jsonField.inputValue()) as Record<string, unknown>;
  const edited = {
    ...original,
    customField: "keep-me",
    business: {
      ...(original.business as Record<string, unknown>),
      name: "Casa JSON",
    },
    assistant: {
      ...(original.assistant as Record<string, unknown>),
      tone: "concise",
    },
  };
  await jsonField.fill(JSON.stringify(edited, null, 2));
  await expect(page.getByLabel("Nombre del negocio")).toHaveValue("Casa JSON");
  await expect(page.getByLabel("Tono")).toHaveValue("concise");

  await jsonField.fill("{ not valid json");
  await expect(
    page.getByRole("alert").filter({ hasText: "El JSON no es válido" }),
  ).toBeVisible();
  await expect(page.getByLabel("Nombre del negocio")).toBeDisabled();
  await expect(page.getByRole("button", { name: "Guardar borrador" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Publicar" })).toBeDisabled();

  await jsonField.fill("[]");
  await expect(
    page.getByRole("alert").filter({ hasText: "debe ser un objeto JSON" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Descartar cambios JSON" }).click();
  await expect(page.getByLabel("Nombre del negocio")).toBeEnabled();
  await expect(page.getByLabel("Nombre del negocio")).toHaveValue("Casa JSON");

  await jsonField.fill(JSON.stringify(edited, null, 2));
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draftBody = state.lastDraftPut as { config: Record<string, unknown> };
  expect(draftBody.config.customField).toBe("keep-me");
  expect(draftBody.config.business).toMatchObject({ name: "Casa JSON" });
});

test("settings form confirms before discarding unsaved changes and can save before leaving", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/asistente?tab=configuracion");

  await page.getByLabel("Nombre del negocio").fill("Cambio sin guardar");
  const beforeUnloadPrevented = await page.evaluate(() => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(beforeUnloadPrevented).toBe(true);

  await page.getByRole("link", { name: "Conocimiento" }).click();
  const dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Seguir editando" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("Nombre del negocio")).toHaveValue("Cambio sin guardar");
  expect(state.lastDraftPut).toBeUndefined();

  await page.getByRole("link", { name: "Conocimiento" }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar borrador y salir" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draftBody = state.lastDraftPut as { config: Record<string, unknown> };
  expect(draftBody.config.business).toMatchObject({ name: "Cambio sin guardar" });
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByRole("heading", { name: "Conocimiento" })).toBeVisible();
});

test("assistant tabs are usable on mobile without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/asistente");

  await expect(page.getByRole("link", { name: "Resumen" })).toBeVisible();
  await page.getByRole("link", { name: "Conocimiento" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByRole("heading", { name: "Conocimiento" })).toBeVisible();
  await page.getByRole("tab", { name: "Por enseñar" }).click();
  await expect(page.getByLabel("Periodo")).toBeVisible();
  await page
    .getByRole("navigation", { name: "Navegación principal" })
    .getByRole("link", { name: "Asistente" })
    .click();
  await page.getByRole("link", { name: "Configuración" }).click();
  await expect(page.getByLabel("Nombre del negocio")).toBeVisible();

  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});
