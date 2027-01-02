import { expect, test, type Page } from "@playwright/test";
import { selectRadixOption } from "./select-helpers";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-27T12:00:00.000Z";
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
const INACTIVE_WHATSAPP_HEALTH = {
  ...OPERATIONAL_HEALTH,
  status: "attention",
  reasons: ["channel_inactive"],
  whatsapp: { configured: true, active: false },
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

interface SettingsMockState {
  platformRole: "admin" | "legal" | null;
  health: typeof OPERATIONAL_HEALTH | typeof INACTIVE_WHATSAPP_HEALTH;
  settings: {
    published: Record<string, unknown> | null;
    publishedVersion: number | null;
    draft: Record<string, unknown> | null;
    draftVersion: number | null;
  };
  publishValidation?: Array<{ path: string; message: string }>;
  lastDraftPut?: unknown;
  lastPublishPost?: unknown;
  settingsFailRemaining?: number;
  meFailRemaining?: number;
  healthFailRemaining?: number;
}

function initialState(): SettingsMockState {
  return {
    platformRole: "admin",
    health: OPERATIONAL_HEALTH,
    settings: {
      published: fullConfig(),
      publishedVersion: 1,
      draft: null,
      draftVersion: null,
    },
  };
}

async function mockApi(page: Page, state: SettingsMockState): Promise<void> {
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
      if ((state.meFailRemaining ?? 0) > 0) {
        state.meFailRemaining = (state.meFailRemaining ?? 0) - 1;
        return json(503, { error: "unavailable" });
      }
      return json(200, {
        user: {
          id: "user-1",
          email: "owner@demo.local",
          fullName: "Dueño Demo",
          role: "owner",
          platformRole: state.platformRole,
          tenantId: "tenant-1",
          tenantName: "Casa Prueba",
          tenantTimezone: "America/Hermosillo",
        },
      });
    }
    if (path === "dashboard/health") {
      if ((state.healthFailRemaining ?? 0) > 0) {
        state.healthFailRemaining = (state.healthFailRemaining ?? 0) - 1;
        return json(503, {});
      }
      return json(200, state.health);
    }
    if (path === "dashboard/summary") {
      return json(200, {
        openConversations: 0,
        automatedConversations: 0,
        activeHandoffs: 0,
        newLeads: 0,
        failedMessages: 0,
        lastEventAt: null,
      });
    }
    if (path === "conversations" && method === "GET") {
      return json(200, { conversations: [] });
    }
    if (path === "leads" && method === "GET") return json(200, { leads: [] });
    if (path === "settings" && method === "GET") {
      if ((state.settingsFailRemaining ?? 0) > 0) {
        state.settingsFailRemaining = (state.settingsFailRemaining ?? 0) - 1;
        return json(503, { error: "unavailable" });
      }
      return json(200, state.settings);
    }
    if (path === "settings/draft" && method === "PUT") {
      const body = request.postDataJSON() as { config: Record<string, unknown> };
      state.lastDraftPut = body;
      state.settings.draft = body.config;
      state.settings.draftVersion = 2;
      return json(200, { ok: true, version: 2 });
    }
    if (path === "settings/publish" && method === "POST") {
      const body = request.postDataJSON() as { config: Record<string, unknown> };
      state.lastPublishPost = body;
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
    if (path === "platform/legal" && method === "GET") {
      return json(200, {
        platformRole: state.platformRole ?? "admin",
        content: null,
        status: "draft",
        approvalMode: null,
        approvedAt: null,
        analysis: { unknown: [], unresolved: [], missingDocuments: [] },
      });
    }
    return json(404, { error: "not_mocked", path });
  });
}

async function applyPackChange(page: Page): Promise<void> {
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Aplicar cambio" }).click();
  await expect(dialog).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
});

test("settings route renders all target sections with supported fields", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");

  await expect(page.getByRole("heading", { name: "Sistema" })).toBeVisible();
  const sectionNav = page.getByRole("navigation", { name: "Secciones de ajustes" });
  await expect(sectionNav.getByRole("link")).toHaveCount(7);
  for (const [label, href] of [
    ["Negocio", "#negocio"],
    ["WhatsApp", "#whatsapp"],
    ["Avisos", "#avisos"],
    ["Integraciones", "#integraciones"],
    ["Estado del servicio", "#estado"],
    ["Cuenta", "#cuenta"],
    ["Avanzado", "#avanzado"],
  ] as const) {
    const link = sectionNav.getByRole("link", { name: label });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", href);
  }

  const business = page.locator("#negocio");
  await expect(business.getByLabel("Nombre del negocio")).toHaveValue("Casa Prueba");
  await expect(business.getByLabel("Tipo de negocio")).toHaveText("Otro negocio");
  await expect(business.getByLabel("Dirección")).toBeVisible();
  await expect(business.getByLabel("Enlace del mapa")).toBeVisible();
  await expect(business.getByLabel("Moneda")).toBeVisible();
  await expect(business.getByLabel("Zona horaria")).toHaveValue("America/Hermosillo");
  await expect(business.getByLabel("Español")).toBeChecked();
  await expect(business.getByLabel("Inglés")).toBeChecked();
  await expect(business.getByLabel("Idioma por defecto")).toHaveText("Español");
  await expect(business.getByLabel("Días de retención")).toHaveValue("90");

  const whatsapp = page.locator("#whatsapp");
  await expect(whatsapp.getByText("Estado del canal de WhatsApp")).toBeVisible();
  await expect(whatsapp.getByText("Configurado y activo")).toBeVisible();
  await expect(whatsapp.getByText(/no se simula ni se configura/)).toBeVisible();
  await expect(whatsapp.getByRole("button", { name: /conectar/i })).toHaveCount(0);

  const notifications = page.locator("#avisos");
  await expect(
    notifications.getByLabel(/Avisarme por WhatsApp cuando haya handoffs o clientes nuevos/),
  ).not.toBeChecked();
  await expect(notifications.getByLabel("Teléfono del dueño")).toBeVisible();
  await expect(notifications.getByLabel("Nombre de la plantilla de WhatsApp")).toBeVisible();
  await expect(notifications.getByLabel("Idioma de la plantilla")).toBeVisible();

  const integrations = page.locator("#integraciones");
  await expect(integrations.getByLabel("URL del webhook de traspaso")).toBeVisible();
  await expect(
    integrations.getByLabel("URL de webhook para nuevos clientes (opcional)"),
  ).toBeVisible();
  await expect(
    integrations.getByLabel("URL de webhook para alertas (opcional)"),
  ).toBeVisible();
  const capabilities = integrations.locator('[data-slot="integration-capabilities"]');
  await expect(
    capabilities.getByRole("heading", { name: "Capacidades de integración" }),
  ).toBeVisible();
  const whatsappCapability = capabilities.locator('[data-slot="capability-whatsapp"]');
  await expect(whatsappCapability.getByText("Configurado y activo")).toBeVisible();
  const webhookCapabilities = capabilities.locator('[data-slot="capability-webhooks"]');
  await expect(webhookCapabilities.getByText("Sin configurar")).toHaveCount(3);
  const futureCapabilities = capabilities.locator('[data-slot="capability-future"]');
  await expect(futureCapabilities.getByText("Calendario y reservas en línea")).toBeVisible();
  await expect(futureCapabilities.getByText("Pagos en línea")).toBeVisible();
  await expect(
    futureCapabilities
      .locator('[data-slot^="capability-future-"]').getByText("Próximamente")
  ).toHaveCount(2);
  await expect(capabilities.getByRole("button")).toHaveCount(0);
  await expect(capabilities.getByRole("link")).toHaveCount(0);

  const status = page.locator("#estado");
  await expect(status.getByRole("heading", { name: "Salud de conexión" })).toBeVisible();
  await expect(status.getByText("Operativo")).toBeVisible();
  await expect(status.getByRole("button", { name: "Actualizar" })).toBeVisible();

  const account = page.locator("#cuenta");
  await expect(account.getByText("Dueño Demo")).toBeVisible();
  await expect(account.getByText("owner@demo.local")).toBeVisible();
  await expect(account.getByRole("group", { name: "Idioma", exact: true })).toBeVisible();
  await expect(account.getByRole("link", { name: "Cambiar contraseña" })).toHaveAttribute(
    "href",
    `/cambiar-password?email=${encodeURIComponent("owner@demo.local")}`,
  );
  await expect(account.getByRole("link", { name: "Privacidad" })).toHaveAttribute(
    "href",
    "/privacy-policy",
  );
  await expect(account.getByRole("link", { name: "Términos" })).toHaveAttribute(
    "href",
    "/terms",
  );
  await expect(account.getByRole("link", { name: "Tus derechos" })).toHaveAttribute(
    "href",
    "/data-rights",
  );
  await expect(account.getByRole("link", { name: "Contenido legal" })).toHaveAttribute(
    "href",
    "/settings/legal",
  );
  await expect(account.getByRole("button", { name: "Salir" })).toBeVisible();

  const advanced = page.locator("#avanzado");
  await expect(advanced.getByLabel("Configuración avanzada (JSON)")).toBeVisible();

  // Unsupported/planned fields stay omitted; no fake connect controls.
  await expect(page.getByRole("button", { name: /conectar whatsapp/i })).toHaveCount(0);
  await expect(page.getByLabel("Tono")).toHaveCount(0);
});

test("whatsapp section reports inactive real channel health without a connect control", async ({
  page,
}) => {
  const state = initialState();
  state.health = INACTIVE_WHATSAPP_HEALTH;
  await mockApi(page, state);
  await page.goto("/settings");

  const whatsapp = page.locator("#whatsapp");
  await expect(whatsapp.getByText("Inactivo", { exact: true })).toBeVisible();
  await expect(whatsapp.getByRole("button", { name: /conectar/i })).toHaveCount(0);
  const capabilityWhatsapp = page.locator(
    '#integraciones [data-slot="capability-whatsapp"]',
  );
  await expect(capabilityWhatsapp.getByText("Inactivo", { exact: true })).toBeVisible();
  await expect(capabilityWhatsapp.getByRole("button")).toHaveCount(0);
  await expect(page.locator("#estado").getByText(/canal está inactivo/)).toBeVisible();
});

test("whatsapp section shows real guidance, status details and help links", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");

  const whatsapp = page.locator("#whatsapp");
  await expect(whatsapp.getByText(/El canal está activo/)).toBeVisible();
  await expect(whatsapp.getByText(/Estado general: Operativo/)).toBeVisible();
  await expect(whatsapp.getByText(/Último envío exitoso/)).toBeVisible();
  await expect(whatsapp.getByRole("link", { name: "Ver detalle en Estado del servicio" })).toHaveAttribute(
    "href",
    "#estado",
  );
  await expect(whatsapp.getByRole("link", { name: "Más en Ayuda" })).toHaveAttribute(
    "href",
    "/help#settings-integrations",
  );
  await expect(whatsapp.getByRole("button", { name: /conectar/i })).toHaveCount(0);
  const integrations = page.locator("#integraciones");
  await expect(
    integrations.getByRole("link", { name: "Ver guía de integraciones en Ayuda" }),
  ).toHaveAttribute("href", "/help#settings-integrations");
  await expect(
    integrations.getByText("Obligatorio al publicar si el traspaso a una persona está activo."),
  ).toBeVisible();
});

test("whatsapp section reports inactive guidance without a connect action", async ({ page }) => {
  const state = initialState();
  state.health = INACTIVE_WHATSAPP_HEALTH;
  await mockApi(page, state);
  await page.goto("/settings");

  const whatsapp = page.locator("#whatsapp");
  await expect(whatsapp.getByText(/configurado pero inactivo/)).toBeVisible();
  await expect(whatsapp.getByText(/WhatsApp no está conectado; el canal está inactivo/)).toBeVisible();
  await expect(whatsapp.getByText(/Estado general: Requiere atención/)).toBeVisible();
  const capabilityWhatsapp = page.locator(
    '#integraciones [data-slot="capability-whatsapp"]',
  );
  await expect(capabilityWhatsapp.getByText(/Siguiente paso: revisa Estado del servicio/)).toBeVisible();
});

test("settings saves draft, publishes and validates owner alerts and webhooks", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");

  await page.getByLabel("Nombre del negocio").fill("  Casa Actualizada  ");
  await page
    .getByLabel(/Avisarme por WhatsApp cuando haya handoffs o clientes nuevos/)
    .check();
  await expect(
    page.getByRole("button", { name: "Guardar borrador" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Teléfono del dueño" }),
  ).toBeVisible();
  expect(state.lastPublishPost).toBeUndefined();

  await page.getByLabel("Teléfono del dueño").fill("+5215550000001");
  await page.getByLabel("Nombre de la plantilla de WhatsApp").fill("owner_alert");
  await page.getByLabel("Idioma de la plantilla").fill("es_MX");
  await page
    .getByLabel("URL del webhook de traspaso")
    .fill("https://hooks.example.test/handoff");
  await page
    .getByLabel("URL de webhook para nuevos clientes (opcional)")
    .fill("https://hooks.example.test/leads");
  await page
    .getByLabel("URL de webhook para alertas (opcional)")
    .fill("https://hooks.example.test/alerts");
  const configuredWebhooks = page.locator(
    '#integraciones [data-slot="capability-webhooks"]',
  );
  await expect(configuredWebhooks.getByText("Configurado", { exact: true })).toHaveCount(3);

  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draftBody = state.lastDraftPut as { config: Record<string, unknown> };
  expect(draftBody.config.schemaVersion).toBe(1);
  expect(draftBody.config.business).toMatchObject({ name: "Casa Actualizada" });
  expect(draftBody.config.retentionDays).toBe(90);
  expect(draftBody.config.handoff).toMatchObject({
    notifyWebhookUrl: "https://hooks.example.test/handoff",
  });
  expect(draftBody.config.notifications).toMatchObject({
    leadWebhookUrl: "https://hooks.example.test/leads",
    alertWebhookUrl: "https://hooks.example.test/alerts",
    ownerAlerts: {
      enabled: true,
      phone: "+5215550000001",
      templateName: "owner_alert",
      templateLanguage: "es_MX",
    },
  });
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
  await expect(page.getByText("Publicada v2")).toBeVisible();
  await expect(page.getByText(/Borrador v\d+ sin publicar/)).toHaveCount(0);
});

test("settings validation summary jumps to local fields and off-page destinations", async ({
  page,
}) => {
  const state = initialState();
  state.settings.published = {
    ...fullConfig(),
    business: { ...fullConfig().business, verticalId: "restaurant" },
  };
  await mockApi(page, state);
  await page.goto("/settings");

  const business = page.locator("#negocio");
  await business.getByLabel("Enlace del mapa").fill("not-a-url");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  const localIssue = page
    .getByRole("alert")
    .filter({ hasText: "Enlace del mapa" })
    .getByRole("button", { name: /Enlace del mapa/ });
  await expect(localIssue).toBeVisible();
  await localIssue.click();
  await expect(business.getByLabel("Enlace del mapa")).toBeFocused();

  await business.getByLabel("Enlace del mapa").fill("https://maps.example.com/casa");
  await page.getByRole("button", { name: "Publicar" }).click();
  const publishAlert = page.getByRole("alert").filter({ hasText: "Política de reservas" });
  await expect(publishAlert).toBeVisible();
  const offPageLink = publishAlert.getByRole("link", { name: /Política de reservas/ });
  await expect(offPageLink).toHaveAttribute("href", "/knowledge?view=information");
  await offPageLink.click();
  const guard = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(guard).toBeVisible();
  await guard.getByRole("button", { name: "Descartar y salir" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge?view=information`);
});

test("settings shows a read-only draft-vs-published section summary", async ({ page }) => {
  const state = initialState();
  state.settings.published = null;
  state.settings.publishedVersion = null;
  await mockApi(page, state);
  await page.goto("/settings");

  const summary = page.locator('[data-slot="settings-diff-summary"]');
  await expect(summary).toBeVisible();
  await expect(summary).toContainText("Aún no hay configuración publicada.");

  state.settings.published = fullConfig();
  state.settings.publishedVersion = 1;
  await page.goto("/settings");
  await expect(summary).toContainText("Sin cambios respecto a lo publicado.");

  await page.getByLabel("Nombre del negocio").fill("Casa Nueva");
  await expect(summary).toContainText("Negocio");
  await expect(summary).not.toContainText("Casa Nueva");

  await page.getByRole("button", { name: "Descartar", exact: true }).click();
  await expect(summary).toContainText("Sin cambios respecto a lo publicado.");

  await page.getByLabel("Nombre del negocio").fill("Casa Nueva");
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect.poll(() => state.lastPublishPost).toBeTruthy();
  await expect(summary).toContainText("Sin cambios respecto a lo publicado.");
});

test("owner alert requirements are summarized and enforced only on publish", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");

  const notifications = page.locator("#avisos");
  await expect(notifications.getByText(/Guardar un borrador no exige/)).toBeVisible();
  await expect(notifications.getByLabel("Teléfono del dueño")).toHaveAttribute(
    "placeholder",
    "+521555000000",
  );
  await expect(notifications.getByText(/Usa formato internacional con/)).toBeVisible();
  const requirementGroup = notifications.getByRole("group", {
    name: "Requisitos de avisos al dueño",
  });
  await expect(requirementGroup).toHaveCount(0);

  await notifications
    .getByLabel(/Avisarme por WhatsApp cuando haya handoffs o clientes nuevos/)
    .check();
  await expect(requirementGroup).toBeVisible();
  await expect(requirementGroup.getByText("Pendiente")).toHaveCount(3);

  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  await page.getByRole("button", { name: "Publicar" }).click();
  for (const label of [
    "Teléfono del dueño",
    "Nombre de la plantilla de WhatsApp",
    "Idioma de la plantilla",
  ]) {
    await expect(
      page.getByRole("alert").filter({ hasText: label }),
    ).toBeVisible();
  }
  expect(state.lastPublishPost).toBeUndefined();

  await notifications.getByLabel("Teléfono del dueño").fill("+5215550000001");
  await notifications
    .getByLabel("Nombre de la plantilla de WhatsApp")
    .fill("owner_alert");
  await notifications.getByLabel("Idioma de la plantilla").fill("es_MX");
  await expect(requirementGroup.getByText("Listo")).toHaveCount(3);

  await notifications
    .getByLabel(/Avisarme por WhatsApp cuando haya handoffs o clientes nuevos/)
    .uncheck();
  await expect(notifications.getByLabel("Teléfono del dueño")).toHaveValue(
    "+5215550000001",
  );
  await notifications
    .getByLabel(/Avisarme por WhatsApp cuando haya handoffs o clientes nuevos/)
    .check();
  await expect(requirementGroup.getByText("Listo")).toHaveCount(3);

  await page.getByRole("button", { name: "Publicar" }).click();
  await expect.poll(() => state.lastPublishPost).toBeTruthy();
});

test("integrations separate handoff and lead/alert webhooks with clear copy", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");

  const integrations = page.locator("#integraciones");
  await expect(
    integrations.getByRole("heading", { name: "Webhook de traspaso" }),
  ).toBeVisible();
  await expect(
    integrations.getByRole("heading", { name: "Webhooks de clientes y alertas" }),
  ).toBeVisible();
  await expect(
    integrations.getByText("Ambas URLs son opcionales; se usan cuando estén configuradas."),
  ).toBeVisible();
  await expect(
    integrations
      .locator('[data-slot="form-message"]')
      .filter({ hasText: "Opcional; URL para el webhook de clientes nuevos" }),
  ).toBeVisible();
});

test("advanced JSON stays in sync, preserves unknown keys and blocks invalid JSON", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");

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
  expect(draftBody.config.assistant).toMatchObject({ tone: "concise" });
});

test("settings form discards, saves draft and guards unsaved changes on navigation", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");

  await page.getByLabel("Nombre del negocio").fill("Cambio sin guardar");
  const beforeUnloadPrevented = await page.evaluate(() => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(beforeUnloadPrevented).toBe(true);

  await page.getByRole("button", { name: "Descartar", exact: true }).click();
  await expect(page.getByLabel("Nombre del negocio")).toHaveValue("Casa Prueba");

  await page.getByLabel("Nombre del negocio").fill("Cambio sin guardar");
  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Bandeja" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Seguir editando" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(`${BASE_URL}/settings`);
  await expect(page.getByLabel("Nombre del negocio")).toHaveValue("Cambio sin guardar");
  expect(state.lastDraftPut).toBeUndefined();

  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Bandeja" })
    .click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar borrador y salir" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draftBody = state.lastDraftPut as { config: Record<string, unknown> };
  expect(draftBody.config.business).toMatchObject({ name: "Cambio sin guardar" });
  await expect(page).toHaveURL(`${BASE_URL}/inbox`);
  await expect(page.getByRole("heading", { name: "Bandeja" })).toBeVisible();
});

test("account section switches language, opens legal shell and logs out", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings#cuenta");

  await expect(page.getByRole("heading", { name: "Sistema" })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const el = document.getElementById("cuenta");
        return el ? el.getBoundingClientRect().top : 9999;
      }),
    )
    .toBeLessThan(200);
  const account = page.locator("#cuenta");
  await account.getByRole("group", { name: "Idioma", exact: true }).getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "System" })).toBeVisible();
  await expect(
    page.locator("#cuenta").getByRole("link", { name: "Change password" }),
  ).toHaveAttribute(
    "href",
    `/cambiar-password?email=${encodeURIComponent("owner@demo.local")}`,
  );

  const shellNav = page.getByRole("navigation", { name: "Sections", exact: true });
  await expect(shellNav.getByRole("link", { name: "Legal", exact: true })).toHaveAttribute(
    "href",
    "/settings/legal",
  );
  await page
    .locator("#cuenta")
    .getByRole("link", { name: "Legal content" })
    .click();
  await expect(page).toHaveURL(`${BASE_URL}/settings/legal`);
  await expect(page.getByRole("heading", { name: "Legal content" })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Sections", exact: true }),
  ).toBeVisible();

  await page
    .getByRole("navigation", { name: "Sections", exact: true })
    .getByRole("link", { name: "System" })
    .click();
  await expect(page).toHaveURL(`${BASE_URL}/settings`);
  await page.locator("#cuenta").getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/login`);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("account controls remain available when settings and profile fail to load", async ({
  page,
}) => {
  const state = initialState();
  state.settingsFailRemaining = 1;
  state.meFailRemaining = 1;
  await mockApi(page, state);
  await page.goto("/settings");

  await expect(page.getByRole("heading", { name: "Sistema" })).toBeVisible();
  await expect(
    page.getByRole("alert").filter({ hasText: "No se pudo cargar la configuración." }),
  ).toBeVisible();
  const languageGroup = page.getByRole("group", { name: "Idioma", exact: true });
  await expect(languageGroup).toBeVisible();
  await expect(page.getByRole("button", { name: "Salir" })).toBeVisible();
  await languageGroup.getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("settings mobile savebar stays above bottom navigation", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");

  await page.getByLabel("Nombre del negocio").fill("Casa Móvil");
  const savebar = page.locator('[data-slot="settings-layout-savebar"]');
  await expect(savebar).toBeVisible();
  const overlaps = await page.evaluate(() => {
    const save = document
      .querySelector('[data-slot="settings-layout-savebar"]')
      ?.getBoundingClientRect();
    const nav = document
      .querySelector('nav[aria-label="Navegación principal"]')
      ?.getBoundingClientRect();
    if (!save || !nav) return false;
    return save.bottom > nav.top;
  });
  expect(overlaps).toBe(false);
  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});

test("legal content links stay hidden for non-platform roles", async ({ page }) => {
  const state = initialState();
  state.platformRole = null;
  await mockApi(page, state);
  await page.goto("/settings");

  await expect(page.getByRole("heading", { name: "Sistema" })).toBeVisible();
  const shellNav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await expect(shellNav.getByRole("link", { name: "Legal", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Contenido legal" })).toHaveCount(0);
});

test("restaurant pack selection saves unconfirmed defaults and blocks incomplete publish", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");

  await selectRadixOption(page, "Tipo de negocio", "Restaurante");
  await applyPackChange(page);
  await expect(page.getByLabel("Moneda")).toHaveText("MXN");
  await page.getByLabel("Dirección").fill("Av. Principal 100");
  await page
    .getByLabel("Enlace del mapa")
    .fill("https://maps.example.com/casa");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draft = state.lastDraftPut as { config: Record<string, unknown> };
  expect(draft.config.business).toMatchObject({
    verticalId: "restaurant",
    packVersion: "1.0.0",
    address: "Av. Principal 100",
    mapsUrl: "https://maps.example.com/casa",
    currency: "MXN",
  });
  expect(draft.config.hours).toMatchObject({
    blocks: expect.arrayContaining([
      expect.objectContaining({ key: "dinner", enabled: false }),
    ]),
  });
  expect(draft.config.policies).toEqual({});
  await expect(page.getByRole("status")).toContainText("Borrador guardado");

  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Política de reservas" }),
  ).toBeVisible();
  expect(state.lastPublishPost).toBeUndefined();
});

test("business type preview cancel leaves the draft unchanged", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");

  await selectRadixOption(page, "Tipo de negocio", "Restaurante");
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Se actualizará");
  await expect(dialog).toContainText("Tipo de negocio: Otro negocio → Restaurante");
  await expect(dialog).toContainText("Se crearán bloques de horario iniciales");
  await expect(dialog).toContainText("Tus clientes, catálogo, conocimiento y mensajes");
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("Tipo de negocio")).toHaveText("Otro negocio");
  await expect(page.getByLabel("Tipo de negocio")).toBeFocused();
  await expect(page.getByText("Cambios sin guardar")).toHaveCount(0);
  expect(state.lastDraftPut).toBeUndefined();

  await selectRadixOption(page, "Tipo de negocio", "Restaurante");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("Tipo de negocio")).toHaveText("Otro negocio");
  await expect(page.getByLabel("Tipo de negocio")).toBeFocused();
});

test("business type preview preserves customized values and summaries", async ({ page }) => {
  const state = initialState();
  const base = fullConfig();
  state.settings.published = {
    ...base,
    business: { ...base.business, currency: "USD" },
    lead: { requiredFields: ["name", "service"] },
    hours: {
      blocks: [
        { key: "custom", enabled: true, days: ["mon"], open: "09:00", close: "17:00" },
      ],
      lastSeatingMinutesBeforeClose: 0,
      holidayClosures: [],
    },
    policies: { pets: "Sí" },
  };
  await mockApi(page, state);
  await page.goto("/settings");

  await selectRadixOption(page, "Tipo de negocio", "Restaurante");
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Se conservará");
  await expect(dialog).toContainText("Se conserva tu moneda: USD");
  await expect(dialog).toContainText("Tus datos solicitados personalizados: Nombre, Servicio");
  await expect(dialog).toContainText("Se conservarán tus horarios actuales");
  await expect(dialog).toContainText("Se conservarán tus políticas actuales");
  await dialog.getByRole("button", { name: "Aplicar cambio" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("Moneda")).toHaveText("USD");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draft = state.lastDraftPut as { config: Record<string, unknown> };
  expect(draft.config.business).toMatchObject({
    verticalId: "restaurant",
    currency: "USD",
  });
  expect(draft.config.lead).toMatchObject({ requiredFields: ["name", "service"] });
  expect(draft.config.hours).toMatchObject({
    blocks: [expect.objectContaining({ key: "custom" })],
  });
  expect(draft.config.policies).toMatchObject({ pets: "Sí" });
});

test("assistant config no longer duplicates settings-owned fields", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/assistant?tab=personalidad");

  await expect(page.getByLabel("Tono")).toBeVisible();
  await expect(page.getByLabel("Nombre del negocio")).toHaveCount(0);
  await expect(page.getByLabel("Días de retención")).toHaveCount(0);
  await expect(page.getByLabel("Teléfono del dueño")).toHaveCount(0);
  await expect(page.getByLabel("URL del webhook de traspaso")).toHaveCount(0);
  await expect(page.getByLabel("Configuración avanzada (JSON)")).toHaveCount(0);
  const shellNav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await shellNav.getByRole("button", { name: "Ajustes" }).click();
  await expect(shellNav.getByRole("link", { name: "Sistema" })).toHaveAttribute(
    "href",
    "/settings",
  );
});

test("settings warns when active handoff is missing its webhook", async ({ page }) => {
  const state = initialState();
  state.settings.published = {
    ...fullConfig(),
    assistant: {
      ...(fullConfig().assistant as Record<string, unknown>),
      fallback: "human_handoff",
    },
    modules: {
      ...(fullConfig().modules as Record<string, unknown>),
      humanHandoff: true,
    },
    handoff: { enabled: true, businessHoursOnly: false },
  };
  await mockApi(page, state);
  await page.goto("/settings#integraciones");

  const integrations = page.locator("#integraciones");
  await expect(
    integrations.getByText(
      "El traspaso está activo: esta URL es obligatoria para publicar.",
    ),
  ).toBeVisible();
  await expect(integrations.getByLabel("URL del webhook de traspaso")).toHaveValue("");
});

test("settings validates business profile map URL and saves address, map and currency", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");

  const business = page.locator("#negocio");
  await business.getByLabel("Enlace del mapa").fill("not-a-url");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Enlace del mapa" }),
  ).toBeVisible();
  await expect(business.getByText(/URL válida/i)).toBeVisible();
  expect(state.lastDraftPut).toBeUndefined();

  await business.getByLabel("Dirección").fill("  Av. Principal 100  ");
  await business.getByLabel("Enlace del mapa").fill("https://maps.example.com/casa");
  await selectRadixOption(page, "Moneda", "MXN");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect.poll(() => state.lastDraftPut).toBeTruthy();
  const draft = state.lastDraftPut as { config: Record<string, unknown> };
  expect(draft.config.business).toMatchObject({
    address: "Av. Principal 100",
    mapsUrl: "https://maps.example.com/casa",
    currency: "MXN",
  });
});

test("settings integration capabilities recover from health errors with real status", async ({
  page,
}) => {
  const state = initialState();
  state.healthFailRemaining = 1;
  await mockApi(page, state);
  await page.goto("/settings");

  const capabilityWhatsapp = page.locator(
    '#integraciones [data-slot="capability-whatsapp"]',
  );
  await expect(
    capabilityWhatsapp.getByText("No se pudo verificar la salud del asistente"),
  ).toBeVisible();
  await capabilityWhatsapp.getByRole("button", { name: "Reintentar" }).click();
  await expect(capabilityWhatsapp.getByText("Configurado y activo")).toBeVisible();
  await expect(capabilityWhatsapp.getByRole("button", { name: /conectar/i })).toHaveCount(0);
});

test("settings exposes vacation rental and tours packs with pack-driven defaults", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");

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
  await applyPackChange(page);
  await expect(
    page.getByText(
      "Responde preguntas sobre propiedades y toma solicitudes de estancia.",
    ),
  ).toBeVisible();
  await expect(page.getByLabel("Moneda")).toHaveText("MXN");

  await page.getByRole("button", { name: "Publicar" }).click();
  await expect.poll(() => state.lastPublishPost).toBeTruthy();
  const published = state.lastPublishPost as { config: Record<string, unknown> };
  expect(published.config.business).toMatchObject({
    verticalId: "vacationRental",
    packVersion: "1.0.0",
    currency: "MXN",
  });
  expect(published.config.modules).toMatchObject({
    vacationRental: true,
    tours: false,
    restaurant: false,
  });
  expect(published.config.hours).toMatchObject({
    blocks: expect.arrayContaining([
      expect.objectContaining({ key: "checkin" }),
      expect.objectContaining({ key: "support" }),
    ]),
  });

  await page.goto("/settings");
  await selectRadixOption(page, "Tipo de negocio", "Tours");
  await applyPackChange(page);
  await expect(
    page.getByText("Responde preguntas sobre tours y toma solicitudes de reserva."),
  ).toBeVisible();
});

test("settings exposes agency pack with service vocabulary and project lead defaults", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings");

  await selectRadixOption(page, "Tipo de negocio", "Agencia");
  await applyPackChange(page);
  await expect(
    page.getByText(
      "Responde preguntas sobre tus servicios y captura solicitudes de proyectos.",
    ),
  ).toBeVisible();
  await expect(page.getByText("Vocabulario del paquete: Prospectos · Servicios")).toBeVisible();
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect.poll(() => state.lastPublishPost).toBeTruthy();
  const published = state.lastPublishPost as { config: Record<string, unknown> };
  expect(published.config.business).toMatchObject({
    verticalId: "agency",
    packVersion: "1.0.0",
    currency: "MXN",
  });
  expect(published.config.lead).toMatchObject({
    requiredFields: ["name", "service", "date"],
  });
  expect(published.config.modules).toMatchObject({
    vacationRental: false,
    tours: false,
    restaurant: false,
  });
  expect(published.config.hours).toMatchObject({
    blocks: expect.arrayContaining([expect.objectContaining({ key: "hours" })]),
  });
});
