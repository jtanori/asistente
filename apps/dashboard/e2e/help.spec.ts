import { expect, test, type Page } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-28T12:00:00.000Z";

const ME = {
  user: {
    id: "user-1",
    email: "owner@demo.local",
    fullName: "Dueño Demo",
    role: "owner",
    platformRole: "admin",
    tenantId: "tenant-1",
    tenantName: "Casa Prueba",
    tenantTimezone: "America/Hermosillo",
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

const SUMMARY = {
  openConversations: 0,
  automatedConversations: 0,
  activeHandoffs: 0,
  newLeads: 0,
  failedMessages: 0,
  lastEventAt: null,
};

const SETTINGS_CONFIG = {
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

async function mockApi(page: Page): Promise<void> {
  await page.route("**/api/backend/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/backend\//, "");
    const method = request.method();
    const json = async (body: unknown) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    };

    if (path === "me") return json(ME);
    if (path === "dashboard/health") return json(HEALTH);
    if (path === "dashboard/summary") return json(SUMMARY);
    if (path === "settings" && method === "GET") {
      return json({
        published: SETTINGS_CONFIG,
        publishedVersion: 1,
        draft: null,
        draftVersion: null,
      });
    }
    if (path === "knowledge" && method === "GET") return json({ items: [] });
    if (path === "knowledge-gaps" && method === "GET") return json({ gaps: [] });
    if (path === "conversations" && method === "GET") return json({ conversations: [] });
    if (path === "leads" && method === "GET") return json({ leads: [] });
    return json({ ok: true });
  });
}

test.beforeEach(async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
});

test("help page is reachable from sidebar and account menu with real task guidance", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockApi(page);
  await page.goto("/");

  const nav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await nav.getByRole("link", { name: "Ayuda" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/help`);
  await expect(page.getByRole("heading", { name: "Ayuda" })).toBeVisible();
  await expect(
    page.getByText("Guías breves por tarea para configurar y operar tu asistente."),
  ).toBeVisible();

  const helpNav = page.getByRole("navigation", { name: "Secciones de ayuda" });
  await expect(helpNav.getByRole("link", { name: "Atención humana" })).toHaveAttribute(
    "href",
    "#handoff",
  );
  await expect(page.getByRole("heading", { name: "Información y políticas" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Configurar atención humana" }),
  ).toHaveAttribute("href", "/assistant?tab=atencion-humana");
  await expect(page.locator('main a[href^="http"]')).toHaveCount(0);
  await expect(page.locator("main button")).toHaveCount(0);

  await helpNav.getByRole("link", { name: "Atención humana" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/help#handoff`);

  await nav.getByRole("link", { name: "Inicio" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/`);
  await page.getByRole("button", { name: "Cuenta" }).click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem", { name: "Ayuda" })).toHaveAttribute(
    "href",
    "/help",
  );
  await menu.getByRole("menuitem", { name: "Ayuda" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/help`);
  await expect(page.getByRole("heading", { name: "Ayuda" })).toBeVisible();
});

test("help is reachable on mobile from drawer and account menu without overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page);
  await page.goto("/help");

  await expect(page.getByRole("heading", { name: "Ayuda" })).toBeVisible();
  const bottomNav = page.getByRole("navigation", { name: "Navegación principal" });
  await expect(bottomNav.getByRole("link")).toHaveCount(5);
  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);

  await page.getByRole("button", { name: "Alternar navegación" }).click();
  const drawer = page.locator('[data-slot="sidebar-offcanvas"]');
  await expect(drawer).toHaveAttribute("data-state", "open");
  await expect(drawer.getByRole("link", { name: "Ayuda" })).toHaveAttribute(
    "href",
    "/help",
  );
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveAttribute("data-state", "closed");

  await page.getByRole("button", { name: "Cuenta" }).click();
  await expect(page.getByRole("menu").getByRole("menuitem", { name: "Ayuda" })).toBeVisible();
});

test("contextual help tips support keyboard, focus, Escape and real links", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/assistant?tab=personalidad");

  const personalityTrigger = page.getByRole("button", {
    name: "Ayuda sobre personalidad",
  });
  await expect(personalityTrigger).toHaveAttribute("aria-expanded", "false");
  await personalityTrigger.click();
  await expect(personalityTrigger).toHaveAttribute("aria-expanded", "true");
  const personalityPanel = page.getByRole("region", {
    name: "Personalidad y respuestas",
  });
  await expect(personalityPanel).toBeVisible();
  await expect(personalityPanel).toContainText("se aplican al publicar");
  await expect(
    personalityPanel.getByRole("link", { name: "Más en Ayuda" }),
  ).toHaveAttribute("href", "/help#assistant");
  const controlsId = await personalityTrigger.getAttribute("aria-controls");
  expect(controlsId).toBe(await personalityPanel.getAttribute("id"));
  const moreLink = personalityPanel.getByRole("link", { name: "Más en Ayuda" });
  await moreLink.focus();
  await expect(moreLink).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(personalityPanel).toHaveCount(0);
  await expect(personalityTrigger).toHaveAttribute("aria-expanded", "false");
  await expect(personalityTrigger).toBeFocused();

  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Atención humana" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Atención humana" }),
  ).toBeVisible();
  const handoffTrigger = page.getByRole("button", {
    name: "Ayuda sobre atención humana",
  });
  await handoffTrigger.click();
  const handoffPanel = page.getByRole("region", { name: "Traspaso a una persona" });
  await expect(handoffPanel).toContainText("webhook");
  await expect(
    handoffPanel.getByRole("link", { name: "Más en Ayuda" }),
  ).toHaveAttribute("href", "/help#handoff");

  await page.goto("/knowledge");
  await expect(page.getByRole("heading", { name: "Preguntas" })).toBeVisible();
  const knowledgeNav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await knowledgeNav.getByRole("link", { name: "Información y políticas" }).click();
  await expect(
    page.getByRole("heading", { name: "Información y políticas" }),
  ).toBeVisible();
  const infoTrigger = page.getByRole("button", {
    name: "Ayuda sobre información y políticas",
  });
  await infoTrigger.click();
  const infoPanel = page.getByRole("region", { name: "Horarios y políticas" });
  await expect(infoPanel).toContainText("se aplican al publicar");
  await expect(
    infoPanel.getByRole("link", { name: "Más en Ayuda" }),
  ).toHaveAttribute("href", "/help#knowledge-information");
  await page.keyboard.press("Escape");

  await knowledgeNav.getByRole("link", { name: "Preguntas" }).click();
  await expect(page.getByRole("heading", { name: "Preguntas" })).toBeVisible();
  const faqTrigger = page.getByRole("button", {
    name: "Ayuda sobre preguntas frecuentes",
  });
  await faqTrigger.click();
  const faqPanel = page.getByRole("region", {
    name: "Duplicados, validación y vista previa",
  });
  await expect(faqPanel).toContainText("avisa");
  await expect(
    faqPanel.getByRole("link", { name: "Más en Ayuda" }),
  ).toHaveAttribute("href", "/help#knowledge-faq");
  await page.keyboard.press("Escape");

  await knowledgeNav.getByRole("link", { name: "Por enseñar" }).click();
  await expect(page.getByRole("heading", { name: "Por enseñar" })).toBeVisible();
  const gapsTrigger = page.getByRole("button", {
    name: "Ayuda sobre preguntas sin respuesta",
  });
  await gapsTrigger.click();
  const gapsPanel = page.getByRole("region", {
    name: "Resolver preguntas sin respuesta",
  });
  await expect(gapsPanel).toContainText("Descartar");
  await expect(
    gapsPanel.getByRole("link", { name: "Más en Ayuda" }),
  ).toHaveAttribute("href", "/help#knowledge-gaps");

  await page.goto("/settings#integraciones");
  await expect(page.getByRole("heading", { name: "Sistema" })).toBeVisible();
  const integrationsTrigger = page.getByRole("button", {
    name: "Ayuda sobre integraciones",
  });
  await integrationsTrigger.click();
  const integrationsPanel = page.getByRole("region", {
    name: "Webhooks e integraciones",
  });
  await expect(integrationsPanel).toContainText("webhook de traspaso");
  await expect(
    integrationsPanel.getByRole("link", { name: "Más en Ayuda" }),
  ).toHaveAttribute("href", "/help#settings-integrations");
});

test("help search shows real filtered results, no-results suggestions and clears", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/help");

  const search = page.getByLabel("Buscar guías");
  await search.fill("WhatsApp");
  await expect(page.getByText(/\d+ guías encontradas/)).toBeVisible();
  await expect(page.locator("#whatsapp")).toBeVisible();
  await expect(page.locator('[data-slot="help-nav"] a').first()).toBeVisible();
  expect(await page.locator('[data-slot="help-nav"] a').count()).toBeLessThan(19);

  await search.fill("zzz-no-match");
  await expect(
    page.getByText("No encontramos guías para «zzz-no-match»."),
  ).toBeVisible();
  await expect(page.getByText("Prueba con:")).toBeVisible();
  await page.getByRole("button", { name: "Limpiar búsqueda" }).click();
  await expect(search).toHaveValue("");
  await expect(page.locator("#setup")).toBeVisible();
  await expect(page.locator('[data-slot="help-nav"] a')).toHaveCount(19);
});

test("help sections cover shipped guidance anchors with live targets and section links", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/help");

  const nav = page.getByRole("navigation", { name: "Secciones de ayuda" });
  const links = nav.getByRole("link");
  const count = await links.count();
  expect(count).toBe(19);
  for (let index = 0; index < count; index += 1) {
    const href = await links.nth(index).getAttribute("href");
    expect(href).toMatch(/^#[a-z0-9-]+$/);
    const id = href!.slice(1);
    await expect(page.locator(`#${id}`)).toBeVisible();
    const targetHref = await page
      .locator(`#${id} a`)
      .first()
      .getAttribute("href");
    expect(targetHref?.startsWith("/")).toBe(true);
  }

  await nav.getByRole("link", { name: "Tipo de negocio y paquete" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/help#settings-pack`);
  await expect(
    page.getByRole("heading", { name: "Tipo de negocio y paquete" }),
  ).toBeVisible();

  for (const [id, href] of [
    ["knowledge-translations", "/knowledge?view=translations"],
    ["knowledge-gaps", "/knowledge?view=gaps"],
    ["assistant-safety", "/assistant?tab=atencion-humana"],
    ["settings-notifications", "/settings#avisos"],
    ["settings-integrations", "/settings#integraciones"],
  ] as const) {
    await expect(page.locator(`#${id} a`).first()).toHaveAttribute(
      "href",
      href,
    );
  }
});

test("screen help tips deep-link to specific shipped Help anchors", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/settings");

  const expectations: Array<[string, string, string]> = [
    ["Ayuda sobre tu negocio", "Datos del negocio", "/help#settings-pack"],
    ["Ayuda sobre avisos", "Avisos al dueño", "/help#settings-notifications"],
    [
      "Ayuda sobre integraciones",
      "Webhooks e integraciones",
      "/help#settings-integrations",
    ],
  ];
  for (const [triggerName, regionName, href] of expectations) {
    const trigger = page.getByRole("button", { name: triggerName });
    await trigger.click();
    const panel = page.getByRole("region", { name: regionName });
    await expect(panel.getByRole("link", { name: "Más en Ayuda" })).toHaveAttribute(
      "href",
      href,
    );
    await page.keyboard.press("Escape");
  }

  await page.goto("/assistant?tab=reservas");
  await page.getByRole("button", { name: "Ayuda sobre reservas" }).click();
  await expect(
    page
      .getByRole("region", { name: "Datos que pide el asistente" })
      .getByRole("link", { name: "Más en Ayuda" }),
  ).toHaveAttribute("href", "/help#assistant-lead-fields");
});
