import { expect, test, type Page } from "@playwright/test";
import { selectRadixOption } from "./select-helpers";

const BASE_URL = "http://127.0.0.1:3010";

async function fillValidInquiry(page: Page) {
  await page.getByLabel(/^Nombre\b/).fill("Ana Pérez");
  await page.getByLabel(/^Negocio\b/).fill("Estudio Norte");
  await page.getByLabel(/^Correo electrónico/).fill("ana@estudionorte.mx");
  await selectRadixOption(page, /^Tipo de negocio/, "Agencia o negocio de servicios");
  await page
    .getByLabel(/^Cuéntanos sobre tu negocio/)
    .fill("Quiero información sobre la implementación para mi agencia.");
  await page.getByRole("checkbox").check();
}

test("public contact page renders localized form without a session", async ({ page }) => {
  await page.goto("/contact");
  await expect(page).toHaveURL(`${BASE_URL}/contact`);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator('[data-slot="marketing-contact-page"]')).toBeVisible();
  await expect(page.locator("h1")).toHaveText("Solicita información sobre Wasistant.");
  await expect(page.locator('form[data-slot="inquiry-form"]')).toBeVisible();
  await expect(page.locator("form")).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/contact$/);
  await expect(
    page.locator('link[rel="alternate"][hreflang="en"]'),
  ).toHaveAttribute("href", /\/en\/contact$/);
  await expect(page.getByRole("link", { name: "Aviso de privacidad" })).toHaveAttribute(
    "href",
    "/privacy-policy",
  );
});

test("english contact route is served at /en/contact with lang=en", async ({ page }) => {
  await page.goto("/en/contact");
  await expect(page).toHaveURL(`${BASE_URL}/en/contact`);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("h1")).toHaveText("Request information about Wasistant.");
  await expect(page.getByRole("button", { name: "Send request" })).toBeVisible();
  await expect(page.getByLabel(/^Name\b/)).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/en\/contact$/,
  );
  await expect(
    page.locator('link[rel="alternate"][hreflang="es-MX"]'),
  ).toHaveAttribute("href", /\/contact$/);
  await expect(page.locator("header").getByRole("link", { name: "Español" })).toHaveAttribute(
    "href",
    "/contact",
  );
});

test("contact form shows accessible client validation errors without calling the API", async ({
  page,
}) => {
  let apiCalled = false;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/public/inquiry") apiCalled = true;
  });
  await page.goto("/contact");
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  const alert = page.getByRole("alert").first();
  await expect(alert).toContainText("Revisa los campos marcados.");
  await expect(alert).toContainText("Escribe tu nombre.");
  await expect(alert).toContainText("Escribe tu correo electrónico.");
  await expect(alert).toContainText("Acepta el uso de tus datos para contactarte.");
  await expect(page.locator('[data-slot="inquiry-error-summary"]')).toBeFocused();
  expect(apiCalled).toBe(false);
});

test("contact form submits through the public endpoint and shows success state", async ({
  page,
}) => {
  let payload: Record<string, unknown> | null = null;
  await page.route("**/api/public/inquiry", async (route) => {
    payload = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ ok: true }),
    });
  });
  await page.goto("/contact");
  await fillValidInquiry(page);
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.locator('[data-slot="inquiry-success"]')).toContainText(
    "Recibimos tu solicitud.",
  );
  expect(payload).toMatchObject({
    name: "Ana Pérez",
    businessName: "Estudio Norte",
    email: "ana@estudionorte.mx",
    industry: "services",
    locale: "es",
    consent: true,
    sourcePath: "/contact",
    website: "",
  });
  await page.getByRole("button", { name: "Enviar otra solicitud" }).click();
  await expect(page.locator('form[data-slot="inquiry-form"]')).toBeVisible();
});

test("contact form shows a disabled pending state, blocks duplicate submits and focuses success", async ({
  page,
}) => {
  let attempts = 0;
  await page.route("**/api/public/inquiry", async (route) => {
    attempts += 1;
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ ok: true }),
    });
  });
  await page.goto("/contact");
  await fillValidInquiry(page);
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  const pendingButton = page.getByRole("button", { name: "Enviando solicitud…" });
  await expect(pendingButton).toBeDisabled();
  await page
    .locator('form[data-slot="inquiry-form"]')
    .evaluate((form) => (form as HTMLFormElement).requestSubmit());
  await expect(page.locator('[data-slot="inquiry-success"]')).toContainText(
    "Recibimos tu solicitud.",
  );
  await expect(page.locator('[data-slot="inquiry-form"]')).toBeFocused();
  expect(attempts).toBe(1);
});

test("english contact form validates locally with localized messages", async ({ page }) => {
  await page.goto("/en/contact");
  await page.getByRole("button", { name: "Send request" }).click();
  const alert = page.getByRole("alert").first();
  await expect(alert).toContainText("Please review the marked fields.");
  await expect(alert).toContainText("Enter your name.");
  await expect(alert).toContainText("Enter your email address.");
  await expect(alert).toContainText("Agree to let us use your information to contact you.");
});

test("contact form preserves values after a failed submission and succeeds on retry", async ({
  page,
}) => {
  let attempts = 0;
  await page.route("**/api/public/inquiry", async (route) => {
    attempts += 1;
    if (attempts === 1) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "upstream_unavailable" }),
      });
      return;
    }
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ ok: true }),
    });
  });
  await page.goto("/contact");
  await fillValidInquiry(page);
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.getByRole("alert").first()).toContainText(
    "No pudimos enviar tu solicitud en este momento.",
  );
  await expect(page.getByLabel(/^Nombre\b/)).toHaveValue("Ana Pérez");
  await expect(page.getByLabel(/^Correo electrónico/)).toHaveValue("ana@estudionorte.mx");
  await expect(page.getByRole("checkbox")).toBeChecked();
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.locator('[data-slot="inquiry-success"]')).toContainText(
    "Recibimos tu solicitud.",
  );
  expect(attempts).toBe(2);
});

test("contact form maps server errors and rate limits to accessible messages", async ({
  page,
}) => {
  await page.route("**/api/public/inquiry", (route) =>
    route.fulfill({
      status: 422,
      contentType: "application/json",
      body: JSON.stringify({
        error: "validation_failed",
        issues: [{ path: "email", message: "invalid email" }],
      }),
    }),
  );
  await page.goto("/contact");
  await fillValidInquiry(page);
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.getByRole("alert").first()).toContainText("Revisa los campos marcados.");
  await expect(page.getByLabel(/^Correo electrónico/)).toHaveAttribute(
    "aria-invalid",
    "true",
  );

  await page.unroute("**/api/public/inquiry");
  await page.route("**/api/public/inquiry", (route) =>
    route.fulfill({
      status: 429,
      contentType: "application/json",
      body: JSON.stringify({ error: "rate_limited" }),
    }),
  );
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.getByRole("alert").first()).toContainText(
    "Recibimos varias solicitudes desde tu conexión.",
  );
});

test("contact page does not overflow on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/contact");
  await expect(page.locator("h1")).toBeVisible();
  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});
