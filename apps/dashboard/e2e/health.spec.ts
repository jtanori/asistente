import { expect, test, type Page } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-23T12:00:00.000Z";

const OPERATIONAL = {
  checkedAt: NOW,
  status: "operational",
  reasons: [],
  database: { ok: true },
  whatsapp: { configured: true, active: true },
  llm: { mode: "live" },
  pending: { handoffs: 0, humanOwned: 0 },
  lastSuccessAt: null,
  lastFailureAt: null,
  lastAlert: null,
};

const ATTENTION = {
  checkedAt: NOW,
  status: "attention",
  reasons: ["recent_failure", "pending_handoffs"],
  database: { ok: true },
  whatsapp: { configured: true, active: true },
  llm: { mode: "live" },
  pending: { handoffs: 2, humanOwned: 1 },
  lastSuccessAt: NOW,
  lastFailureAt: NOW,
  lastAlert: {
    reason: "send_failed",
    errorCode: "400:131030",
    action: "Revisa la lista de destinatarios permitidos en Meta.",
    occurredAt: NOW,
  },
};

const DISCONNECTED = {
  checkedAt: NOW,
  status: "disconnected",
  reasons: ["channel_inactive"],
  database: { ok: true },
  whatsapp: { configured: true, active: false },
  llm: { mode: "live" },
  pending: { handoffs: 0, humanOwned: 0 },
  lastSuccessAt: null,
  lastFailureAt: null,
  lastAlert: null,
};

interface HealthMockState {
  health: typeof OPERATIONAL | typeof ATTENTION | typeof DISCONNECTED;
  healthErrorRemaining: number;
}

const me = {
  user: {
    id: "user-1",
    email: "owner@demo.local",
    fullName: "Dueño Demo",
    role: "owner",
    platformRole: null,
    tenantId: "tenant-1",
    tenantName: "Casa Prueba",
  },
};

const summary = {
  openConversations: 2,
  automatedConversations: 1,
  activeHandoffs: 1,
  newLeads: 0,
  failedMessages: 1,
  lastEventAt: NOW,
};

async function mockApi(page: Page, state: HealthMockState): Promise<void> {
  await page.route("**/api/backend/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/api\/backend\//, "");

    if (path === "me") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(me),
      });
      return;
    }

    if (path === "dashboard/summary") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(summary),
      });
      return;
    }

    if (path === "settings") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          published: null,
          publishedVersion: null,
          draft: null,
          draftVersion: null,
        }),
      });
      return;
    }

    if (path === "knowledge") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [] }),
      });
      return;
    }

    if (path === "dashboard/health") {
      if (state.healthErrorRemaining > 0) {
        state.healthErrorRemaining -= 1;
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "health_unavailable", checkedAt: NOW }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state.health),
      });
      return;
    }

    await route.fulfill({
      status: 404,
      contentType: "application/json",
      body: JSON.stringify({ error: "not_mocked", path }),
    });
  });
}

test.beforeEach(async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
});

test("shows operational indicator and health summary card", async ({ page }) => {
  const state: HealthMockState = { health: OPERATIONAL, healthErrorRemaining: 0 };
  await mockApi(page, state);
  await page.goto("/knowledge");

  const indicator = page.getByRole("link", { name: /Asistente activo/ });
  await expect(indicator).toBeVisible();
  await expect(indicator).toHaveAttribute("href", "/#salud");

  await page.goto("/");
  const card = page.locator("#salud");
  await expect(card.getByRole("heading", { name: "Salud de conexión" })).toBeVisible();
  await expect(card.getByText("Operativo", { exact: true })).toBeVisible();
  await expect(card.getByText("Configurado y activo")).toBeVisible();
  await expect(card.getByText("En línea")).toBeVisible();
  await expect(card.getByText("Sin mensajes recientes")).toBeVisible();
  await expect(card.getByText("Sin fallos registrados")).toBeVisible();
  await expect(page.locator('[data-slot="home-health-alert"]')).toHaveCount(0);
  const awaiting = card.getByRole("link", { name: "0 esperando atención" });
  await expect(awaiting).toHaveAttribute("href", "/inbox?owner=handoff_requested");
  const attended = card.getByRole("link", { name: "0 atendidas por una persona" });
  await expect(attended).toHaveAttribute("href", "/inbox?owner=human_owned");
});

test("shows attention reasons, action and pending counts", async ({ page }) => {
  const state: HealthMockState = { health: ATTENTION, healthErrorRemaining: 0 };
  await mockApi(page, state);
  await page.goto("/");

  const alert = page.locator('[data-slot="home-health-alert"]');
  await expect(alert).toBeVisible();
  await expect(alert).toContainText("Requiere atención");
  await expect(alert).toContainText(
    /Hubo un fallo de envío en las últimas 24 h\. Revisa la lista/,
  );
  await expect(alert).toContainText("Hay conversaciones esperando atención humana.");

  const card = page.locator("#salud");
  await expect(card.getByText("Requiere atención", { exact: true })).toBeVisible();
  await expect(card.getByRole("link", { name: "2 esperando atención" })).toBeVisible();
  await expect(card.getByRole("link", { name: "1 atendidas por una persona" })).toBeVisible();
});

test("shows disconnected state for an inactive channel", async ({ page }) => {
  const state: HealthMockState = { health: DISCONNECTED, healthErrorRemaining: 0 };
  await mockApi(page, state);
  await page.goto("/");

  const alert = page.locator('[data-slot="home-health-alert"]');
  await expect(alert).toContainText("Sin conexión");
  await expect(alert).toContainText(
    "WhatsApp no está conectado; el canal está inactivo.",
  );
  const card = page.locator("#salud");
  await expect(card.getByText("Sin conexión", { exact: true })).toBeVisible();
  await expect(card.getByText("Inactivo", { exact: true })).toBeVisible();
});

test("degrades to unknown on 503 and retries from the health card", async ({ page }) => {
  const state: HealthMockState = {
    health: OPERATIONAL,
    healthErrorRemaining: 1,
  };
  await mockApi(page, state);
  await page.goto("/");

  const card = page.locator("#salud");
  await expect(
    card.getByRole("alert").filter({ hasText: "No se pudo verificar la salud del asistente" }),
  ).toBeVisible();
  await card.getByRole("button", { name: "Reintentar" }).click();
  await expect(card.getByText("Configurado y activo")).toBeVisible();
  await expect(card.getByText("Operativo", { exact: true })).toBeVisible();
});

test("health indicator and card are usable on mobile without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const state: HealthMockState = { health: OPERATIONAL, healthErrorRemaining: 0 };
  await mockApi(page, state);
  await page.goto("/knowledge");
  await expect(page.getByRole("link", { name: /Asistente activo/ })).toBeVisible();
  const knowledgeNoOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(knowledgeNoOverflow).toBe(true);

  await page.goto("/");
  await expect(page.locator("#salud")).toBeVisible();
  const homeNoOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(homeNoOverflow).toBe(true);
});
