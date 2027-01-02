import { expect, test } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-27T12:00:00.000Z";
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

async function routeTokens(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    return {
      acmeCanvas: root.getPropertyValue("--ws-canvas").trim(),
      legacyAccent: root.getPropertyValue("--legacy-accent").trim(),
      bodyFont: getComputedStyle(document.body).fontFamily,
    };
  });
}

test("auth root layout loads ACME theme without legacy globals", async ({ page }) => {
  await page.goto("/login");
  const tokens = await routeTokens(page);
  expect(tokens.acmeCanvas).toBe("#f7f5f2");
  expect(tokens.legacyAccent).toBe("");
  expect(tokens.bodyFont).toContain("Plus Jakarta Sans");
});

test("onboarding root layout loads ACME theme without legacy globals", async ({
  page,
}) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
  await page.route("**/api/backend/**", (route) => {
    const pathname = new URL(route.request().url()).pathname;
    let body: unknown = { ok: true };
    if (pathname.endsWith("/me")) body = ME;
    else if (pathname.endsWith("/dashboard/health")) body = HEALTH;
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

  await page.goto("/onboarding?step=1");
  await expect(page.getByRole("heading", { name: "Puesta en marcha" })).toBeVisible();
  const tokens = await routeTokens(page);
  expect(tokens.acmeCanvas).toBe("#f7f5f2");
  expect(tokens.legacyAccent).toBe("");
  expect(tokens.bodyFont).toContain("Plus Jakarta Sans");
});

test("legal routes load ACME theme without legacy globals", async ({ page }) => {
  await page.goto("/privacy-policy");
  const tokens = await routeTokens(page);
  expect(tokens.acmeCanvas).toBe("#f7f5f2");
  expect(tokens.legacyAccent).toBe("");
  expect(tokens.bodyFont).toContain("Plus Jakarta Sans");
  const linkColor = await page
    .locator('[data-slot="public-pages"] nav a')
    .first()
    .evaluate((element) => getComputedStyle(element).color);
  expect(linkColor).toBe("rgb(107, 97, 88)");
});

test("open-source route loads ACME theme without legacy globals", async ({ page }) => {
  await page.goto("/open-source");
  await expect(page.locator("h1")).toHaveText("Código abierto");
  const tokens = await routeTokens(page);
  expect(tokens.acmeCanvas).toBe("#f7f5f2");
  expect(tokens.legacyAccent).toBe("");
  expect(tokens.bodyFont).toContain("Plus Jakarta Sans");
});

test("public landing route loads ACME theme without legacy globals", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('[data-slot="marketing-landing"]')).toBeVisible();
  const tokens = await routeTokens(page);
  expect(tokens.acmeCanvas).toBe("#f7f5f2");
  expect(tokens.legacyAccent).toBe("");
  expect(tokens.bodyFont).toContain("Plus Jakarta Sans");
});

test("home root route loads ACME theme without legacy globals", async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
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

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
  const tokens = await routeTokens(page);
  expect(tokens.acmeCanvas).toBe("#f7f5f2");
  expect(tokens.legacyAccent).toBe("");
  expect(tokens.bodyFont).toContain("Plus Jakarta Sans");
});

test("inbox route loads ACME theme without legacy globals", async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
  await page.route("**/api/backend/**", (route) => {
    const pathname = new URL(route.request().url()).pathname;
    let body: unknown = { ok: true };
    if (pathname.endsWith("/me")) body = ME;
    else if (pathname.endsWith("/dashboard/health")) body = HEALTH;
    else if (pathname.endsWith("/dashboard/summary")) body = SUMMARY;
    else if (pathname.endsWith("/conversations")) body = { conversations: [] };
    else if (pathname.endsWith("/leads")) body = { leads: [] };
    else if (pathname.endsWith("/settings")) {
      body = {
        published: null,
        publishedVersion: null,
        draft: null,
        draftVersion: null,
      };
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });

  await page.goto("/inbox");
  await expect(page.getByRole("heading", { name: "Bandeja" })).toBeVisible();
  const tokens = await routeTokens(page);
  expect(tokens.acmeCanvas).toBe("#f7f5f2");
  expect(tokens.legacyAccent).toBe("");
  expect(tokens.bodyFont).toContain("Plus Jakarta Sans");
});

test("settings route loads ACME theme without legacy globals", async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
  await page.route("**/api/backend/**", (route) => {
    const pathname = new URL(route.request().url()).pathname;
    let body: unknown = { ok: true };
    if (pathname.endsWith("/me")) body = { user: { ...ME.user, platformRole: "admin" } };
    else if (pathname.endsWith("/dashboard/health")) body = HEALTH;
    else if (pathname.endsWith("/dashboard/summary")) body = SUMMARY;
    else if (pathname.endsWith("/settings")) {
      body = {
        published: null,
        publishedVersion: null,
        draft: null,
        draftVersion: null,
      };
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });

  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Sistema" })).toBeVisible();
  const tokens = await routeTokens(page);
  expect(tokens.acmeCanvas).toBe("#f7f5f2");
  expect(tokens.legacyAccent).toBe("");
  expect(tokens.bodyFont).toContain("Plus Jakarta Sans");
  await expect(
    page.getByRole("navigation", { name: "Secciones", exact: true }),
  ).toBeVisible();
});

test("knowledge route loads ACME theme without legacy globals", async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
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
    else if (pathname.endsWith("/knowledge-gaps")) body = { gaps: [] };
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });

  await page.goto("/knowledge");
  await expect(page.getByRole("heading", { name: "Preguntas" })).toBeVisible();
  const tokens = await routeTokens(page);
  expect(tokens.acmeCanvas).toBe("#f7f5f2");
  expect(tokens.legacyAccent).toBe("");
  expect(tokens.bodyFont).toContain("Plus Jakarta Sans");
});

test("settings legal route loads ACME theme without legacy globals", async ({
  page,
}) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
  await page.route("**/api/backend/**", (route) => {
    const pathname = new URL(route.request().url()).pathname;
    let body: unknown = { ok: true };
    if (pathname.endsWith("/me")) {
      body = { user: { ...ME.user, platformRole: "admin" } };
    } else if (pathname.endsWith("/dashboard/health")) {
      body = HEALTH;
    } else if (pathname.endsWith("/platform/legal")) {
      body = {
        platformRole: "admin",
        content: null,
        status: "draft",
        approvalMode: null,
        approvedAt: null,
        analysis: { unknown: [], unresolved: [], missingDocuments: [] },
      };
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });

  await page.goto("/settings/legal");
  await expect(page.getByRole("heading", { name: "Contenido legal" })).toBeVisible();
  const tokens = await routeTokens(page);
  expect(tokens.acmeCanvas).toBe("#f7f5f2");
  expect(tokens.legacyAccent).toBe("");
  expect(tokens.bodyFont).toContain("Plus Jakarta Sans");
  const shellNav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await expect(shellNav.getByRole("link", { name: "Legal", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("leads route loads ACME theme without legacy globals", async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
  await page.route("**/api/backend/**", (route) => {
    const pathname = new URL(route.request().url()).pathname;
    let body: unknown = { ok: true };
    if (pathname.endsWith("/me")) body = ME;
    else if (pathname.endsWith("/dashboard/health")) body = HEALTH;
    else if (pathname.endsWith("/dashboard/summary")) body = SUMMARY;
    else if (pathname.endsWith("/conversations")) body = { conversations: [] };
    else if (pathname.endsWith("/leads")) body = { leads: [] };
    else if (pathname.endsWith("/settings")) {
      body = {
        published: null,
        publishedVersion: null,
        draft: null,
        draftVersion: null,
      };
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });

  await page.goto("/leads");
  await expect(page.getByRole("heading", { name: "Clientes" })).toBeVisible();
  const tokens = await routeTokens(page);
  expect(tokens.acmeCanvas).toBe("#f7f5f2");
  expect(tokens.legacyAccent).toBe("");
  expect(tokens.bodyFont).toContain("Plus Jakarta Sans");
});
