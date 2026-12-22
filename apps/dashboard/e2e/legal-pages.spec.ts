import { expect, test } from "@playwright/test";

for (const [path, heading] of [
  ["/privacy-policy", "Aviso de privacidad"],
  ["/terms", "Términos del servicio"],
  ["/data-rights", "Tus derechos"],
] as const) {
  test(`${path} renders markdown content with DRAFT banner and ES/EN sections`, async ({
    page,
  }) => {
    await page.goto(path);

    await expect(page.locator("h1")).toHaveText(heading);
    await expect(page.locator(".legal-doc")).toContainText("DRAFT");
    await expect(page.locator('[lang="en"]')).toContainText("English");
    await expect(page.locator('a[href="/privacy-policy"]').first()).toBeVisible();
  });
}
