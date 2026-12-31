import { expect, test, type Page } from "@playwright/test";
import { selectRadixOption } from "./select-helpers";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-23T12:00:00.000Z";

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

const SETTINGS = {
  published: {
    schemaVersion: 1,
    business: { name: "Casa Prueba" } as { name: string; verticalId?: string },
    assistant: { enabled: true, autoReplyEnabled: true },
    modules: { leadCapture: true, humanHandoff: false, vacationRental: true },
  },
  publishedVersion: 1,
  draft: null as Record<string, unknown> | null,
  draftVersion: null as number | null,
};

function previewResponse(overrides: Record<string, unknown> = {}) {
  return {
    wouldReply: true,
    skipReason: null,
    tier: 1,
    reply: "Respuesta de prueba",
    language: "es",
    intent: "faq_question",
    answerType: "knowledge",
    explicitEscalation: false,
    isLead: false,
    lead: null,
    missingFields: [],
    needsHuman: false,
    handoffReason: null,
    safetyRule: null,
    wouldHandoff: false,
    usedKnowledgeIds: [],
    sources: [],
    context: {
      configSource: "published",
      configVersion: 1,
      knowledgePublished: 1,
      knowledgeDraft: 0,
    },
    ...overrides,
  };
}

interface PreviewMockState {
  responses: Array<{ status: number; body: unknown; delayMs?: number }>;
  requests: Array<{
    text: string;
    history: Array<{ role: string; content: string }>;
  }>;
  settings: typeof SETTINGS;
  lastDraftPut?: unknown;
}

function initialState(): PreviewMockState {
  return {
    responses: [],
    requests: [],
    settings: {
      published: structuredClone(SETTINGS.published),
      publishedVersion: 1,
      draft: null,
      draftVersion: null,
    },
  };
}

async function mockApi(page: Page, state: PreviewMockState): Promise<void> {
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
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          openConversations: 0,
          automatedConversations: 0,
          activeHandoffs: 0,
          newLeads: 0,
          failedMessages: 0,
          lastEventAt: null,
        }),
      });
      return;
    }
    if (path === "knowledge" && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [] }),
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
    if (path === "assistant/preview" && method === "POST") {
      const body = request.postDataJSON() as {
        text: string;
        history: Array<{ role: string; content: string }>;
      };
      state.requests.push({ text: body.text, history: body.history ?? [] });
      const next = state.responses.shift();
      if (next?.delayMs) {
        await new Promise((resolve) => setTimeout(resolve, next.delayMs));
      }
      await route.fulfill({
        status: next?.status ?? 200,
        contentType: "application/json",
        body: JSON.stringify(next?.body ?? previewResponse()),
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

async function openPreviewRoute(page: Page) {
  await page.goto("/assistant?preview=1");
  await expect(page.getByRole("dialog")).toBeVisible();
}

test("preview tab sends questions with history, shows metadata and resets", async ({ page }) => {
  const state = initialState();
  const firstReply = "¡Hola! Soy el asistente de Casa Prueba. ¿En qué puedo ayudarte?";
  state.responses = [
    {
      status: 200,
      body: previewResponse({
        tier: 0,
        reply: firstReply,
        intent: "greeting",
        answerType: "chitchat",
        sources: [],
        context: {
          configSource: "draft",
          configVersion: 4,
          knowledgePublished: 2,
          knowledgeDraft: 1,
        },
      }),
    },
    {
      status: 200,
      body: previewResponse({
        reply: "El check-in es a las 15:00.",
        isLead: true,
        lead: { name: "Ana", service: null, date: null, partySize: 2 },
        missingFields: ["service"],
        usedKnowledgeIds: ["k-pub", "k-draft"],
        sources: [
          {
            id: "k-pub",
            question: "¿A qué hora es el check-in?",
            locale: "es",
            status: "published",
          },
          {
            id: "k-draft",
            question: "¿Incluye desayuno?",
            locale: "es",
            status: "draft",
          },
        ],
        context: {
          configSource: "draft",
          configVersion: 4,
          knowledgePublished: 2,
          knowledgeDraft: 1,
        },
      }),
    },
  ];
  await mockApi(page, state);
  await page.goto("/assistant");
  await page.getByRole("button", { name: "Probar asistente" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await expect(dialog.getByRole("heading", { name: "Probar asistente" })).toBeVisible();
  await expect(
    dialog.getByText("Simulación local: no se envía por WhatsApp ni se guarda la conversación."),
  ).toBeVisible();
  await expect(
    dialog.getByText(
      "La prueba usa solo la configuración guardada (borrador guardado o publicada). Los cambios sin guardar no se incluyen; para probarlos, guarda primero un borrador en Asistente.",
    ),
  ).toBeVisible();

  await page.getByRole("button", { name: "Hola", exact: true }).click();
  await expect(page.getByLabel("Pregunta de prueba")).toHaveValue("Hola");
  await page.getByRole("button", { name: "Enviar" }).click();

  await expect(page.locator('[data-preview-role="user"]')).toContainText("Hola");
  const assistantMessage = page.locator('[data-preview-role="assistant"]');
  await expect(assistantMessage).toContainText(firstReply);
  await expect(assistantMessage.getByText("Español")).toBeVisible();
  await expect(assistantMessage.getByText("Saludo")).toBeVisible();
  await expect(assistantMessage.getByText("Charla")).toBeVisible();
  await expect(assistantMessage.getByText("Pasaría a persona: No")).toBeVisible();
  await expect(
    page.getByText("Probando borrador guardado v4 (no publicado)"),
  ).toBeVisible();
  await expect(
    page.getByText(/La prueba incluye borradores de conocimiento/),
  ).toBeVisible();
  expect(state.requests[0]).toEqual({ text: "Hola", history: [] });

  await page.getByLabel("Pregunta de prueba").fill("¿A qué hora es el check-in?");
  await page.getByLabel("Pregunta de prueba").press("Enter");
  await expect.poll(() => state.requests.length).toBe(2);
  expect(state.requests[1]).toEqual({
    text: "¿A qué hora es el check-in?",
    history: [
      { role: "user", content: "Hola" },
      { role: "assistant", content: firstReply },
    ],
  });

  await expect(page.locator('[data-preview-role="assistant"]')).toHaveCount(2);
  const second = page.locator('[data-preview-role="assistant"]').nth(1);
  await expect(second).toContainText("El check-in es a las 15:00.");
  await expect(second).toContainText("¿A qué hora es el check-in?");
  await expect(second).toContainText("Publicada");
  await expect(second).toContainText("¿Incluye desayuno?");
  await expect(second).toContainText("Borrador");
  await expect(second).toContainText("Nombre: Ana");
  await expect(second).toContainText("Faltarían: Servicio");

  await page.getByRole("button", { name: "Nueva conversación" }).click();
  await expect(page.locator('[data-preview-role="user"]')).toHaveCount(0);
  await expect(page.locator('[data-preview-role="assistant"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Hola", exact: true })).toBeVisible();
  await expect(page.getByLabel("Pregunta de prueba")).toHaveValue("");
});

test("preview shows a clear notice instead of a fake reply when assistant is disabled", async ({
  page,
}) => {
  const state = initialState();
  state.responses = [
    {
      status: 200,
      body: previewResponse({
        wouldReply: false,
        skipReason: "assistant_disabled",
        tier: null,
        reply: null,
        language: null,
        intent: null,
        answerType: null,
        sources: [],
        context: {
          configSource: "published",
          configVersion: 1,
          knowledgePublished: 0,
          knowledgeDraft: 0,
        },
      }),
    },
  ];
  await mockApi(page, state);
  await openPreviewRoute(page);

  await page.getByLabel("Pregunta de prueba").fill("Hola");
  await page.getByRole("button", { name: "Enviar" }).click();

  const notice = page.locator('[data-preview-role="notice"]');
  await expect(notice).toContainText("El asistente está desactivado en la configuración.");
  const settingsLink = notice.getByRole("link", { name: "Ir a Asistente" });
  await expect(settingsLink).toHaveAttribute("href", "/assistant?tab=personalidad");
  await expect(page.locator('[data-preview-role="assistant"]')).toHaveCount(0);
  await expect(page.getByText("Usando configuración publicada")).toBeVisible();
  await settingsLink.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=personalidad`);
});

test("preview maps 500/429/409 errors and retries the last attempt", async ({ page }) => {
  const state = initialState();
  state.responses = [
    { status: 500, body: { error: "preview_failed" } },
    { status: 200, body: previewResponse({ reply: "Respuesta tras reintento" }) },
    { status: 429, body: { error: "too_many_requests" } },
    { status: 409, body: { error: "config_unavailable" } },
  ];
  await mockApi(page, state);
  await openPreviewRoute(page);

  await page.getByLabel("Pregunta de prueba").fill("¿Hay kayaks?");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "No se pudo generar la respuesta" }),
  ).toBeVisible();
  await expect(page.locator('[data-preview-role="user"]')).toHaveCount(1);

  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.locator('[data-preview-role="assistant"]')).toContainText(
    "Respuesta tras reintento",
  );
  await expect(page.locator('[data-preview-role="user"]')).toHaveCount(1);
  expect(state.requests[1]).toEqual({
    text: "¿Hay kayaks?",
    history: [],
  });

  await page.getByLabel("Pregunta de prueba").fill("Otra pregunta");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Demasiadas pruebas seguidas" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Guarda o publica una configuración para probar." }),
  ).toBeVisible();
});

test("preview disables sending while pending", async ({ page }) => {
  const state = initialState();
  state.responses = [
    {
      status: 200,
      delayMs: 200,
      body: previewResponse({ reply: "Respuesta lenta" }),
    },
  ];
  await mockApi(page, state);
  await openPreviewRoute(page);

  await page.getByLabel("Pregunta de prueba").fill("Hola");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Probando respuesta…" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Enviando…" })).toBeDisabled();
  await expect(page.getByLabel("Pregunta de prueba")).toBeDisabled();
  await expect(page.locator('[data-preview-role="assistant"]')).toContainText(
    "Respuesta lenta",
  );
});

test("preview is usable on mobile without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const state = initialState();
  state.responses = [
    {
      status: 200,
      body: previewResponse({
        reply: "Respuesta móvil con un texto suficientemente largo para probar el ajuste.",
        sources: [
          {
            id: "k-pub",
            question: "¿A qué hora es el check-in?",
            locale: "es",
            status: "published",
          },
        ],
      }),
    },
  ];
  await mockApi(page, state);
  await openPreviewRoute(page);

  await page.getByLabel("Pregunta de prueba").fill("¿A qué hora es el check-in?");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.locator('[data-preview-role="assistant"]')).toBeVisible();
  await expect(page.getByLabel("Pregunta de prueba")).toBeVisible();
  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});

test("preview overlay opens from home and assistant and closes with Escape or close button", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/");

  const homeTrigger = page.getByRole("button", { name: "Probar asistente" });
  await expect(homeTrigger).toBeVisible();
  await homeTrigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Probar asistente" })).toBeVisible();
  await expect(dialog.getByLabel("Pregunta de prueba")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(homeTrigger).toBeFocused();

  await page.goto("/assistant");
  const assistantTrigger = page.getByRole("button", { name: "Probar asistente" });
  await assistantTrigger.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Cerrar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(assistantTrigger).toBeFocused();
});

test("assistant preview overlay asks to save draft before testing dirty edits", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/assistant?tab=personalidad");

  await expect(page.getByLabel("Tono")).toBeVisible();
  await selectRadixOption(page, "Tono", "Formal");
  await page.getByRole("button", { name: "Probar asistente" }).click();
  const discardDialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(discardDialog).toBeVisible();
  await expect(
    discardDialog.getByRole("button", { name: "Guardar borrador y probar" }),
  ).toBeVisible();
  await expect(
    discardDialog.getByRole("button", { name: "Descartar y probar" }),
  ).toBeVisible();

  await discardDialog.getByRole("button", { name: "Seguir editando" }).click();
  await expect(discardDialog).toHaveCount(0);
  await expect(page.getByLabel("Pregunta de prueba")).toHaveCount(0);
  await expect(page.getByLabel("Tono")).toHaveText("Formal");
  expect(state.lastDraftPut).toBeUndefined();

  await page.getByRole("button", { name: "Probar asistente" }).click();
  await discardDialog.getByRole("button", { name: "Guardar borrador y probar" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draftBody = state.lastDraftPut as { config: Record<string, unknown> };
  expect(draftBody.config.assistant).toMatchObject({ tone: "formal" });

  const sheet = page.getByRole("dialog", { name: "Probar asistente" });
  await expect(sheet).toBeVisible();
  await sheet.getByLabel("Pregunta de prueba").fill("Hola");
  await sheet.getByRole("button", { name: "Enviar" }).click();
  await expect(sheet.locator('[data-preview-role="assistant"]')).toContainText(
    "Respuesta de prueba",
  );
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(page.getByLabel("Tono")).toHaveText("Formal");
});

test("preview offers restaurant scenarios and shows locked safety metadata and capture fields", async ({
  page,
}) => {
  const state = initialState();
  state.responses = [
    {
      status: 200,
      body: previewResponse({
        reply: "Por seguridad, paso tu consulta a una persona.",
        intent: "escalation_request",
        answerType: "decline",
        explicitEscalation: true,
        needsHuman: true,
        handoffReason: "safety_allergies",
        safetyRule: "allergies",
        wouldHandoff: true,
        isLead: true,
        lead: {
          name: "Ana",
          service: "Cena",
          date: "2026-12-30",
          time: "20:00",
          partySize: 4,
          area: "Terraza",
          notes: "Cumpleaños",
        },
        missingFields: [],
      }),
    },
  ];
  await mockApi(page, state);
  await openPreviewRoute(page);

  const scenario = "Tengo alergia a los cacahuates, ¿qué puedo comer?";
  await page.getByRole("button", { name: scenario }).click();
  await expect(page.getByLabel("Pregunta de prueba")).toHaveValue(scenario);
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect.poll(() => state.requests.length).toBe(1);
  expect(state.requests[0]).toEqual({ text: scenario, history: [] });

  const assistantMessage = page.locator('[data-preview-role="assistant"]');
  await expect(assistantMessage).toContainText(
    "Regla de seguridad: Alergias y temas médicos",
  );
  await expect(assistantMessage).toContainText(
    "Motivo de traspaso: Alergias y temas médicos",
  );
  await expect(assistantMessage).toContainText("Pasaría a persona: Sí");
  await expect(assistantMessage).toContainText("Hora: 20:00");
  await expect(assistantMessage).toContainText("Área: Terraza");
  await expect(assistantMessage).toContainText("Notas: Cumpleaños");
});

test("preview shows pack-aware quick scenarios and locked safety examples", async ({
  page,
}) => {
  const state = initialState();
  state.settings.published = {
    ...state.settings.published,
    business: { name: "Casa Prueba", verticalId: "restaurant" },
  };
  await mockApi(page, state);
  await openPreviewRoute(page);

  await expect(
    page.getByRole("button", { name: "¿Tienen menú?" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Quiero reservar para 10 personas mañana a las 8" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Quiero presentar una queja por un cargo incorrecto." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Quiero cambiar mi reserva para otro día." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "¿Ofrecen transporte al aeropuerto?" }),
  ).toBeVisible();

  const largeGroup = "Quiero reservar para 10 personas mañana a las 8";
  await page.getByRole("button", { name: largeGroup }).click();
  await expect(page.getByLabel("Pregunta de prueba")).toHaveValue(largeGroup);
});


test("preview states saved config source before first message and links to Assistant editor", async ({
  page,
}) => {
  const state = initialState();
  state.settings.published = {
    ...state.settings.published,
    business: { name: "Casa Prueba", verticalId: "restaurant" },
  };
  await mockApi(page, state);
  await openPreviewRoute(page);

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Usando configuración publicada")).toBeVisible();
  await expect(
    dialog.getByText("El detalle de conocimiento se mostrará después de la primera prueba."),
  ).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "Ir a Asistente para editar o guardar un borrador" }),
  ).toHaveAttribute("href", "/assistant?tab=personalidad");

  state.settings.draft = { business: { name: "Casa Prueba" } };
  state.settings.draftVersion = 3;
  await page.reload();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("dialog").getByText("Probando borrador guardado v3 (no publicado)"),
  ).toBeVisible();
});
