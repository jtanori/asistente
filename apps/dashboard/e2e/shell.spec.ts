import { expect, test, type Page } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-28T12:00:00.000Z";

const ME = {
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

async function mockApi(
  page: Page,
  platformRole: "admin" | "legal" | null = null,
): Promise<void> {
  await page.route("**/api/backend/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api\/backend\//, "");
    const json = async (body: unknown) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    };
    if (path === "me") {
      return json({ user: { ...ME.user, platformRole } });
    }
    if (path === "dashboard/health") return json(HEALTH);
    if (path === "dashboard/summary") return json(SUMMARY);
    if (path === "settings") {
      return json({
        published: null,
        publishedVersion: null,
        draft: null,
        draftVersion: null,
      });
    }
    if (path === "knowledge") return json({ items: [] });
    if (path === "knowledge-gaps") return json({ gaps: [] });
    if (path === "platform/legal") {
      return json({
        platformRole: platformRole ?? "admin",
        content: null,
        status: "draft",
        approvalMode: null,
        approvedAt: null,
        analysis: { unknown: [], unresolved: [], missingDocuments: [] },
      });
    }
    return json({ ok: true });
  });
}

test.beforeEach(async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
});

test("desktop shell exposes sidebar navigation, health, catalog and compact account menu", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockApi(page);
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
  const sidebar = page.locator('[data-slot="sidebar"]');
  await expect(sidebar).toBeVisible();
  expect(
    await sidebar.evaluate((element) => Math.round(element.getBoundingClientRect().width)),
  ).toBe(248);
  const header = page.locator("header").first();
  expect(
    await header.evaluate((element) => Math.round(element.getBoundingClientRect().height)),
  ).toBe(64);
  expect(
    await sidebar.evaluate((element) => getComputedStyle(element).backgroundColor),
    "Warm Sand sidebar surface",
  ).toBe("rgb(233, 222, 211)");
  expect(
    await header.evaluate((element) => getComputedStyle(element).backgroundColor),
    "white shell header surface",
  ).toBe("rgb(255, 255, 255)");
  await expect(sidebar.getByText("Casa Prueba")).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Secciones", exact: true });
  const activeHome = nav.getByRole("link", { name: "Inicio" });
  await expect(activeHome).toHaveAttribute("aria-current", "page");
  const indicator = await activeHome.evaluate((element) => {
    const style = getComputedStyle(element, "::before");
    return { width: style.width, opacity: style.opacity };
  });
  expect(indicator.width).toBe("3px");
  expect(indicator.opacity).toBe("1");
  for (const [name, href] of [
    ["Bandeja", "/inbox"],
    ["Clientes", "/leads"],
    ["Catálogo", "/catalog"],
    ["Ayuda", "/help"],
  ] as const) {
    await expect(nav.getByRole("link", { name })).toHaveAttribute("href", href);
  }
  for (const parent of ["Conocimiento", "Asistente", "Ajustes"] as const) {
    await expect(nav.getByRole("button", { name: parent })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  }
  await expect(page.getByRole("searchbox")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /buscar/i })).toHaveCount(0);

  const health = page.getByRole("link", { name: /Asistente activo/ });
  await expect(health).toHaveAttribute("href", "/#salud");

  const account = page.getByRole("button", { name: "Cuenta" });
  await account.click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect(menu).toContainText("Dueño Demo");
  await expect(menu).toContainText("owner@demo.local");
  await expect(menu).toContainText("Casa Prueba");
  await expect(menu.getByRole("menuitem", { name: "Ayuda" })).toHaveAttribute(
    "href",
    "/help",
  );
  await expect(menu.getByRole("menuitem", { name: "Ajustes" })).toHaveAttribute(
    "href",
    "/settings#cuenta",
  );
  await expect(
    menu.getByRole("menuitem", { name: "Cambiar contraseña" }),
  ).toHaveAttribute(
    "href",
    `/cambiar-password?email=${encodeURIComponent("owner@demo.local")}`,
  );
  await expect(menu.getByRole("menuitem", { name: "Salir" })).toBeVisible();
  await expect(menu.getByRole("button", { name: "English" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(account).toBeFocused();

  const toggle = page.getByRole("button", { name: "Alternar navegación" });
  await toggle.click();
  await expect(page.locator('[data-slot="sidebar-wrapper"]')).toHaveAttribute(
    "data-state",
    "collapsed",
  );
  await toggle.click();
  await expect(page.locator('[data-slot="sidebar-wrapper"]')).toHaveAttribute(
    "data-state",
    "expanded",
  );
});

test("desktop sidebar collapsed state persists across links, route groups and reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockApi(page);
  await page.goto("/");

  const wrapper = page.locator('[data-slot="sidebar-wrapper"]');
  const sidebar = page.locator('[data-slot="sidebar"]');
  const toggle = page.getByRole("button", { name: "Alternar navegación" });
  const nav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await expect(wrapper).toHaveAttribute("data-state", "expanded");

  await toggle.click();
  await expect(wrapper).toHaveAttribute("data-state", "collapsed");
  await expect
    .poll(async () =>
      sidebar.evaluate((element) => Math.round(element.getBoundingClientRect().width)),
    )
    .toBeLessThan(80);
  await expect
    .poll(async () => {
      const cookies = await page.context().cookies(BASE_URL);
      return cookies.find((cookie) => cookie.name === "sidebar_state")?.value;
    })
    .toBe("false");

  // In-page content link from the acme home route into legacy inbox.
  await page.getByRole("link", { name: /Ver bandeja/i }).click();
  await expect(page).toHaveURL(`${BASE_URL}/inbox`);
  await expect(wrapper).toHaveAttribute("data-state", "collapsed");

  // Sidebar navigation back to the acme route keeps the collapsed state.
  await expect(nav.getByRole("link", { name: "Inicio" })).toBeVisible();
  await nav.getByRole("link", { name: "Inicio" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/`);
  await expect(wrapper).toHaveAttribute("data-state", "collapsed");

  // Navigate into settings from the collapsed sidebar flyout.
  await nav.getByRole("button", { name: "Ajustes" }).click();
  const settingsFlyout = page.getByRole("dialog", { name: "Ajustes" });
  await expect(settingsFlyout.getByRole("link", { name: "Sistema" })).toBeVisible();
  await settingsFlyout.getByRole("link", { name: "Sistema" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/settings`);
  await expect(wrapper).toHaveAttribute("data-state", "collapsed");

  // Reload keeps the collapsed preference and accessible link labels.
  await page.reload();
  await expect(wrapper).toHaveAttribute("data-state", "collapsed");
  await expect(nav.getByRole("link", { name: "Bandeja" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Catálogo" })).toHaveAttribute(
    "href",
    "/catalog",
  );

  // Only an explicit toggle changes state again, and expansion persists.
  await toggle.click();
  await expect(wrapper).toHaveAttribute("data-state", "expanded");
  await expect
    .poll(async () => {
      const cookies = await page.context().cookies(BASE_URL);
      return cookies.find((cookie) => cookie.name === "sidebar_state")?.value;
    })
    .toBe("true");
  await page.reload();
  await expect(wrapper).toHaveAttribute("data-state", "expanded");
});

test("sidebar submenus navigate deep links and roll up active parent/child state", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockApi(page, "admin");
  await page.goto("/knowledge");

  const nav = page.getByRole("navigation", { name: "Secciones", exact: true });
  for (const label of ["Conocimiento", "Asistente", "Ajustes"]) {
    const parentButton = nav.getByRole("button", { name: label });
    expect(
      await parentButton.evaluate((element) => getComputedStyle(element).textAlign),
      `${label} parent button text alignment`,
    ).toBe("left");
    expect(
      await parentButton
        .locator("span")
        .first()
        .evaluate((element) => getComputedStyle(element).textAlign),
      `${label} parent label alignment`,
    ).toBe("left");
  }
  const knowledgeParent = nav.getByRole("button", { name: "Conocimiento" });
  await expect(knowledgeParent).toHaveAttribute("aria-expanded", "true");
  await expect(knowledgeParent).toHaveAttribute("data-active", "true");
  const questionsLink = nav.getByRole("link", { name: "Preguntas" });
  await expect(questionsLink).toHaveAttribute("href", "/knowledge");
  await expect(questionsLink).toHaveAttribute("aria-current", "page");

  await nav.getByRole("link", { name: "Por enseñar" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge?view=gaps`);
  await expect(knowledgeParent).toHaveAttribute("data-active", "true");
  await expect(nav.getByRole("link", { name: "Por enseñar" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(questionsLink).not.toHaveAttribute("aria-current", "page");

  const assistantParent = nav.getByRole("button", { name: "Asistente" });
  await expect(assistantParent).toHaveAttribute("aria-expanded", "false");
  await assistantParent.click();
  await expect(assistantParent).toHaveAttribute("aria-expanded", "true");
  await expect(nav.getByRole("link", { name: "Reservas" })).toHaveAttribute(
    "href",
    "/assistant?tab=reservas",
  );
  await nav.getByRole("link", { name: "Reservas" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=reservas`);
  await expect(assistantParent).toHaveAttribute("data-active", "true");
  await expect(nav.getByRole("link", { name: "Reservas" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  const settingsParent = nav.getByRole("button", { name: "Ajustes" });
  await settingsParent.click();
  await expect(nav.getByRole("link", { name: "Sistema" })).toHaveAttribute(
    "href",
    "/settings",
  );
  await expect(
    nav.getByRole("link", { name: "Legal", exact: true }),
  ).toHaveAttribute("href", "/settings/legal");
  await nav.getByRole("link", { name: "Sistema" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/settings`);
  await expect(settingsParent).toHaveAttribute("data-active", "true");
  await expect(nav.getByRole("link", { name: "Sistema" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  await nav.getByRole("link", { name: "Legal", exact: true }).click();
  await expect(page).toHaveURL(`${BASE_URL}/settings/legal`);
  await expect(page.getByRole("heading", { name: "Contenido legal" })).toBeVisible();
  await expect(
    nav.getByRole("link", { name: "Legal", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});

test("sidebar settings submenu hides Legal for non-platform roles", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockApi(page);
  await page.goto("/");

  const nav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await nav.getByRole("button", { name: "Ajustes" }).click();
  await expect(nav.getByRole("link", { name: "Sistema" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Legal", exact: true })).toHaveCount(0);
});

test("sidebar knowledge submenu guards unsaved form changes before navigating", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockApi(page);
  await page.goto("/knowledge");
  await expect(page.getByLabel("Pregunta", { exact: true })).toBeVisible();
  await page.getByLabel("Pregunta", { exact: true }).fill("Borrador sin guardar");

  const nav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await nav.getByRole("link", { name: "Por enseñar" }).click();
  let dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await dialog.getByRole("button", { name: "Seguir editando" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("Pregunta", { exact: true })).toHaveValue(
    "Borrador sin guardar",
  );

  await nav.getByRole("link", { name: "Por enseñar" }).click();
  dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Descartar y salir" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/knowledge?view=gaps`);
  await expect(page.getByRole("heading", { name: "Por enseñar" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Por enseñar" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("collapsed sidebar submenu opens a keyboard-accessible flyout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockApi(page);
  await page.goto("/assistant?tab=reservas");

  await page.getByRole("button", { name: "Alternar navegación" }).click();
  await expect(page.locator('[data-slot="sidebar-wrapper"]')).toHaveAttribute(
    "data-state",
    "collapsed",
  );
  const nav = page.getByRole("navigation", { name: "Secciones", exact: true });
  const assistantParent = nav.getByRole("button", { name: "Asistente" });
  await assistantParent.click();
  const flyout = page.getByRole("dialog", { name: "Asistente" });
  await expect(flyout).toBeVisible();
  await expect(flyout.getByRole("link", { name: "Personalidad" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(flyout.getByRole("link", { name: "Reservas" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(flyout).toHaveCount(0);
  await expect(assistantParent).toBeFocused();

  await assistantParent.click();
  await expect(flyout).toBeVisible();
  await flyout.getByRole("link", { name: "Si no sabe" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=si-no-sabe`);
  await expect(flyout).toHaveCount(0);
});

test("keyboard shortcut toggles controlled sidebar and persists the cookie", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockApi(page);
  await page.goto("/");

  const wrapper = page.locator('[data-slot="sidebar-wrapper"]');
  const cookie = async () => {
    const cookies = await page.context().cookies(BASE_URL);
    return cookies.find((item) => item.name === "sidebar_state")?.value;
  };
  await expect(wrapper).toHaveAttribute("data-state", "expanded");

  await page.keyboard.press("Control+b");
  await expect(wrapper).toHaveAttribute("data-state", "collapsed");
  await expect.poll(cookie).toBe("false");
  await page.reload();
  await expect(wrapper).toHaveAttribute("data-state", "collapsed");

  await page.keyboard.press("Control+b");
  await expect(wrapper).toHaveAttribute("data-state", "expanded");
  await expect.poll(cookie).toBe("true");
});

test("mobile shell exposes bottom navigation and accessible off-canvas drawer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page);
  await page.goto("/assistant");

  await expect(page.getByRole("heading", { name: "Personalidad" })).toBeVisible();
  const bottomNav = page.getByRole("navigation", { name: "Navegación principal" });
  await expect(bottomNav).toBeVisible();
  for (const [name, href] of [
    ["Inicio", "/"],
    ["Bandeja", "/inbox"],
    ["Clientes", "/leads"],
    ["Conocimiento", "/knowledge"],
    ["Asistente", "/assistant"],
  ] as const) {
    await expect(bottomNav.getByRole("link", { name })).toHaveAttribute("href", href);
  }
  await expect(bottomNav.getByRole("link", { name: "Asistente" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  const drawer = page.locator('[data-slot="sidebar-offcanvas"]');
  await expect(drawer).toHaveAttribute("data-state", "closed");
  await expect(drawer).toHaveAttribute("inert", "");
  await page.getByRole("button", { name: "Alternar navegación" }).click();
  await expect(drawer).toHaveAttribute("data-state", "open");
  await expect(drawer.getByRole("link", { name: "Bandeja" })).toBeVisible();
  await expect(drawer.getByRole("link", { name: "Ayuda" })).toHaveAttribute(
    "href",
    "/help",
  );
  await expect(drawer.getByRole("link", { name: "Catálogo" })).toHaveAttribute(
    "href",
    "/catalog",
  );
  await expect(drawer.getByRole("button", { name: "Asistente" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(drawer.getByRole("link", { name: "Reservas" })).toHaveAttribute(
    "href",
    "/assistant?tab=reservas",
  );
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveAttribute("data-state", "closed");

  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});

test("shell skip link, reduced motion and account logout cleanup", async ({ page }) => {
  await mockApi(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  const skipLink = page.getByRole("link", { name: "Saltar al contenido" });
  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#contenido$/);

  const transition = await page
    .locator('[data-slot="sidebar"]')
    .evaluate((element) => getComputedStyle(element).transitionDuration);
  expect(parseFloat(transition)).toBeLessThan(0.01);

  await page.evaluate(() => {
    window.sessionStorage.setItem(
      "ab.knowledge.draft.v1:tenant-1:user-1",
      JSON.stringify({
        id: null,
        category: "General",
        question: "Borrador",
        answer: "Respuesta",
        locale: "es",
        updatedAt: null,
      }),
    );
  });
  await page.getByRole("button", { name: "Cuenta" }).click();
  await page.getByRole("menuitem", { name: "Salir" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/login`);
  const draft = await page.evaluate(() =>
    window.sessionStorage.getItem("ab.knowledge.draft.v1:tenant-1:user-1"),
  );
  expect(draft).toBeNull();
});
