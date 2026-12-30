import { expect, test, type Page } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const EMAIL = "owner@demo.local";
const CHANGED_VALUE = "aaaaaaaaaa";
const TEST_PASSWORD = "demo1234!";

async function submitLogin(page: Page): Promise<void> {
  await page.getByLabel("Correo").fill(EMAIL);
  await page.getByLabel(/^Contraseña\b/).fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
}
const NOW = "2026-12-27T12:00:00.000Z";

const ME = {
  user: {
    id: "user-1",
    email: EMAIL,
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

test("login follows a safe internal next destination", async ({ page }) => {
  await page.route("**/api/session", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, mustChangePassword: false }),
    }),
  );

  await page.goto(`/login?next=${encodeURIComponent("/privacy-policy?from=login")}`);
  await submitLogin(page);

  await expect(page).toHaveURL(`${BASE_URL}/privacy-policy?from=login`);
  await expect(page.getByRole("heading", { level: 1, name: "Aviso de privacidad" })).toBeVisible();
});

test("login rejects external next destinations", async ({ page }) => {
  let externalRequested = false;
  page.on("request", (request) => {
    try {
      if (new URL(request.url()).hostname === "evil.example") externalRequested = true;
    } catch {
      // Ignore non-URL request targets in the test listener.
    }
  });
  await page.route(
    (url) => url.href === `${BASE_URL}/`,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<!doctype html><html><body>home</body></html>",
      }),
  );
  await page.route("**/api/session", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, mustChangePassword: false }),
    }),
  );

  await page.goto(`/login?next=${encodeURIComponent("//evil.example/steal")}`);
  await submitLogin(page);

  await expect(page).toHaveURL(`${BASE_URL}/`);
  expect(externalRequested).toBe(false);
});

test("mustChangePassword preserves safe next through password change", async ({
  page,
}) => {
  await page.route("**/api/backend/auth/change-password", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true }),
    }),
  );
  await page.route("**/api/session", (route) => {
    const body = route.request().postDataJSON() as { password?: string };
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        mustChangePassword: body.password === "demo1234!",
      }),
    });
  });

  await page.goto(
    `/login?next=${encodeURIComponent("/privacy-policy?from=password-change")}`,
  );
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
  await submitLogin(page);

  await expect(page).toHaveURL(
    `${BASE_URL}/cambiar-password?email=${encodeURIComponent(EMAIL)}&next=${encodeURIComponent("/privacy-policy?from=password-change")}`,
  );
  await page.getByLabel(/^Contraseña actual/).fill("demo1234!");
  await page.getByLabel(/^Contraseña nueva/).fill(CHANGED_VALUE);
  await page.getByLabel(/^Confirmar contraseña/).fill(CHANGED_VALUE);
  await page.getByRole("button", { name: "Guardar contraseña" }).click();

  await expect(page).toHaveURL(`${BASE_URL}/privacy-policy?from=password-change`);
});

test("settings/legal denies non-platform roles", async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
  await page.route("**/api/backend/**", (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname.endsWith("/me")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(ME),
      });
    }
    if (pathname.endsWith("/dashboard/health")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(HEALTH),
      });
    }
    if (pathname.endsWith("/platform/legal")) {
      return route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ error: "forbidden" }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true }),
    });
  });

  await page.goto("/settings/legal");
  await expect(page.getByRole("heading", { name: "Contenido legal" })).toBeVisible();
  await expect(
    page.getByRole("alert").filter({ hasText: "Tu cuenta no tiene permiso" }),
  ).toContainText("Tu cuenta no tiene permiso para editar el contenido legal.");
  const shellNav = page.getByRole("navigation", { name: "Navegación de ajustes" });
  await expect(shellNav.getByRole("link")).toHaveCount(1);
  await expect(shellNav.getByRole("link", { name: "Contenido legal" })).toHaveCount(0);
});
