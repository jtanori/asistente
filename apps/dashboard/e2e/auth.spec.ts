import { expect, test } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const EMAIL = "owner@demo.local";
const LOGIN_PASSWORD = "demo1234!";
const UPDATED_CREDENTIAL = "nueva-contrasena-123";

test("login starts empty with placeholders and blocks empty submit without calling the API", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/session", (route) => {
    calls += 1;
    return route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
  });
  await page.goto("/login");

  const email = page.getByLabel("Correo");
  const password = page.getByLabel(/^Contraseña\b/);
  await expect(email).toHaveValue("");
  await expect(password).toHaveValue("");
  await expect(email).toHaveAttribute("placeholder", "tu@negocio.com");
  await expect(password).toHaveAttribute("placeholder", "••••••••");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  expect(calls).toBe(0);
});

test("login preserves pending/error states, visibility toggle, and legal links", async ({
  page,
}) => {
  const responses = [401, 429, 500];
  await page.route("**/api/session", async (route) => {
    const status = responses.shift() ?? 401;
    await new Promise((resolve) => setTimeout(resolve, 120));
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(
        status === 429
          ? { error: "rate_limited" }
          : status >= 500
            ? { error: "upstream_unavailable" }
            : { error: "invalid_credentials" },
      ),
    });
  });

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
  const emailInput = page.getByLabel("Correo");
  const passwordField = page.getByLabel(/^Contraseña\b/);
  await expect(emailInput).toHaveValue("");
  await expect(passwordField).toHaveValue("");
  await expect(emailInput).toHaveAttribute("placeholder", "tu@negocio.com");
  await expect(passwordField).toHaveAttribute("placeholder", "••••••••");
  await expect(page.getByRole("link", { name: "Privacidad" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Términos" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Tus derechos" })).toBeVisible();

  await emailInput.fill(EMAIL);
  await passwordField.fill(LOGIN_PASSWORD);
  const passwordInput = passwordField;
  const showPassword = page.getByRole("button", { name: "Mostrar contraseña" });
  await showPassword.click();
  await expect(passwordInput).toHaveAttribute("type", "text");
  await expect(page.getByRole("button", { name: "Ocultar contraseña" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  const submit = page.getByRole("button", { name: "Iniciar sesión" });
  await submit.click();
  await expect(submit).toHaveAttribute("aria-busy", "true");
  await expect(page.getByRole("alert").filter({ hasText: "No pudimos continuar" })).toContainText(
    "No coincide el correo o la contraseña.",
  );

  await submit.click();
  await expect(page.getByRole("alert").filter({ hasText: "No pudimos continuar" })).toContainText(
    "Demasiados intentos. Espera un minuto e inténtalo de nuevo.",
  );

  await submit.click();
  await expect(page.getByRole("alert").filter({ hasText: "No pudimos continuar" })).toContainText(
    "No se pudo conectar con el servidor.",
  );
});

test("login sends mustChangePassword users to the email-prefilled password page", async ({
  page,
}) => {
  await page.route("**/api/session", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, mustChangePassword: true }),
    }),
  );

  await page.goto("/login");
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
  await page.getByLabel("Correo").fill(EMAIL);
  await page.getByLabel(/^Contraseña\b/).fill(LOGIN_PASSWORD);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(
    `${BASE_URL}/cambiar-password?email=${encodeURIComponent(EMAIL)}`,
  );
  await expect(page.getByRole("heading", { name: "Cambiar contraseña" })).toBeVisible();
  await expect(page.getByLabel(/^Correo\b/)).toHaveValue(EMAIL);
});

test("change password blocks mismatched confirmation without calling the API", async ({
  page,
}) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
  let apiCalls = 0;
  await page.route("**/api/backend/**", (route) => {
    apiCalls += 1;
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  await page.goto(`/cambiar-password?email=${encodeURIComponent(EMAIL)}`);
  await expect(page.getByLabel("Correo")).toHaveAttribute("placeholder", "tu@negocio.com");
  await expect(page.getByLabel(/^Contraseña actual/)).toHaveAttribute(
    "placeholder",
    "Tu contraseña actual",
  );
  await expect(page.getByLabel(/^Contraseña nueva/)).toHaveAttribute(
    "placeholder",
    "Mínimo 10 caracteres",
  );
  await expect(page.getByLabel(/^Confirmar contraseña/)).toHaveAttribute(
    "placeholder",
    "Repite la contraseña nueva",
  );
  await page.getByLabel(/^Contraseña actual/).fill(LOGIN_PASSWORD);
  await page.getByLabel(/^Contraseña nueva/).fill(UPDATED_CREDENTIAL);
  await page.getByLabel(/^Confirmar contraseña/).fill("otra-contrasena-123");
  await page.getByRole("button", { name: "Guardar contraseña" }).click();

  await expect(
    page.getByText("La contraseña nueva y su confirmación no coinciden."),
  ).toBeVisible();
  expect(apiCalls).toBe(0);
});

test("change password sends the existing payload, re-authenticates, and navigates home", async ({
  page,
}) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
  const changeRequests: Array<Record<string, unknown>> = [];
  const sessionRequests: Array<Record<string, unknown>> = [];

  await page.route("**/api/backend/**", async (route) => {
    const request = route.request();
    if (new URL(request.url()).pathname.endsWith("/auth/change-password")) {
      changeRequests.push(request.postDataJSON() as Record<string, unknown>);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true }),
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  await page.route("**/api/session", async (route) => {
    sessionRequests.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, mustChangePassword: false }),
    });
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

  await page.goto(`/cambiar-password?email=${encodeURIComponent(EMAIL)}`);
  await page.getByRole("button", { name: "Mostrar contraseña" }).first().click();
  await expect(page.getByRole("button", { name: "Ocultar contraseña" }).first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.getByLabel(/^Contraseña actual/).fill("demo1234!");
  await page.getByLabel(/^Contraseña nueva/).fill(UPDATED_CREDENTIAL);
  await page.getByLabel(/^Confirmar contraseña/).fill(UPDATED_CREDENTIAL);
  await page.getByRole("button", { name: "Guardar contraseña" }).click();

  await expect(page).toHaveURL(`${BASE_URL}/`);
  expect(changeRequests).toEqual([
    { email: EMAIL, currentPassword: "demo1234!", newPassword: UPDATED_CREDENTIAL },
  ]);
  expect(sessionRequests).toEqual([{ email: EMAIL, password: UPDATED_CREDENTIAL }]);
});

test("change password validates new password minimum length client-side", async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
  let apiCalls = 0;
  await page.route("**/api/backend/**", (route) => {
    apiCalls += 1;
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  await page.goto(`/cambiar-password?email=${encodeURIComponent(EMAIL)}`);
  await page.getByLabel(/^Contraseña actual/).fill(LOGIN_PASSWORD);
  await page.getByLabel(/^Contraseña nueva/).fill("short");
  await page.getByLabel(/^Confirmar contraseña/).fill("short");
  await page.getByRole("button", { name: "Guardar contraseña" }).click();

  await expect(
    page.getByText("La contraseña nueva debe tener al menos 10 caracteres."),
  ).toBeVisible();
  expect(apiCalls).toBe(0);
});

test("change password surfaces backend validation issues", async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
  await page.route("**/api/backend/auth/change-password", (route) =>
    route.fulfill({
      status: 422,
      contentType: "application/json",
      body: JSON.stringify({
        error: "validation_failed",
        issues: [{ path: "newPassword", message: "la contraseña debe tener al menos 10 caracteres" }],
      }),
    }),
  );

  await page.goto(`/cambiar-password?email=${encodeURIComponent(EMAIL)}`);
  await page.getByLabel(/^Contraseña actual/).fill(LOGIN_PASSWORD);
  await page.getByLabel(/^Contraseña nueva/).fill(UPDATED_CREDENTIAL);
  await page.getByLabel(/^Confirmar contraseña/).fill(UPDATED_CREDENTIAL);
  await page.getByRole("button", { name: "Guardar contraseña" }).click();

  await expect(page.getByRole("alert").filter({ hasText: "No pudimos continuar" })).toContainText(
    "la contraseña debe tener al menos 10 caracteres",
  );
  await expect(page.getByRole("button", { name: "Guardar contraseña" })).toBeEnabled();
});

test("legal navigation from login keeps ACME theme tokens", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Privacidad" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/privacy-policy`);
  await expect(page.locator("h1")).toHaveText("Aviso de privacidad");

  const tokens = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    return {
      acmeCanvas: root.getPropertyValue("--ws-canvas").trim(),
      legacyAccent: root.getPropertyValue("--legacy-accent").trim(),
    };
  });
  expect(tokens.acmeCanvas).toBe("#f7f8f4");
  expect(tokens.legacyAccent).toBe("");
  const legalLinkColor = await page
    .locator('[data-slot="public-pages"] nav a')
    .first()
    .evaluate((element) => getComputedStyle(element).color);
  expect(legalLinkColor).toBe("rgb(98, 102, 111)");
});
