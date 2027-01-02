import { expect, test, type Page } from "@playwright/test";
import { selectRadixOption } from "./select-helpers";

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
  healthFailRemaining: number;
  healthOverride: Record<string, unknown> | null;
  healthDelayMs: number;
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
  gapPatchFailRemaining: number;
  gapPatchDelayMs: number;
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
    healthFailRemaining: 0,
    healthOverride: null,
    healthDelayMs: 0,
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
    gapPatchFailRemaining: 0,
    gapPatchDelayMs: 0,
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
      if (state.healthDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, state.healthDelayMs));
      }
      if (state.healthFailRemaining > 0) {
        state.healthFailRemaining -= 1;
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "health_unavailable", checkedAt: NOW }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state.healthOverride ?? OPERATIONAL_HEALTH),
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
      const requestedStatus = url.searchParams.get("status");
      const visible = state.knowledge.filter(
        (item) => !state.knowledgeHiddenIds.includes(item.id),
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items:
            requestedStatus === "archived"
              ? visible.filter((item) => item.status === "archived")
              : visible.filter((item) => item.status !== "archived"),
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

    if (path === "conversations" && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ conversations: [] }),
      });
      return;
    }

    if (path === "leads" && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ leads: [] }),
      });
      return;
    }

    if (path === "knowledge-gaps/disposition" && method === "PATCH") {
      const body = request.postDataJSON() as {
        normalizedQuestion?: string;
        locale?: string | null;
        disposition?: string;
        knowledgeItemId?: string;
      };
      state.knowledgeRequests.push({ method, path, body });
      if (state.gapPatchDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, state.gapPatchDelayMs));
      }
      if (state.gapPatchFailRemaining > 0) {
        state.gapPatchFailRemaining -= 1;
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "unavailable" }),
        });
        return;
      }
      state.gaps = state.gaps.filter(
        (gap) =>
          !(
            gap.normalizedQuestion === body.normalizedQuestion &&
            (gap.locale ?? null) === (body.locale ?? null)
          ),
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          disposition: body.disposition,
          ...(body.knowledgeItemId
            ? { linkedKnowledgeItemId: body.knowledgeItemId }
            : {}),
        }),
      });
      return;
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

test("assistant route exposes sidebar-driven sections and active headings", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/assistant");

  const nav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await expect(page.getByRole("heading", { name: "Personalidad" })).toBeVisible();
  await expect(page.getByRole("tablist")).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Personalidad" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByLabel("Tono")).toBeVisible();
  await expect(page.getByLabel("El asistente responde mensajes")).toBeVisible();
  await expect(page.getByLabel("Respuestas automáticas activadas")).toBeVisible();
  await expect(
    nav.getByRole("link", { name: "Catálogo" }),
  ).toHaveAttribute("href", "/catalog");

  await nav.getByRole("link", { name: "Reservas" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=reservas`);
  await expect(page.getByRole("heading", { name: "Reservas" })).toBeVisible();
  await expect(page.getByLabel("Nombre", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Servicio", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Fecha", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Hora", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Personas", { exact: true })).toBeVisible();

  await nav.getByRole("link", { name: "Atención humana" }).click();
  await expect(
    page.getByRole("heading", { name: "Atención humana" }),
  ).toBeVisible();
  await expect(page.getByLabel("Activar traspaso a una persona")).toBeVisible();
  await expect(page.getByLabel("Solo en horario laboral")).toBeVisible();
  await expect(page.getByText("Reglas de seguridad bloqueadas")).toBeVisible();
  await expect(page.getByText("Alergias y temas médicos")).toBeVisible();

  await nav.getByRole("link", { name: "Si no sabe" }).click();
  await expect(page.getByRole("heading", { name: "Si no sabe" })).toBeVisible();
  await expect(page.getByLabel("Si no sabe responder")).toHaveText("Rechazo cortés");

  await page.goto("/assistant?tab=inventada");
  await expect(page.getByRole("heading", { name: "Personalidad" })).toBeVisible();
  await expect(page.getByLabel("Tono")).toBeVisible();
});

test("home times follow the tenant timezone with a safe fallback", async ({ page }) => {
  const state = initialState();
  state.tenantTimezone = "UTC";
  await mockApi(page, state);
  await page.goto("/");

  const lastEvent = page.locator("p", { hasText: "Último evento:" });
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

test("knowledge route exposes sidebar-driven views and active headings", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/knowledge");

  const nav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await expect(page.getByRole("heading", { name: "Preguntas" })).toBeVisible();
  await expect(page.getByRole("tablist")).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Preguntas" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  await nav.getByRole("link", { name: "Traducciones ES/EN" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge?view=translations`);
  await expect(
    page.getByRole("heading", { name: "Traducciones ES/EN" }),
  ).toBeVisible();
  await expect(page.getByText("2 pares · 2 con traducción faltante")).toBeVisible();
  await expect(page.getByText("Falta una traducción").first()).toBeVisible();
  const pairFilter = page.getByRole("group", { name: "Filtrar traducciones" });
  await expect(pairFilter.getByRole("button", { name: "Solo faltantes" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await pairFilter.getByRole("button", { name: "Solo faltantes" }).click();
  await expect(pairFilter.getByRole("button", { name: "Solo faltantes" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator('a[href^="/asistente"]')).toHaveCount(0);

  await nav.getByRole("link", { name: "Por enseñar" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge?view=gaps`);
  await expect(page.getByRole("heading", { name: "Por enseñar" })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Por enseñar" }),
  ).toContainText("Preguntas sin respuesta");
  await expect(page.getByLabel("Periodo")).toHaveText("Últimos 30 días");

  await nav.getByRole("link", { name: "Preguntas" }).click();
  await expect(page.getByRole("heading", { name: "Preguntas" })).toBeVisible();
  await expect(page.getByLabel("Pregunta", { exact: true })).toBeVisible();
});

test("knowledge information shows localized schedule labels, hints and saves policies", async ({
  page,
}) => {
  const state = initialState();
  state.settings.published = {
    ...(state.settings.published as Record<string, unknown>),
    business: {
      name: "Casa Prueba",
      verticalId: "restaurant",
      timezone: "America/Hermosillo",
      languages: ["es", "en"],
      defaultLanguage: "es",
    },
  };
  await mockApi(page, state);
  await page.goto("/knowledge?view=information");

  await expect(
    page.getByRole("heading", { name: "Información y políticas" }),
  ).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Cena/ })).toBeVisible();
  await expect(page.getByRole("group", { name: /Comida.*Días/ })).toBeVisible();
  await expect(page.getByText("dinner", { exact: true })).toHaveCount(0);
  await expect(
    page.getByText("Minutos antes del cierre en que aún se aceptan reservas"),
  ).toBeVisible();
  await expect(
    page.getByText("Escribe una fecha YYYY-MM-DD por línea"),
  ).toBeVisible();

  const pets = page.getByLabel("Mascotas");
  await expect(pets).toHaveAttribute(
    "placeholder",
    "Ej. Mascotas bienvenidas en terraza; avísanos al reservar.",
  );
  await pets.fill("Sí, en terraza.");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draftBody = state.lastDraftPut as {
    config: { policies?: { pets?: string } };
  };
  expect(draftBody.config.policies?.pets).toBe("Sí, en terraza.");
  await expect(page.getByRole("status").filter({ hasText: "Borrador guardado" })).toBeVisible();
});

test("knowledge list filters/search and restores archived questions as drafts", async ({
  page,
}) => {
  const state = initialState();
  state.knowledge.push({
    id: "kn-3",
    locale: "es",
    category: "Servicios",
    question: "¿Rentan sillas de ruedas?",
    answer: "Sí, bajo solicitud.",
    status: "archived",
    updatedAt: NOW,
  });
  await mockApi(page, state);
  await page.goto("/knowledge");

  await expect(page.getByLabel("Buscar", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Estado")).toHaveText("Activas");
  await expect(page.getByLabel("Lengua")).toHaveText("Todos los idiomas");
  await expect(page.getByLabel("Tema")).toHaveText("Todas las categorías");

  await page.getByLabel("Buscar", { exact: true }).fill("parking");
  await expect(page.getByRole("listitem", { name: /Is parking included\?/ })).toBeVisible();
  await expect(page.getByRole("listitem", { name: /¿A qué hora es el check-in\?/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(page.getByRole("listitem", { name: /¿A qué hora es el check-in\?/ })).toBeVisible();

  await selectRadixOption(page, "Estado", "Publicadas");
  await expect(page.getByRole("listitem", { name: /¿A qué hora es el check-in\?/ })).toBeVisible();
  await expect(page.getByRole("listitem", { name: /Is parking included\?/ })).toHaveCount(0);
  await selectRadixOption(page, "Estado", "Borradores");
  await expect(page.getByRole("listitem", { name: /Is parking included\?/ })).toBeVisible();
  await expect(page.getByRole("listitem", { name: /¿A qué hora es el check-in\?/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Limpiar filtros" }).click();
  await selectRadixOption(page, "Estado", "Archivadas");
  await expect(page.getByText("Mostrando 1 pregunta(s)")).toBeVisible();
  const archivedRow = page.getByRole("listitem", { name: /¿Rentan sillas de ruedas\?/ });
  await expect(archivedRow).toBeVisible();
  await expect(archivedRow.getByText("Archivada")).toBeVisible();
  await archivedRow.getByRole("button", { name: "Restaurar" }).click();
  await expect(page.getByRole("status")).toContainText("Pregunta restaurada como borrador.");
  await expect
    .poll(() => state.knowledge.find((item) => item.id === "kn-3")?.status)
    .toBe("draft");
  const restoreRequest = state.knowledgeRequests.find(
    (entry) => entry.method === "PATCH" && entry.path === "knowledge/kn-3",
  );
  expect(restoreRequest?.body).toMatchObject({ status: "draft", expectedUpdatedAt: NOW });
  await expect(page.getByText("No hay preguntas archivadas.")).toBeVisible();

  await page.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(page.getByRole("listitem", { name: /¿Rentan sillas de ruedas\?/ })).toBeVisible();
  await expect(page.getByRole("listitem", { name: /¿Rentan sillas de ruedas\?/ }).getByText("Borrador")).toBeVisible();
});

test("knowledge route manages FAQ CRUD, publishes drafts and prefills from gaps", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/knowledge");

  await expect(page.getByRole("heading", { name: "Preguntas" })).toBeVisible();
  await expect(page.getByText("El asistente solo responde con preguntas publicadas.")).toBeVisible();

  const draftRow = page.getByRole("listitem", { name: /Is parking included\?/ });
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
  await expect(page.getByRole("listitem", { name: /Is parking included\?/ }).getByText("Borrador")).toBeVisible();
  state.publishDelayMs = 200;
  await page.getByRole("listitem", { name: /Is parking included\?/ }).getByRole("button", { name: "Publicar" }).click();
  await expect(
    page.getByRole("listitem", { name: /Is parking included\?/ }).getByRole("button", { name: "Editar" }),
  ).toBeDisabled();
  await expect.poll(() => state.knowledge.find((item) => item.id === "kn-2")?.status).toBe(
    "published",
  );
  await expect(
    page.getByRole("listitem", { name: /Is parking included\?/ }).getByRole("button", { name: "Editar" }),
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

  const editRow = page.getByRole("listitem", { name: /¿A qué hora es el check-in\?/ });
  await editRow.getByRole("button", { name: "Editar" }).click();
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue("¿A qué hora es el check-in?");
  await page.getByLabel("Respuesta aprobada").fill("El check-in es a las 16:00.");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect.poll(() => state.knowledge.find((item) => item.id === "kn-1")?.answer).toBe(
    "El check-in es a las 16:00.",
  );

  const archiveRow = page.getByRole("listitem", { name: /¿Hay kayaks\?/ });
  await archiveRow.getByRole("button", { name: "Archivar" }).click();
  await expect.poll(() => state.knowledge.some((item) => item.question === "¿Hay kayaks?")).toBe(
    false,
  );
  await expect(page.getByRole("status")).toContainText("Pregunta archivada");

  const shellNav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await page.getByLabel("Categoría").fill("Borrador temporal");
  await shellNav.getByRole("link", { name: "Por enseñar" }).click();
  const replaceDialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(replaceDialog).toBeVisible();
  await replaceDialog.getByRole("button", { name: "Descartar y salir" }).click();
  await expect(replaceDialog).toHaveCount(0);
  await expect(page).toHaveURL(`${BASE_URL}/knowledge?view=gaps`);
  await expect(page.getByText("¿Tienen estacionamiento?")).toBeVisible();
  expect(state.gapsRequests.at(-1)).toContain("days=30");
  await page.getByRole("button", { name: /Usar como pregunta/ }).click();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue("¿Tienen estacionamiento?");
  await expect(page.getByLabel("Pregunta", { exact: true })).toBeFocused();
  await expect(page.getByLabel("Categoría")).toHaveValue("");
  await expect(page.getByLabel("Idioma")).toHaveText("Español");
  expect(
    state.knowledgeRequests.filter((entry) => entry.method === "POST").length,
  ).toBe(1);

  await shellNav.getByRole("link", { name: "Por enseñar" }).click();
  const leaveDialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(leaveDialog).toBeVisible();
  await leaveDialog.getByRole("button", { name: "Descartar y salir" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge?view=gaps`);
  await selectRadixOption(page, "Periodo", "Últimos 7 días");
  await expect.poll(() => state.gapsRequests.at(-1)).toContain("days=7");
  await expect(
    page.getByText("Sin preguntas sin respuesta en los últimos 7 días."),
  ).toBeVisible();

  await shellNav.getByRole("link", { name: "Preguntas" }).click();
  await expect(page.getByRole("heading", { name: "Preguntas" })).toBeVisible();
  await page.getByLabel("Pregunta", { exact: true }).fill("Pregunta tras cambio");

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

  const row = page.getByRole("listitem", { name: /¿A qué hora es el check-in\?/ });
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

  const row = page.getByRole("listitem", { name: /¿A qué hora es el check-in\?/ });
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

  const row = page.getByRole("listitem", { name: /¿A qué hora es el check-in\?/ });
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
  const row = page.getByRole("listitem", { name: /¿A qué hora es el check-in\?/ });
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
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("button", { name: "Asistente" })
    .click();
  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Personalidad" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);

  await dialog.getByRole("button", { name: "Seguir editando" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue("Borrador sin guardar");

  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Personalidad" })
    .click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Descartar y salir" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=personalidad`);
  await expect(page.getByRole("heading", { name: "Personalidad" })).toBeVisible();
});

test("browser back guard preserves knowledge form on cancel and supports explicit discard", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/knowledge");
  await expect(page.getByLabel("Pregunta", { exact: true })).toBeVisible();
  await page.getByLabel("Pregunta", { exact: true }).fill("Borrador con historial");
  // Seed a same-document history entry so Back crosses the legacy document's
  // own popstate guard instead of unloading the document.
  await page.evaluate(() => {
    window.history.pushState({}, "", "/knowledge");
  });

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
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue("");
});

test("browser forward history stays available after a knowledge form becomes dirty", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/knowledge");
  await expect(page.getByLabel("Pregunta", { exact: true })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Ayuda" })
    .click();
  await expect(page).toHaveURL(`${BASE_URL}/help`);
  await expect(page.getByRole("heading", { name: "Ayuda" })).toBeVisible();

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
  await expect(page).toHaveURL(`${BASE_URL}/help`);
  await expect(page.getByRole("heading", { name: "Ayuda" })).toBeVisible();
});

test("browser back guard can save an assistant config draft before leaving", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("button", { name: "Asistente" })
    .click();
  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Personalidad" })
    .click();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=personalidad`);
  await expect(page.getByLabel("Tono")).toBeVisible();
  await selectRadixOption(page, "Tono", "Formal");

  const dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await page.goBack();
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=personalidad`);
  await dialog.getByRole("button", { name: "Guardar borrador y salir" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draftBody = state.lastDraftPut as { config: Record<string, unknown> };
  expect(draftBody.config.assistant).toMatchObject({ tone: "formal" });
  await expect(page).toHaveURL(`${BASE_URL}/`);
  await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
});

test("browser back and forward navigate normally without unsaved changes", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("button", { name: "Asistente" })
    .click();
  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Personalidad" })
    .click();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=personalidad`);
  await expect(page.getByLabel("Tono")).toBeVisible();

  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Reservas" })
    .click();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=reservas`);
  await expect(page.getByLabel("Nombre", { exact: true })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=personalidad`);
  await expect(page.getByRole("dialog", { name: "Cambios sin guardar" })).toHaveCount(0);
  await expect(page.getByLabel("Tono")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(`${BASE_URL}/`);
  await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=personalidad`);
  await expect(page.getByLabel("Tono")).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=reservas`);
  await expect(page.getByLabel("Nombre", { exact: true })).toBeVisible();
});

test("assistant configuration saves draft, publishes and maps validation errors", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/assistant?tab=personalidad");

  await expect(page.getByLabel("Tono")).toHaveText("Amigable");
  await expect(page.getByLabel("Nombre del negocio")).toHaveCount(0);
  const shellNav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await shellNav.getByRole("button", { name: "Ajustes" }).click();
  await expect(shellNav.getByRole("link", { name: "Sistema" })).toHaveAttribute(
    "href",
    "/settings",
  );
  await expect(page.getByLabel("Restaurante")).toHaveCount(0);
  await expect(
    page.getByText("Campos del paquete de restaurante"),
  ).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Reservas" })
    .click();
  await expect(page.getByLabel("Hora", { exact: true })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Personalidad" })
    .click();

  await selectRadixOption(page, "Tono", "Formal");
  await page.getByLabel("Ofrecer traspaso a una persona").check();
  await page.getByLabel("Largo máximo de respuesta").fill("50");
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Largo máximo de respuesta" }),
  ).toBeVisible();
  expect(state.lastPublishPost).toBeUndefined();

  await page.getByLabel("Largo máximo de respuesta").fill("1200");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draftBody = state.lastDraftPut as { config: Record<string, unknown> };
  expect(draftBody.config.schemaVersion).toBe(1);
  expect(draftBody.config.assistant).toMatchObject({
    tone: "formal",
    maxReplyLength: 1200,
  });
  expect(draftBody.config.modules).toMatchObject({
    humanHandoff: true,
    restaurant: false,
  });
  expect(draftBody.config.business).toMatchObject({ name: "Casa Prueba" });
  await expect(page.getByRole("status")).toContainText("Borrador guardado");
  await expect(page.getByText("Borrador v2 sin publicar")).toBeVisible();

  state.publishValidation = [
    { path: "assistant.tone", message: "Publish rule violated" },
  ];
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Tono: Publish rule violated" }),
  ).toBeVisible();

  state.publishValidation = undefined;
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect.poll(() => state.lastPublishPost).toBeTruthy();
  const publishBody = state.lastPublishPost as { config: Record<string, unknown> };
  expect(publishBody.config.assistant).toMatchObject({ tone: "formal" });
  await expect(page.getByRole("status")).toContainText("Configuración publicada");

  await page.goto("/knowledge");
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByRole("heading", { name: "Preguntas" })).toBeVisible();
  await page.goto("/settings");
  await expect(page).toHaveURL(`${BASE_URL}/settings`);
  await expect(page.getByRole("heading", { name: "Sistema" })).toBeVisible();
  await expect(page.getByLabel("Nombre del negocio")).toBeVisible();
  await page.goto("/settings/legal");
  await expect(page).toHaveURL(/\/settings\/legal$/);
});

test("enabling handoff auto-enables the module, warns, disables publish, and saves draft", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/assistant?tab=atencion-humana");

  await page.getByLabel("Activar traspaso a una persona").check();

  const warning = page
    .getByRole("alert")
    .filter({ hasText: "El traspaso está activo, pero falta la URL del webhook" });
  await expect(warning).toBeVisible();
  await expect(
    warning.getByRole("link", { name: "Ir a Configuración" }),
  ).toHaveAttribute("href", "/settings#integraciones");
  await expect(page.getByRole("button", { name: "Publicar" })).toBeDisabled();

  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draftBody = state.lastDraftPut as { config: Record<string, unknown> };
  expect(draftBody.config.handoff).toMatchObject({ enabled: true });
  expect(draftBody.config.modules).toMatchObject({ humanHandoff: true });
  await expect(page.getByRole("status")).toContainText("Borrador guardado");

  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Personalidad" })
    .click();
  await expect(page.getByRole("heading", { name: "Personalidad" })).toBeVisible();
  await expect(page.getByLabel("Ofrecer traspaso a una persona")).toBeChecked();
});

test("selecting human handoff fallback enables handoff prerequisites", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/assistant?tab=si-no-sabe");

  await selectRadixOption(page, "Si no sabe responder", "Pasar a una persona");
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "El traspaso está activo, pero falta la URL del webhook" }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Personalidad" })
    .click();
  const saveDialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(saveDialog).toBeVisible();
  await saveDialog.getByRole("button", { name: "Guardar borrador y salir" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=personalidad`);
  await expect(page.getByLabel("Ofrecer traspaso a una persona")).toBeChecked();
  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Atención humana" })
    .click();
  await expect(page.getByLabel("Activar traspaso a una persona")).toBeChecked();
});

test("assistant config confirms before discarding unsaved changes and saves before leaving", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/assistant?tab=personalidad");

  await selectRadixOption(page, "Tono", "Formal");
  const beforeUnloadPrevented = await page.evaluate(() => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(beforeUnloadPrevented).toBe(true);

  const homeLink = page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Inicio" });
  await homeLink.click();
  const dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Seguir editando" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("Tono")).toHaveText("Formal");
  expect(state.lastDraftPut).toBeUndefined();

  await homeLink.click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar borrador y salir" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draftBody = state.lastDraftPut as { config: Record<string, unknown> };
  expect(draftBody.config.assistant).toMatchObject({ tone: "formal" });
  await expect(page).toHaveURL(`${BASE_URL}/`);
  await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
});

test("#201 handoff enablement guides requirements in place and publishes", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/assistant?tab=atencion-humana");

  // Enable handoff — the requirements checklist appears immediately. The
  // module prerequisite is auto-enabled; only the webhook stays pending.
  await page.getByLabel("Activar traspaso a una persona").check();
  await expect(
    page.getByText("Requisitos para publicar con el traspaso activo"),
  ).toBeVisible();
  await expect(page.getByText("Listo").first()).toBeVisible();
  await expect(page.getByText("Pendiente").first()).toBeVisible();

  // The missing webhook blocks publish with a clear warning, not a dead end.
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "El traspaso está activo, pero falta la URL del webhook" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Publicar" })).toBeDisabled();

  // The webhook is Settings-owned: the actionable link navigates there and
  // the unsaved-changes guard offers to save the draft first.
  await page
    .getByRole("link", { name: "Configurar en Integraciones" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar borrador y salir" }).click();
  await expect(page).toHaveURL(/#integraciones/);
  await expect(page.getByLabel("URL del webhook de traspaso")).toBeVisible();
  await expect(state.lastDraftPut).toBeTruthy();

  // Complete the Settings-owned webhook requirement and save the draft.
  await page.getByLabel("URL del webhook de traspaso").fill(
    "https://hooks.example.com/handoff",
  );
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  await expect(page.getByRole("status")).toContainText("Borrador guardado");

  // Back in Assistant both requirements are ready: publish succeeds.
  await page.goto("/assistant?tab=atencion-humana");
  await expect(
    page.getByText("Configura la URL del webhook para publicar con el traspaso activo."),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Publicar" })).toBeEnabled();
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect.poll(() => state.lastPublishPost).toBeTruthy();
  const publishBody = state.lastPublishPost as { config: Record<string, unknown> };
  expect(publishBody.config.modules).toMatchObject({ humanHandoff: true });
  expect(publishBody.config.handoff).toMatchObject({
    enabled: true,
    notifyWebhookUrl: "https://hooks.example.com/handoff",
  });
  expect(publishBody.config.modules).toMatchObject({ humanHandoff: true });
  await expect(page.getByRole("status")).toContainText("Configuración publicada");
});

test("#201 human_handoff fallback auto-resolves prerequisites and publishes", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/assistant?tab=si-no-sabe");

  // Selecting the human_handoff fallback auto-enables handoff and the module,
  // so the missing webhook is the only blocker — no manual prerequisite edits.
  await selectRadixOption(page, "Si no sabe responder", "Pasar a una persona");
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "El traspaso está activo, pero falta la URL del webhook" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Publicar" })).toBeDisabled();

  // Navigate with the guarded sidebar, saving the draft so prerequisites stay.
  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Atención humana" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar borrador y salir" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=atencion-humana`);
  await expect(page.getByLabel("Activar traspaso a una persona")).toBeChecked();
  await expect(
    page.getByRole("button", { name: "Publicar" }),
  ).toBeDisabled();

  // Complete the webhook in Settings and publish from Assistant.
  await page
    .getByRole("link", { name: "Configurar en Integraciones" })
    .click();
  await expect(page).toHaveURL(/\/settings#integraciones$/);
  await page.getByLabel("URL del webhook de traspaso").fill(
    "https://hooks.example.com/handoff",
  );
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();

  await page.goto("/assistant?tab=si-no-sabe");
  await expect(page.getByRole("button", { name: "Publicar" })).toBeEnabled();
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect.poll(() => state.lastPublishPost).toBeTruthy();
  const publishBody = state.lastPublishPost as { config: Record<string, unknown> };
  expect(publishBody.config.assistant).toMatchObject({
    fallback: "human_handoff",
  });
  expect(publishBody.config.handoff).toMatchObject({
    enabled: true,
    notifyWebhookUrl: "https://hooks.example.com/handoff",
  });
  expect(publishBody.config.modules).toMatchObject({ humanHandoff: true });
  await expect(page.getByRole("status")).toContainText("Configuración publicada");
});

test("assistant tabs are usable on mobile without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/assistant");

  await expect(page.getByRole("heading", { name: "Personalidad" })).toBeVisible();
  await page.getByRole("button", { name: "Alternar navegación" }).click();
  const drawer = page.locator('[data-slot="sidebar-offcanvas"]');
  await drawer.getByRole("link", { name: "Reservas" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Nombre", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Probar asistente" }).click();
  await expect(page.getByLabel("Pregunta de prueba")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Alternar navegación" }).click();
  await drawer.getByRole("link", { name: "Atención humana" }).click();
  await page.keyboard.press("Escape");
  await expect(
    page.locator('[data-slot="locked-safety-rules"]'),
  ).toBeVisible();
  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});

test("assistant reservations tab uses agency pack vocabulary without party-size default", async ({
  page,
}) => {
  const state = initialState();
  state.settings.published = {
    ...state.settings.published,
    business: {
      name: "Casa Prueba",
      timezone: "America/Hermosillo",
      languages: ["es", "en"],
      defaultLanguage: "es",
      verticalId: "agency",
      packVersion: "1.0.0",
    },
    lead: { requiredFields: ["name", "service", "date"] },
  };
  await mockApi(page, state);
  await page.goto("/assistant?tab=reservas");

  await expect(page.getByRole("heading", { name: "Prospectos" })).toBeVisible();
  await expect(page.getByLabel("Servicio", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Personas", { exact: true })).not.toBeChecked();
});

test("vacation rental lead fields show pack-aware guidance and save contract", async ({
  page,
}) => {
  const state = initialState();
  state.settings.published = {
    ...state.settings.published,
    business: {
      name: "Casa Prueba",
      timezone: "America/Hermosillo",
      languages: ["es", "en"],
      defaultLanguage: "es",
      verticalId: "vacationRental",
      packVersion: "1.0.0",
    },
    lead: { requiredFields: ["name", "service", "date", "partySize"] },
  };
  await mockApi(page, state);
  await page.goto("/assistant?tab=reservas");

  await expect(page.getByRole("heading", { name: "Solicitudes" })).toBeVisible();
  await expect(
    page.getByText(
      "Marca los datos que el asistente pedirá cuando falten al registrar Solicitud.",
      { exact: false },
    ),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Recomendado por el paquete: Nombre, Propiedad, Fecha, Personas",
    ),
  ).toBeVisible();
  await expect(page.getByText("Recomendado", { exact: true })).toHaveCount(4);

  const property = page.getByLabel("Propiedad", { exact: true });
  await expect(property).toBeChecked();
  await expect(property).toHaveAttribute(
    "aria-describedby",
    "assistant-lead-field-service-description",
  );
  const description = page.locator("#assistant-lead-field-service-description");
  await expect(description).toContainText("Propiedad que solicita la persona.");
  await expect(description).toContainText("Ejemplo: Propiedad para dos personas.");
  await expect(description).toContainText(
    "Si lo marcas, el asistente lo pedirá cuando falte; si no, no será obligatorio.",
  );

  await property.uncheck();
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const body = state.lastDraftPut as { config: { lead: { requiredFields: string[] } } };
  expect(body.config.lead.requiredFields).toEqual(["name", "date", "partySize"]);
});

test("tours lead fields render English guidance without mobile overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.addInitScript(() => {
    window.localStorage.setItem("ab.ui.locale.v1", "en");
  });
  const state = initialState();
  state.settings.published = {
    ...state.settings.published,
    business: {
      name: "Casa Prueba",
      timezone: "America/Hermosillo",
      languages: ["es", "en"],
      defaultLanguage: "en",
      verticalId: "tours",
      packVersion: "1.0.0",
    },
    lead: { requiredFields: ["name", "service", "date", "partySize"] },
  };
  await mockApi(page, state);
  await page.goto("/assistant?tab=reservas");

  await expect(page.getByRole("heading", { name: "Requests" })).toBeVisible();
  await expect(
    page.getByText("Recommended by the pack: Name, Tour, Date, Guests"),
  ).toBeVisible();
  const tour = page.getByLabel("Tour", { exact: true });
  await expect(tour).toBeChecked();
  const description = page.locator("#assistant-lead-field-service-description");
  await expect(description).toContainText(
    "Requested Tour: what the person is asking about.",
  );
  await expect(description).toContainText(
    "If you mark it, the assistant asks for it when missing; if not, it is not required.",
  );
  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});

test("handoff health shows loading, error retry and live status without test controls", async ({
  page,
}) => {
  const state = initialState();
  state.healthDelayMs = 1200;
  state.healthFailRemaining = 1;
  await mockApi(page, state);
  await page.goto("/assistant?tab=atencion-humana");

  const block = page.locator('[data-slot="handoff-health"]');
  await expect(
    block.getByRole("heading", { name: "Estado del traspaso" }),
  ).toBeVisible();
  await expect(block.getByRole("status")).toContainText(
    "Verificando salud del asistente",
  );
  await expect(block.getByRole("alert")).toContainText(
    "No se pudo verificar la salud del asistente",
  );
  await expect(
    block.getByText(
      "Estado real del canal y del panel; no es una prueba del webhook configurado en Ajustes › Integraciones.",
    ),
  ).toBeVisible();
  await expect(
    block.getByRole("button", { name: /probar|enviar|test|send/i }),
  ).toHaveCount(0);

  state.healthDelayMs = 0;
  await block.getByRole("button", { name: "Reintentar" }).click();
  await expect(block.getByText("Operativo", { exact: true })).toBeVisible();
  await expect(block.getByText("Configurado y activo")).toBeVisible();
  await expect(block.getByText("Sin alertas pendientes.")).toBeVisible();
  await expect(block.getByText("Sin fallos registrados")).toBeVisible();
  await expect(
    block.getByRole("link", { name: "0 esperando atención" }),
  ).toHaveAttribute("href", "/inbox?owner=handoff_requested");
  await expect(
    block.getByRole("link", { name: "0 atendidas por una persona" }),
  ).toHaveAttribute("href", "/inbox?owner=human_owned");

  await page.getByLabel("Activar traspaso a una persona").check();
  await expect(
    page.getByText(
      "Estado según el borrador actual; no verificado en vivo.",
    ),
  ).toBeVisible();
});

test("handoff health shows attention reasons, inactive channel, counts and last alert", async ({
  page,
}) => {
  const state = initialState();
  state.healthOverride = {
    ...OPERATIONAL_HEALTH,
    status: "attention",
    reasons: ["channel_inactive", "pending_handoffs", "recent_failure"],
    whatsapp: { configured: true, active: false },
    pending: { handoffs: 2, humanOwned: 1 },
    lastFailureAt: NOW,
    lastAlert: {
      reason: "send_failed",
      errorCode: "400:131030",
      action: "Revisa la lista de destinatarios permitidos en Meta.",
      occurredAt: NOW,
    },
  };
  await mockApi(page, state);
  await page.goto("/assistant?tab=atencion-humana");

  const block = page.locator('[data-slot="handoff-health"]');
  await expect(block.getByText("Requiere atención", { exact: true })).toBeVisible();
  await expect(block.getByText("Inactivo", { exact: true })).toBeVisible();
  await expect(block).toContainText(
    "WhatsApp no está conectado; el canal está inactivo.",
  );
  await expect(block).toContainText(
    "Hay conversaciones esperando atención humana.",
  );
  await expect(block.getByRole("link", { name: "2 esperando atención" })).toBeVisible();
  await expect(
    block.getByRole("link", { name: "1 atendidas por una persona" }),
  ).toBeVisible();
  await expect(block).toContainText("Último fallo:");
  await expect(block).toContainText("send_failed");
  await expect(block).toContainText("400:131030");
  await expect(block).toContainText(
    "Revisa la lista de destinatarios permitidos en Meta.",
  );
  await expect(
    block.getByRole("button", { name: /probar|enviar|test|send/i }),
  ).toHaveCount(0);
});

test("locked safety rules explain enforcement and link to Help without controls", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/assistant?tab=atencion-humana");

  const locked = page.locator('[data-slot="locked-safety-rules"]');
  await expect(
    locked.getByText("Reglas de seguridad bloqueadas"),
  ).toBeVisible();
  await expect(locked).toContainText(
    "Estas reglas se aplican siempre en el servidor antes de las respuestas normales del asistente.",
  );
  await expect(locked).toContainText(
    "No se pueden desactivar en Ajustes, en el JSON avanzado ni en la API",
  );
  for (const rule of [
    "Alergias y temas médicos",
    "Grupos grandes",
    "Eventos privados y catering",
    "Cambios de reserva",
    "Quejas, errores y seguridad alimentaria",
    "Prensa, proveedores y empleo",
  ]) {
    await expect(locked.getByText(rule)).toBeVisible();
  }
  expect(
    await locked.locator('input, button, [role="checkbox"], [role="switch"]').count(),
  ).toBe(0);
  await expect(
    page.getByText("Reglas de seguridad para restaurantes"),
  ).toHaveCount(0);

  const helpLink = locked.getByRole("link", { name: "Más en Ayuda" });
  await expect(helpLink).toHaveAttribute("href", "/help#assistant-safety");
  await helpLink.click();
  await expect(page).toHaveURL(`${BASE_URL}/help#assistant-safety`);
  await expect(page.getByRole("heading", { name: "Ayuda" })).toBeVisible();
  await expect(page.locator("#assistant-safety")).toBeVisible();
});

test("knowledge duplicate warning requires explicit override and resets on edits", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/knowledge");

  await page.getByLabel("Categoría").fill("Horarios");
  await page.getByLabel("Pregunta", { exact: true }).fill("a que hora es el check-in");
  await page.getByLabel("Respuesta aprobada").fill("A las 15:00.");
  await page.getByRole("button", { name: "Guardar" }).click();

  const warning = page
    .getByRole("alert")
    .filter({ hasText: "Posible pregunta duplicada" });
  await expect(warning).toBeVisible();
  await expect(warning).toContainText("¿A qué hora es el check-in?");
  await expect(warning).toContainText("Publicada · Check-in");
  expect(
    state.knowledgeRequests.filter((entry) => entry.method === "POST"),
  ).toHaveLength(0);

  await warning.getByRole("button", { name: "Seguir editando" }).click();
  await expect(warning).toHaveCount(0);
  await expect(page.getByLabel("Pregunta", { exact: true })).toBeFocused();
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue(
    "a que hora es el check-in",
  );

  await page.getByLabel("Respuesta aprobada").fill("A las 16:00.");
  await page.getByRole("button", { name: "Guardar" }).click();
  const warningAgain = page
    .getByRole("alert")
    .filter({ hasText: "Posible pregunta duplicada" });
  await expect(warningAgain).toBeVisible();
  await warningAgain.getByRole("button", { name: "Guardar de todos modos" }).click();
  await expect
    .poll(
      () =>
        state.knowledgeRequests.filter((entry) => entry.method === "POST").length,
    )
    .toBe(1);
  await expect(page.getByRole("status")).toContainText("Pregunta guardada");
  await expect(
    page.getByRole("alert").filter({ hasText: "Posible pregunta duplicada" }),
  ).toHaveCount(0);
});

test("knowledge duplicate warning works in English and does not cross locales", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("ab.ui.locale.v1", "en");
  });
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/knowledge");

  await page.getByLabel("Category").fill("Parking");
  await selectRadixOption(page, "Language", "English");
  await page.getByLabel("Question", { exact: true }).fill("IS PARKING INCLUDED?");
  await page.getByLabel("Approved answer").fill("Yes, free.");
  await page.getByRole("button", { name: "Save" }).click();

  const warning = page
    .getByRole("alert")
    .filter({ hasText: "Possible duplicate question" });
  await expect(warning).toBeVisible();
  await expect(warning).toContainText("Is parking included?");
  await expect(warning).toContainText("Draft · Parking");
  expect(
    state.knowledgeRequests.filter((entry) => entry.method === "POST"),
  ).toHaveLength(0);

  await warning.getByRole("button", { name: "Keep editing" }).click();
  await expect(warning).toHaveCount(0);
  await selectRadixOption(page, "Language", "Spanish");
  await page.getByRole("button", { name: "Save" }).click();
  await expect
    .poll(
      () =>
        state.knowledgeRequests.filter((entry) => entry.method === "POST").length,
    )
    .toBe(1);
  await expect(page.getByRole("status")).toContainText("Question saved");
});

test("knowledge validation summary focuses mapped fields and previews answers read-only", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const state = initialState();
  state.knowledgeValidationOnce = [
    { path: "question", message: "Required" },
    { path: "pairId", message: "Unknown" },
  ];
  await mockApi(page, state);
  await page.goto("/knowledge");

  const preview = page.locator('[data-slot="knowledge-answer-preview"]');
  await expect(preview).toContainText("Vista previa de la respuesta");
  await expect(preview).toContainText(
    "Escribe una pregunta y una respuesta para ver la vista previa.",
  );
  await expect(preview.locator("button, input, textarea")).toHaveCount(0);

  await page.getByLabel("Pregunta", { exact: true }).fill("<b>¿Hay kayaks?</b>");
  await page
    .getByLabel("Respuesta aprobada")
    .fill("Sí, dos kayaks.\nIncluye remos.");
  await expect(preview).toContainText("<b>¿Hay kayaks?</b>");
  await expect(preview).toContainText("Sí, dos kayaks.");
  await expect(preview).toContainText("Incluye remos.");
  await expect(preview.locator("b")).toHaveCount(0);
  await expect(preview).toContainText("Idioma: Español");

  await page.getByRole("button", { name: "Guardar" }).click();
  const alert = page.getByRole("alert").filter({ hasText: "question: Required" });
  await expect(alert).toBeVisible();
  await expect(
    alert.getByRole("button", { name: "question: Required" }),
  ).toBeVisible();
  await expect(alert.getByText("pairId: Unknown")).toBeVisible();
  await expect(alert.getByRole("button", { name: "pairId: Unknown" })).toHaveCount(0);

  await alert.getByRole("button", { name: "question: Required" }).click();
  const question = page.getByLabel("Pregunta", { exact: true });
  await expect(question).toBeFocused();
  await expect(question).toHaveAttribute("aria-invalid", "true");
  await expect(question).toHaveAttribute("aria-describedby", "err-question");
  await expect(page.locator("#err-question")).toHaveText("Required");
  await expect(preview.locator("button, input, textarea")).toHaveCount(0);

  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});

test("knowledge gaps resolve with pending/error states and dismiss requires confirmation", async ({
  page,
}) => {
  const state = initialState();
  state.gapPatchDelayMs = 800;
  state.gapPatchFailRemaining = 1;
  state.gaps = [
    {
      normalizedQuestion: "tienen estacionamiento",
      sampleQuestion: "¿Tienen estacionamiento?",
      locale: "es",
      count: 3,
      lastSeen: NOW,
    },
    {
      normalizedQuestion: "pregunta sin idioma",
      sampleQuestion: "Pregunta sin idioma",
      locale: null,
      count: 1,
      lastSeen: NOW,
    },
  ];
  await mockApi(page, state);
  await page.goto("/knowledge?view=gaps");

  const panel = page.locator("#knowledge-panel-gaps");
  const esItem = panel.locator("li").filter({ hasText: "¿Tienen estacionamiento?" });
  const nullItem = panel.locator("li").filter({ hasText: "Pregunta sin idioma" });
  const dispositionRequests = () =>
    state.knowledgeRequests.filter((entry) => entry.path === "knowledge-gaps/disposition");

  const resolveButton = esItem.getByRole("button", {
    name: /Resolver pregunta sin respuesta/,
  });
  await resolveButton.click();
  await expect(esItem.getByText("Guardando…")).toBeVisible();
  await expect(resolveButton).toBeDisabled();
  await expect(
    panel
      .getByRole("alert")
      .filter({ hasText: "No se pudo actualizar la pregunta sin respuesta." }),
  ).toBeVisible();
  await expect(esItem).toBeVisible();
  await expect(resolveButton).toBeEnabled();
  expect(dispositionRequests()).toHaveLength(1);

  await resolveButton.click();
  await expect.poll(() => dispositionRequests().length).toBe(2);
  await expect(
    panel.getByRole("status").filter({ hasText: "Pregunta sin respuesta marcada como resuelta." }),
  ).toBeVisible();
  await expect(esItem).toHaveCount(0);
  await expect(nullItem).toBeVisible();
  expect(dispositionRequests().at(-1)?.body).toEqual({
    normalizedQuestion: "tienen estacionamiento",
    locale: "es",
    disposition: "resolved",
  });

  const dismissButton = nullItem.getByRole("button", {
    name: /Descartar pregunta sin respuesta/,
  });
  await dismissButton.click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("heading", { name: "Descartar pregunta sin respuesta" }),
  ).toBeVisible();
  await expect(dialog).toContainText(
    "volverá a aparecer si un cliente hace una pregunta similar",
  );
  expect(dispositionRequests()).toHaveLength(2);
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(nullItem).toBeVisible();
  await expect(dismissButton).toBeFocused();

  await dismissButton.click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Descartar" })
    .click();
  await expect.poll(() => dispositionRequests().length).toBe(3);
  expect(dispositionRequests().at(-1)?.body).toEqual({
    normalizedQuestion: "pregunta sin idioma",
    locale: null,
    disposition: "dismissed",
  });
  await expect(
    panel.getByText("Sin preguntas sin respuesta en los últimos 30 días."),
  ).toBeVisible();
});

test("knowledge gaps link to published same-locale FAQs and null-locale gaps to any published FAQ", async ({
  page,
}) => {
  const state = initialState();
  state.gaps = [
    {
      normalizedQuestion: "tienen estacionamiento",
      sampleQuestion: "¿Tienen estacionamiento?",
      locale: "es",
      count: 3,
      lastSeen: NOW,
    },
    {
      normalizedQuestion: "pregunta sin idioma",
      sampleQuestion: "Pregunta sin idioma",
      locale: null,
      count: 1,
      lastSeen: NOW,
    },
  ];
  state.knowledge.push({
    id: "kn-3",
    locale: "en",
    category: "Parking",
    question: "Do you have parking?",
    answer: "Yes, we do.",
    status: "published",
    updatedAt: NOW,
  });
  await mockApi(page, state);
  await page.goto("/knowledge?view=gaps");

  const panel = page.locator("#knowledge-panel-gaps");
  const esItem = panel.locator("li").filter({ hasText: "¿Tienen estacionamiento?" });
  const nullItem = panel.locator("li").filter({ hasText: "Pregunta sin idioma" });
  const dispositionRequests = () =>
    state.knowledgeRequests.filter((entry) => entry.path === "knowledge-gaps/disposition");

  await esItem
    .getByRole("button", { name: /Vincular pregunta sin respuesta/ })
    .click();
  let dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("heading", { name: "Vincular a pregunta publicada" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("radio", { name: /¿A qué hora es el check-in\?/ }),
  ).toBeVisible();
  await expect(dialog).not.toContainText("Do you have parking?");
  await dialog.getByRole("button", { name: "Vincular" }).click();
  await expect.poll(() => dispositionRequests().length).toBe(1);
  expect(dispositionRequests().at(-1)?.body).toEqual({
    normalizedQuestion: "tienen estacionamiento",
    locale: "es",
    disposition: "linked",
    knowledgeItemId: "kn-1",
  });
  await expect(
    panel.getByRole("status").filter({ hasText: "Pregunta sin respuesta vinculada a una pregunta publicada." }),
  ).toBeVisible();
  await expect(esItem).toHaveCount(0);
  await expect(nullItem).toBeVisible();

  await nullItem
    .getByRole("button", { name: /Vincular pregunta sin respuesta/ })
    .click();
  dialog = page.getByRole("alertdialog");
  await expect(
    dialog.getByRole("radio", { name: /¿A qué hora es el check-in\?/ }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("radio", { name: /Do you have parking\?/ }),
  ).toBeVisible();
  await expect(dialog).not.toContainText("Is parking included?");
  const confirm = dialog.getByRole("button", { name: "Vincular" });
  await expect(confirm).toBeDisabled();
  await dialog.getByRole("radio", { name: /Do you have parking\?/ }).check();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect.poll(() => dispositionRequests().length).toBe(2);
  expect(dispositionRequests().at(-1)?.body).toEqual({
    normalizedQuestion: "pregunta sin idioma",
    locale: null,
    disposition: "linked",
    knowledgeItemId: "kn-3",
  });
  await expect(
    panel.getByText("Sin preguntas sin respuesta en los últimos 30 días."),
  ).toBeVisible();
});

test("knowledge gap actions honor session guard", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  const initialMe = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/backend/me") && response.ok(),
  );
  await page.goto("/knowledge?view=gaps");
  await initialMe;
  await expect(
    page.getByRole("button", { name: /Resolver pregunta sin respuesta/ }),
  ).toBeVisible();
  await expect(
    page.locator('[data-slot="sidebar"]').getByText("Casa Prueba"),
  ).toBeVisible();

  state.meTenantId = "tenant-2";
  await page
    .getByRole("button", { name: /Resolver pregunta sin respuesta/ })
    .click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Tu sesión cambió. Recarga la página para continuar." }),
  ).toBeVisible();
  expect(
    state.knowledgeRequests.filter(
      (entry) => entry.path === "knowledge-gaps/disposition",
    ),
  ).toHaveLength(0);
});

test("knowledge gap actions render in English on mobile without overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.addInitScript(() => {
    window.localStorage.setItem("ab.ui.locale.v1", "en");
  });
  const state = initialState();
  state.gaps = [
    {
      normalizedQuestion: "tienen estacionamiento",
      sampleQuestion: "¿Tienen estacionamiento?",
      locale: "es",
      count: 3,
      lastSeen: NOW,
    },
    {
      normalizedQuestion: "do you have parking",
      sampleQuestion: "Do you have parking?",
      locale: "en",
      count: 1,
      lastSeen: NOW,
    },
  ];
  await mockApi(page, state);
  await page.goto("/knowledge?view=gaps");

  const panel = page.locator("#knowledge-panel-gaps");
  await expect(
    panel.getByRole("button", { name: /Resolve unanswered question/ }).first(),
  ).toBeVisible();
  await expect(
    panel.getByRole("button", { name: /Dismiss unanswered question/ }).first(),
  ).toBeVisible();
  await expect(
    panel.getByRole("button", { name: /Link unanswered question/ }).first(),
  ).toBeEnabled();
  await expect(
    panel.getByText("No matching published questions. Publish or create one first."),
  ).toBeVisible();
  await expect(
    panel.getByRole("button", { name: /Link unanswered question.*Do you have parking/ }),
  ).toBeDisabled();
  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});
