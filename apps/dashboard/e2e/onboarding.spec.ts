import { expect, test, type Page } from "@playwright/test";
import { selectRadixOption } from "./select-helpers";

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
  onboardingComplete: boolean;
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
    onboardingComplete: false,
    previewReply: "¡Hola! Soy el asistente de Casa Nueva. ¿En qué puedo ayudarte?",
  };
}

function seededState(): OnboardingMockState {
  const state = newTenantState();
  state.settings.published = fullConfig();
  state.settings.publishedVersion = 1;
  state.onboardingComplete = true;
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
    if (path === "onboarding/status" && method === "GET") {
      return json(200, { complete: state.onboardingComplete });
    }
    if (path === "onboarding/complete" && method === "POST") {
      state.requests.push({ method, path });
      if (state.settings.published === null) {
        return json(409, { error: "onboarding_incomplete" });
      }
      state.onboardingComplete = true;
      return json(200, { ok: true, complete: true });
    }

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
      state.settings.publishedVersion =
        (state.settings.publishedVersion ?? 0) + 1;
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
          knowledgePublished: state.knowledge.filter(
            (item) => item.status === "published",
          ).length,
          knowledgeDraft: state.knowledge.filter(
            (item) => item.status === "draft",
          ).length,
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
  await page.goto("/onboarding?step=1");

  await expect(
    page.getByRole("heading", { name: "Puesta en marcha" }),
  ).toBeVisible();
  await expect(page.getByText("Paso 1 de 7")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tu negocio" })).toBeVisible();
  await page.getByLabel("Nombre del negocio").fill("Casa Nueva");
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect.poll(() => state.requests.length).toBeGreaterThan(0);
  const firstDraft = state.requests.find(
    (entry) => entry.method === "PUT" && entry.path === "settings/draft",
  );
  expect(
    (firstDraft?.body as { config: Record<string, unknown> }).config.business,
  ).toMatchObject({
    name: "Casa Nueva",
  });

  await expect(page.getByText("Paso 2 de 7")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Horarios y reglas" }),
  ).toBeVisible();
  await expect(page.getByText("Bloques de servicio")).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Política de reservas" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Paso 3 de 7")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tu menú" })).toBeVisible();
  await expect(page.getByText("Tu catálogo es opcional")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Administrar catálogo" }),
  ).toHaveAttribute("href", "/catalog");
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Paso 4 de 7")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Revisa lo que sabe" }),
  ).toBeVisible();
  await page.getByLabel("Categoría").fill("General");
  await page.getByLabel("Pregunta frecuente").fill("¿A qué hora es el check-in?");
  await page.getByLabel("Respuesta aprobada").fill("El check-in es a las 15:00.");
  await page.getByRole("button", { name: "Agregar pregunta" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Pregunta creada y publicada." }),
  ).toBeVisible();
  await expect(
    page.getByText("Publicadas: 1 · Borradores: 0"),
  ).toBeVisible();
  await expect(
    page
      .getByRole("list", { name: "Conocimiento guardado" })
      .getByText("¿A qué hora es el check-in?"),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Gestionar conocimiento" }),
  ).toHaveAttribute("href", "/knowledge");
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Paso 5 de 7")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Cómo responderá" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Ir a Configuración" }),
  ).toHaveAttribute("href", "/settings#integraciones");
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Paso 6 de 7")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pruébalo" })).toBeVisible();
  await page.getByLabel("Pregunta de prueba").fill("Hola");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.locator('[data-preview-role="assistant"]')).toContainText(
    "¡Hola! Soy el asistente de Casa Nueva.",
  );
  await expect(
    page.getByText("Ya probaste el asistente en esta sesión."),
  ).toBeVisible();
  const tryStored = await page.evaluate(() =>
    window.sessionStorage.getItem("onboarding.try.tenant-1.user-1"),
  );
  expect(tryStored).toBe("1");
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Paso 7 de 7")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Revisa, conecta y publica" }),
  ).toBeVisible();
  await expect(page.getByText("Guardamos tu progreso.")).toBeVisible();
  await page.getByRole("button", { name: "Publicar configuración" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Tu asistente está publicado." }),
  ).toBeVisible();
  await expect(
    page.getByRole("status").filter({
      hasText: "Todo listo: tu asistente está configurado y publicado.",
    }),
  ).toBeVisible();
  await expect(page.getByText("Tu asistente está activo.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ir a la Bandeja" })).toHaveAttribute(
    "href",
    "/inbox",
  );
  await expect(
    page.getByRole("link", { name: "Probar asistente" }),
  ).toHaveAttribute("href", "/assistant?preview=1");
  const publishRequest = state.requests.find(
    (entry) => entry.method === "POST" && entry.path === "settings/publish",
  );
  expect(
    (publishRequest?.body as { config: Record<string, unknown> }).config
      .business,
  ).toMatchObject({
    name: "Casa Nueva",
  });
});

test("resumes requested step, opens the first incomplete step and shows all-complete state", async ({
  page,
}) => {
  const state = seededState();
  await mockApi(page, state);

  await page.goto("/onboarding?step=4");
  await expect(page.getByText("Paso 4 de 7")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Revisa lo que sabe" }),
  ).toBeVisible();

  await page.goto("/onboarding");
  await expect(page.getByText("Paso 6 de 7")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pruébalo" })).toBeVisible();

  await page.addInitScript(() => {
    window.sessionStorage.setItem("onboarding.try.tenant-1.user-1", "1");
  });
  await page.goto("/onboarding");
  await expect(
    page.getByRole("status").filter({
      hasText: "Todo listo: tu asistente está configurado y publicado.",
    }),
  ).toBeVisible();
  await expect(page.getByText("Tu asistente está activo.")).toBeVisible();
});

test("step navigation saves a dirty draft and resumes it after reload", async ({
  page,
}) => {
  const state = newTenantState();
  await mockApi(page, state);
  await page.goto("/onboarding?step=1");

  await page.getByLabel("Nombre del negocio").fill("Casa Guardada");
  const nav = page.getByRole("navigation", { name: "Pasos de puesta en marcha" });
  await nav.getByRole("button", { name: /Revisa lo que sabe/ }).click();

  await expect(page.getByText("Paso 4 de 7")).toBeVisible();
  await expect(
    state.requests.some(
      (entry) => entry.method === "PUT" && entry.path === "settings/draft",
    ),
  ).toBe(true);

  await page.reload();
  await expect(page.getByText("Paso 4 de 7")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Revisa lo que sabe" }),
  ).toBeVisible();

  await nav.getByRole("button", { name: /Tu negocio/ }).click();
  await expect(page.getByText("Paso 1 de 7")).toBeVisible();
  await expect(page.getByLabel("Nombre del negocio")).toHaveValue(
    "Casa Guardada",
  );
});

test("home banner shows onboarding progress and links to next step", async ({
  page,
}) => {
  const state = seededState();
  await mockApi(page, state);
  await page.goto("/");

  await expect(page.getByText("Puesta en marcha · 6/7 pasos")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Continuar puesta en marcha" }),
  ).toHaveAttribute("href", "/onboarding?step=6");
});

test("dirty wizard asks to save draft before leaving via focused shell link", async ({
  page,
}) => {
  const state = newTenantState();
  await mockApi(page, state);
  await page.goto("/onboarding?step=1");

  await page.getByLabel("Nombre del negocio").fill("Casa Sin Guardar");
  await page.getByRole("link", { name: "Volver a Inicio" }).click();
  const dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar borrador y salir" }).click();
  await expect.poll(() =>
    state.requests.some((entry) => entry.path === "settings/draft"),
  ).toBe(true);
  await expect(page).toHaveURL(`${BASE_URL}/`);
  await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
});

test("review step derives saved-incomplete, ready-not-connected and live states from real data", async ({
  page,
}) => {
  const freshState = newTenantState();
  await mockApi(page, freshState);
  await page.goto("/onboarding?step=7");

  await expect(
    page.getByText("Aún no has guardado tu progreso."),
  ).toBeVisible();
  await expect(page.getByText("Guardamos tu progreso.")).toHaveCount(0);
  await expect(page.getByText("Tu asistente está activo.")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Publicar configuración" }),
  ).toBeDisabled();

  await page.unroute("**/api/backend/**");
  const readyState = seededState();
  readyState.health = INACTIVE_HEALTH;
  await mockApi(page, readyState);
  await page.goto("/onboarding?step=7");

  await expect(page.getByText("Tu configuración está lista.")).toBeVisible();
  await expect(page.getByText("Tu asistente está activo.")).toHaveCount(0);
  await expect(
    page.getByText("El canal de WhatsApp está inactivo."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Conectar WhatsApp/ }),
  ).toHaveCount(0);

  readyState.health = ACTIVE_HEALTH;
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "WhatsApp conectado y activo." }),
  ).toBeVisible();
  await expect(page.getByText("Tu asistente está activo.")).toBeVisible();
  await expect(page.getByText("Tu configuración está lista.")).toHaveCount(0);
});

test("handoff selection prepares prerequisites and blocks publish without webhook", async ({
  page,
}) => {
  const state = newTenantState();
  await mockApi(page, state);
  await page.goto("/onboarding?step=5");

  await page.getByLabel("Activar traspaso a una persona").check();
  await expect(page.getByLabel("Ofrecer traspaso a una persona")).toBeChecked();
  await expect(
    page.getByText(
      "Para publicar con el traspaso activo, configura la URL del webhook en Configuración.",
    ),
  ).toBeVisible();
  await selectRadixOption(page, "Si no sabe responder", "Rechazo cortés");
  await selectRadixOption(page, "Si no sabe responder", "Pasar a una persona");
  await expect(page.getByLabel("Activar traspaso a una persona")).toBeChecked();

  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.getByText("Paso 6 de 7")).toBeVisible();
  await page.goto("/onboarding?step=7");
  const publish = page.getByRole("button", { name: "Publicar configuración" });
  await expect(publish).toBeDisabled();
  const warning = page
    .getByRole("alert")
    .filter({ hasText: "Para publicar con el traspaso activo" });
  await expect(warning).toBeVisible();
  await expect(
    warning.getByRole("link", { name: "Ir a Configuración" }),
  ).toHaveAttribute("href", "/settings#integraciones");
});

test("publish 422 errors are shown on the publish step", async ({ page }) => {
  const state = seededState();
  state.settings.draft = fullConfig("Casa Borrador");
  state.settings.draftVersion = 2;
  state.publishValidation = [
    { path: "business.name", message: "Publish rule violated" },
  ];
  await mockApi(page, state);
  await page.goto("/onboarding?step=7");

  await page.getByRole("button", { name: "Publicar configuración" }).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Nombre del negocio: Publish rule violated" }),
  ).toBeVisible();
});

test("unsupported onboarding sections are visibly disabled without fake controls", async ({
  page,
}) => {
  const state = seededState();
  await mockApi(page, state);

  await page.goto("/onboarding?step=1");
  await expect(page.getByLabel("Tipo de negocio")).toBeVisible();
  await expect(page.getByLabel("Dirección")).toBeVisible();
  await expect(page.getByLabel("Moneda")).toBeVisible();
  await expect(
    page.getByText(
      "La selección de tipo de negocio y paquete estará disponible próximamente.",
    ),
  ).toHaveCount(0);

  await page.goto("/onboarding?step=2");
  await expect(page.getByText("Bloques de servicio")).toBeVisible();
  await expect(page.getByText("Horario", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Política de reservas" }),
  ).toBeVisible();
  await expect(page.getByText("Políticas opcionales", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Cancelaciones")).toBeVisible();
  await expect(page.getByLabel("Mascotas")).toBeVisible();
  await expect(
    page.getByText(
      "Los horarios de servicio, cierres y políticas de reserva estarán disponibles próximamente.",
    ),
  ).toHaveCount(0);

  await page.goto("/onboarding?step=3");
  await expect(page.getByText("Tu catálogo es opcional")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Administrar catálogo" }),
  ).toHaveAttribute("href", "/catalog");
  await expect(page.getByRole("button", { name: /platillo/i })).toHaveCount(0);

  await page.goto("/onboarding?step=4");
  await expect(page.getByText(/pares de preguntas/)).toBeVisible();
  await expect(
    page
      .getByRole("list", { name: "Conocimiento guardado" })
      .getByText("¿A qué hora es el check-in?"),
  ).toBeVisible();

  await page.goto("/onboarding?step=5");
  const lockedRules = page.locator('[data-slot="locked-safety-rules"]');
  await expect(lockedRules).toBeVisible();
  await expect(
    lockedRules.getByText("Reglas de seguridad bloqueadas"),
  ).toBeVisible();
  await expect(
    lockedRules.getByText("Alergias y temas médicos"),
  ).toBeVisible();
  await expect(lockedRules.getByText("Bloqueada").first()).toBeVisible();
  await expect(
    lockedRules.getByRole("link", { name: "Más en Ayuda" }),
  ).toHaveAttribute("href", "/help#assistant-safety");
  await expect(lockedRules).toContainText(
    "No se pueden desactivar en Ajustes, en el JSON avanzado ni en la API",
  );
  await expect(page.getByLabel("URL del webhook de traspaso")).toHaveCount(0);
  await expect(
    page.getByText(
      "Avisarme por WhatsApp cuando haya handoffs o clientes nuevos",
    ),
  ).toHaveCount(0);
  await expect(page.getByLabel("Tono")).toBeVisible();
  await expect(page.getByLabel("Largo máximo de respuesta")).toBeVisible();
  await expect(
    page.getByLabel("Activar traspaso a una persona"),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Los módulos específicos de cada tipo de negocio se activan al elegir su paquete; la disponibilidad en tiempo real aún no está disponible.",
    ),
  ).toBeVisible();

  await page.goto("/onboarding?step=6");
  await expect(
    page.getByText(
      "Los escenarios rápidos de horarios, opciones vegetarianas, solicitudes de reserva y alergias estarán disponibles próximamente.",
    ),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: "Tengo alergia a los cacahuates, ¿qué puedo comer?",
    }),
  ).toBeVisible();
  await expect(page.getByLabel("Pregunta de prueba")).toBeVisible();
});

test("onboarding exposes pack-driven business type options and descriptions", async ({
  page,
}) => {
  const state = seededState();
  await mockApi(page, state);
  await page.goto("/onboarding?step=1");

  const vertical = page.getByLabel("Tipo de negocio");
  await expect(vertical).toHaveText("Otro negocio");
  await vertical.click();
  await expect(page.getByRole("option")).toHaveText([
    "Otro negocio",
    "Restaurante",
    "Renta vacacional",
    "Tours",
    "Agencia",
  ]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("option")).toHaveCount(0);
  await selectRadixOption(page, "Tipo de negocio", "Renta vacacional");
  await expect(
    page.getByText(
      "Responde preguntas sobre propiedades y toma solicitudes de estancia.",
    ),
  ).toBeVisible();
  await selectRadixOption(page, "Tipo de negocio", "Tours");
  await expect(
    page.getByText("Responde preguntas sobre tours y toma solicitudes de reserva."),
  ).toBeVisible();
  await selectRadixOption(page, "Tipo de negocio", "Agencia");
  await expect(
    page.getByText(
      "Responde preguntas sobre tus servicios y captura solicitudes de proyectos.",
    ),
  ).toBeVisible();
  await expect(page.getByText(/Vocabulario del paquete: Prospectos · Servicios/)).toBeVisible();
});
