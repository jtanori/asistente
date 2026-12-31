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

async function mockApi(page: Page): Promise<void> {
  await page.route("**/api/backend/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api\/backend\//, "");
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
  await expect(sidebar.getByText("Casa Prueba")).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Secciones" });
  await expect(nav.getByRole("link", { name: "Inicio" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  for (const [name, href] of [
    ["Bandeja", "/inbox"],
    ["Clientes", "/leads"],
    ["Catálogo", "/catalog"],
    ["Conocimiento", "/knowledge"],
    ["Asistente", "/assistant"],
    ["Ayuda", "/help"],
    ["Ajustes", "/settings"],
  ] as const) {
    await expect(nav.getByRole("link", { name })).toHaveAttribute("href", href);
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
  const nav = page.getByRole("navigation", { name: "Secciones" });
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

  // Navigate into legacy settings from the collapsed sidebar.
  await nav.getByRole("link", { name: "Ajustes" }).click();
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

  await expect(page.getByRole("heading", { name: "Asistente" })).toBeVisible();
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
