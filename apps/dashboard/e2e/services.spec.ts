import { expect, test } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const DEMO_NUMBER = "521555555555";

test("agency services landing renders at /services without a session", async ({ page }) => {
  await page.goto("/services");
  await expect(page).toHaveURL(`${BASE_URL}/services`);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  const root = page.locator('[data-slot="marketing-industry"]');
  await expect(root).toHaveAttribute("data-industry", "services");
  await expect(root).toHaveAttribute("data-locale", "es");
  await expect(page.locator("h1")).toHaveText("Cada consulta merece una buena respuesta.");
  await expect(page.getByRole("navigation", { name: "Navegación principal" })).toBeVisible();

  for (const anchor of ["#beneficios", "#producto", "#demo", "#como-funciona", "#seguridad", "#preguntas"]) {
    await expect(page.locator(anchor)).toBeVisible();
  }

  await expect(page.locator("header").getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute(
    "href",
    "/login",
  );
  await expect(page.locator("header").getByRole("link", { name: "English" })).toHaveAttribute(
    "href",
    "/en/services",
  );

  const demo = page.locator('[data-slot="conversation-demo"]');
  await expect(demo).toBeVisible();
  await expect(demo).toContainText("Conversación ilustrativa");
  await expect(demo).toContainText("Solicitud registrada");
  await expect(demo).toContainText("quiero cotizar el diseño de mi marca");
  await expect(page.locator("body")).toContainText(
    "No administra un CRM ni un tablero de proyectos.",
  );
  await expect(page.locator("body")).not.toContainText(
    /automatización de proyectos|plazos garantizados|disponibilidad en tiempo real/i,
  );
  await expect(page.locator("form")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("Casa Pelícano");

  const demoLink = demo.locator('a[href^="https://wa.me/"]');
  await expect(demoLink).toHaveAttribute("href", new RegExp(`^https://wa\\.me/${DEMO_NUMBER}\\?text=`));
  await expect(demoLink).toHaveAttribute("target", "_blank");
  await expect(demoLink).toHaveAttribute("rel", "noopener noreferrer");

  await expect(
    page.locator('[data-slot="industry-final-cta"]').getByRole("link", {
      name: "Solicitar información de precios",
    }),
  ).toHaveAttribute("href", "/contact");
  await expect(page.locator('[data-slot="marketing-site-footer"]').getByRole("link", { name: "Contacto" })).toHaveAttribute(
    "href",
    "/contact",
  );
  for (const [name, href] of [
    ["Privacidad", "/privacy-policy"],
    ["Términos", "/terms"],
    ["Tus derechos", "/data-rights"],
    ["Código abierto", "/open-source"],
  ] as const) {
    await expect(
      page.locator('[data-slot="marketing-site-footer"]').getByRole("link", { name }),
    ).toHaveAttribute("href", href);
  }

  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/services$/);
  await expect(page.locator('link[rel="alternate"][hreflang="es-MX"]')).toHaveAttribute(
    "href",
    /\/services$/,
  );
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
    "href",
    /\/en\/services$/,
  );
  await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute(
    "href",
    /\/services$/,
  );
});

test("english services landing is served at /en/services with localized metadata", async ({
  page,
}) => {
  await page.goto("/en/services");
  await expect(page).toHaveURL(`${BASE_URL}/en/services`);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator('[data-slot="marketing-industry"]')).toHaveAttribute(
    "data-locale",
    "en",
  );
  await expect(page.locator("h1")).toHaveText("Every inquiry deserves a good answer.");
  await expect(page.locator("header").getByRole("link", { name: "Español" })).toHaveAttribute(
    "href",
    "/services",
  );
  const demo = page.locator('[data-slot="conversation-demo"]');
  await expect(demo).toContainText("Illustrative conversation");
  await expect(demo).toContainText("Request recorded");
  await expect(page.locator('[data-slot="industry-final-cta"]').getByRole("link", { name: "Request pricing information" })).toHaveAttribute(
    "href",
    "/en/contact",
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/en\/services$/,
  );
  await expect(page.locator('link[rel="alternate"][hreflang="es-MX"]')).toHaveAttribute(
    "href",
    /\/services$/,
  );
});

test("services landing is public while protected routes remain gated", async ({ page }) => {
  await page.goto("/services");
  await expect(page.locator("h1")).toBeVisible();
  await page.goto("/inbox");
  await expect(page).toHaveURL(`${BASE_URL}/login?next=%2Finbox`);
});

test("services landing does not overflow on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/services");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator('[data-slot="conversation-demo"]')).toBeVisible();
  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});
