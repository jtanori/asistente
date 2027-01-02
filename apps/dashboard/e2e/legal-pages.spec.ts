import { expect, test } from "@playwright/test";

const LEGAL_LINKS = [
  { href: "/privacy-policy", label: "Privacidad" },
  { href: "/terms", label: "Términos" },
  { href: "/data-rights", label: "Tus derechos" },
] as const;

for (const [path, heading] of [
  ["/privacy-policy", "Aviso de privacidad"],
  ["/terms", "Términos del servicio"],
  ["/data-rights", "Tus derechos"],
] as const) {
  test(`${path} renders approved markdown content with ES/EN sections`, async ({
    page,
  }) => {
    await page.goto(path);

    await expect(page.locator("h1")).toHaveText(heading);
    await expect(page.locator('[data-slot="public-pages"]')).toBeVisible();
    await expect(page.locator('[data-slot="public-pages"]')).not.toContainText(
      "DRAFT",
    );
    await expect(page.locator('[lang="en"]')).toContainText("English");
    await expect(page.locator('a[href="/privacy-policy"]').first()).toBeVisible();
  });
}

test("public legal pages render without session or operator navigation", async ({
  page,
}) => {
  await page.goto("/privacy-policy");

  await expect(page.locator('[data-slot="public-pages"]')).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Secciones", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Cuenta" })).toHaveCount(0);

  const nav = page.getByRole("navigation", { name: "Páginas públicas" });
  for (const link of LEGAL_LINKS) {
    await expect(nav.getByRole("link", { name: link.label })).toHaveAttribute(
      "href",
      link.href,
    );
  }
  await nav.getByRole("link", { name: "Términos" }).click();
  await expect(page).toHaveURL(/\/terms$/);
  await expect(page.locator("h1")).toHaveText("Términos del servicio");
});

test("/data-rights is informational ARCO contact/instructions with no fake form", async ({
  page,
}) => {
  await page.goto("/data-rights");

  const arcoInfo = page.locator("[data-legal-arco-info]");
  await expect(arcoInfo).toBeVisible();
  await expect(
    arcoInfo.getByRole("heading", { name: "Cómo ejercer tus derechos ARCO" }),
  ).toBeVisible();
  await expect(arcoInfo.locator('a[href^="mailto:"]').first()).toBeVisible();
  await expect(arcoInfo).toContainText("dev@wasistant.com");
  await expect(arcoInfo).toContainText("Ruiz Cortinez #120");
  await expect(
    arcoInfo.getByText("No hay un formulario en línea."),
  ).toBeVisible();

  await expect(page.locator("form")).toHaveCount(0);
  await expect(page.locator("input, textarea, select")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /enviar solicitud|submit request/i }),
  ).toHaveCount(0);
});

test("public legal pages do not overflow on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ["/privacy-policy", "/terms", "/data-rights"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(noOverflow, `${path} at 375px`).toBe(true);
  }
});
