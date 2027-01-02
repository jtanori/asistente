import { expect, test, type Page } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const UNCONFIGURED_BASE_URL = `http://127.0.0.1:${process.env.E2E_UNCONFIGURED_PORT ?? "3011"}`;
const DEMO_NUMBER = "521555555555";
const HERO_HEADING = "Tu WhatsApp atiende. Tú te enfocas en tus clientes.";

const NOW = "2026-12-30T12:00:00.000Z";
const ME = {
  user: {
    id: "user-1",
    email: "owner@demo.local",
    fullName: "Dueño Demo",
    role: "owner",
    platformRole: null,
    tenantId: "tenant-1",
    tenantName: "Casa Pelícano",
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

async function mockHomeApi(page: Page): Promise<void> {
  await page.route("**/api/backend/**", (route) => {
    const pathname = new URL(route.request().url()).pathname;
    let body: unknown = { ok: true };
    if (pathname.endsWith("/me")) body = ME;
    else if (pathname.endsWith("/dashboard/health")) body = HEALTH;
    else if (pathname.endsWith("/dashboard/summary")) body = SUMMARY;
    else if (pathname.endsWith("/settings")) {
      body = {
        published: null,
        publishedVersion: null,
        draft: null,
        draftVersion: null,
      };
    } else if (pathname.endsWith("/knowledge")) body = { items: [] };
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
}

test("public landing renders at / without a session", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(`${BASE_URL}/`);
  await expect(page.locator('[data-slot="marketing-landing"]')).toBeVisible();
  await expect(page.locator("h1")).toHaveText(HERO_HEADING);
  await expect(
    page.getByRole("navigation", { name: "Navegación principal" }),
  ).toBeVisible();

  for (const anchor of ["#producto", "#tipos-de-negocio", "#como-funciona", "#seguridad", "#preguntas", "#demo-whatsapp"]) {
    await expect(page.locator(anchor)).toBeVisible();
  }

  await expect(page.locator("header").getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute(
    "href",
    "/login",
  );
  await expect(page.locator("form, input, textarea, select")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Cuenta" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Secciones", exact: true })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("Casa Pelícano");

  const footer = page.getByRole("navigation", { name: "Pie de página" });
  for (const [name, href] of [
    ["Iniciar sesión", "/login"],
    ["Privacidad", "/privacy-policy"],
    ["Términos", "/terms"],
    ["Tus derechos", "/data-rights"],
    ["Código abierto", "/open-source"],
  ] as const) {
    await expect(footer.getByRole("link", { name })).toHaveAttribute("href", href);
  }

  const whatsappLinks = page.locator('a[href^="https://wa.me/"]');
  await expect(whatsappLinks).toHaveCount(4);
  const hrefs = await whatsappLinks.evaluateAll((links) =>
    links.map((link) => link.getAttribute("href") ?? ""),
  );
  for (const href of hrefs) {
    expect(href).toMatch(new RegExp(`^https://wa\\.me/${DEMO_NUMBER}\\?text=`));
  }
  expect(hrefs.some((href) => href.includes(encodeURIComponent("Hola, quiero conocer Wasistant.")))).toBe(true);
  expect(hrefs.some((href) => href.includes(encodeURIComponent("Hola, quiero información sobre precios de Wasistant.")))).toBe(true);
  expect(hrefs.some((href) => href.includes(encodeURIComponent("Hola, quiero hablar con el equipo de Wasistant.")))).toBe(true);
  for (const link of await whatsappLinks.all()) {
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
});

test("login CTA routes to /login", async ({ page }) => {
  await page.goto("/");
  await page
    .locator("header")
    .getByRole("link", { name: "Iniciar sesión" })
    .click();
  await expect(page).toHaveURL(`${BASE_URL}/login`);
  await expect(page.locator("form")).toBeVisible();
});

test("/landing canonicalizes to /", async ({ page }) => {
  await page.goto("/landing");
  await expect(page).toHaveURL(`${BASE_URL}/`);
  await expect(page.locator("h1")).toHaveText(HERO_HEADING);

  await page.goto("/landing/");
  await expect(page).toHaveURL(`${BASE_URL}/`);
  await expect(page.locator("h1")).toHaveText(HERO_HEADING);
});

test("/?c=conv-1 still renders the public landing without a session", async ({ page }) => {
  await page.goto("/?c=conv-1");
  await expect(page).toHaveURL(`${BASE_URL}/?c=conv-1`);
  await expect(page.locator("h1")).toHaveText(HERO_HEADING);
});

test("landing images are public and render", async ({ page, request }) => {
  for (const path of [
    "/marketing/restaurant-hero.jpg",
    "/marketing/hotel-reception.jpg",
    "/marketing/vacation-rental-terrace.jpg",
    "/marketing/tour-boat.jpg",
    "/marketing/services-studio.jpg",
    "/marketing/restaurant-host.jpg",
  ]) {
    const response = await request.get(`${BASE_URL}${path}`);
    expect(response.status(), path).toBe(200);
  }

  await page.goto("/");
  for (const alt of [
    "Restaurante boutique iluminado con luz natural",
    "Restaurante independiente con mesas de madera y luz cálida",
  ]) {
    const image = page.getByAltText(alt, { exact: true }).first();
    await expect(image).toBeAttached();
    // The restaurant card is below the fold and lazy-loaded; scroll it into
    // view before waiting for the optimized image to decode.
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  }
});

test("landing hides WhatsApp CTAs when the demo number is unconfigured", async ({ page }) => {
  await page.goto(`${UNCONFIGURED_BASE_URL}/`);
  await expect(page.locator("h1")).toHaveText(HERO_HEADING);
  await expect(page.locator('a[href^="https://wa.me/"]')).toHaveCount(0);
  await expect(
    page.getByText("La cuenta de demostración de WhatsApp estará disponible próximamente."),
  ).toBeVisible();
  await expect(
    page.getByText("La información de precios estará disponible próximamente."),
  ).toBeVisible();
  await expect(page.getByText("Escríbele directamente")).toHaveCount(0);
  await expect(
    page.getByText("Estás hablando con una cuenta de demostración"),
  ).toHaveCount(0);
});

test("authenticated /landing canonicalizes to / and keeps Home behavior", async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
  await mockHomeApi(page);

  await page.goto("/landing");
  await expect(page).toHaveURL(`${BASE_URL}/`);
  await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
  await expect(page.locator('[data-slot="marketing-landing"]')).toHaveCount(0);
});

test("landing does not overflow on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator('[data-slot="marketing-landing"]')).toBeVisible();
  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});

test("hero WhatsApp CTA fits within a 320px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  const cta = page.locator('main a[href="#demo-whatsapp"]').first();
  await expect(cta).toBeVisible();
  const box = await cta.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(320);
});
