import { expect, test, type Page } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const MOCK_API_BASE = `http://127.0.0.1:${process.env.E2E_MOCK_API_PORT ?? "3311"}`;
const NOW = "2026-12-23T12:00:00.000Z";

const ME = {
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

function publishedConfig() {
  return {
    schemaVersion: 1,
    retentionDays: 90,
    business: {
      name: "Casa Prueba",
      timezone: "America/Hermosillo",
      languages: ["es", "en"],
      defaultLanguage: "es",
    },
    assistant: {
      enabled: true,
      tone: "friendly",
      fallback: "polite_decline",
      autoReplyEnabled: true,
      maxReplyLength: 900,
    },
    modules: {
      faq: true,
      leadCapture: true,
      humanHandoff: false,
      vacationRental: false,
      tours: false,
      restaurant: false,
    },
    lead: { requiredFields: ["name", "service", "date", "partySize"] },
    handoff: { enabled: false, businessHoursOnly: false },
    notifications: {},
  };
}

interface GateState {
  complete: boolean;
  settings: {
    published: Record<string, unknown> | null;
    publishedVersion: number | null;
    draft: Record<string, unknown> | null;
    draftVersion: number | null;
  };
}

async function mockBackend(
  page: Page,
  state: GateState,
  onUnlock?: () => Promise<void>,
): Promise<void> {
  await page.route("**/api/backend/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/backend\//, "");
    const method = request.method();
    const json = async (status: number, body: unknown) => {
      await route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    };

    if (path === "me") return json(200, ME);
    if (path === "dashboard/health") return json(200, HEALTH);
    if (path === "dashboard/summary") return json(200, SUMMARY);
    if (path === "settings" && method === "GET") return json(200, state.settings);
    if (path === "knowledge" && method === "GET") return json(200, { items: [] });
    if (path === "onboarding/status" && method === "GET") {
      return json(200, { complete: state.complete });
    }
    if (path === "onboarding/complete" && method === "POST") {
      if (state.settings.published === null) {
        return json(409, { error: "onboarding_incomplete" });
      }
      state.complete = true;
      await onUnlock?.();
      return json(200, { ok: true, complete: true });
    }
    if (path === "conversations" && method === "GET") {
      return json(200, { conversations: [] });
    }
    if (path === "catalog" && method === "GET") return json(200, { items: [] });
    if (path === "leads" && method === "GET") return json(200, { leads: [] });

    await json(404, { error: "not_mocked", path });
  });
}

function lockedToken(prefix: string): string {
  return `${prefix}-locked-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

test("locked tenant sees onboarding at / and other auth pages redirect to /", async ({
  page,
}) => {
  const token = lockedToken("gate-nav");
  await page.context().addCookies([{ name: "ab_token", value: token, url: BASE_URL }]);
  await mockBackend(page, {
    complete: false,
    settings: {
      published: null,
      publishedVersion: null,
      draft: null,
      draftVersion: null,
    },
  });

  await page.goto("/");
  await expect(page).toHaveURL(`${BASE_URL}/`);
  await expect(page.getByRole("heading", { name: "Puesta en marcha" })).toBeVisible();
  await expect(page.getByText("Paso 1 de 7")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Bandeja" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Salir", exact: true }),
  ).toBeVisible();

  await page.goto("/?step=4");
  await expect(page).toHaveURL(`${BASE_URL}/?step=4`);
  await expect(page.getByText("Paso 4 de 7")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Revisa lo que sabe" })).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Pasos de puesta en marcha" });
  await nav.getByRole("button", { name: /Tu negocio/ }).click();
  await expect(page).toHaveURL(`${BASE_URL}/?step=1`);
  await expect(page.getByText("Paso 1 de 7")).toBeVisible();

  for (const path of [
    "/assistant",
    "/settings/legal",
    "/onboarding?step=4",
  ]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(`${BASE_URL}/`);
    await expect(
      page.getByRole("heading", { name: "Puesta en marcha" }),
      path,
    ).toBeVisible();
  }

  await page.goto("/settings");
  await expect(page).toHaveURL(`${BASE_URL}/settings`);
  await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible();
  await expect(page.getByLabel("URL del webhook de traspaso")).toBeVisible();

  await page.goto("/help");
  await expect(page).toHaveURL(`${BASE_URL}/help`);
  await expect(page.getByRole("heading", { name: "Ayuda" })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Secciones de ayuda" }),
  ).toBeVisible();

  await page.goto("/catalog");
  await expect(page).toHaveURL(`${BASE_URL}/catalog`);
  await expect(page.getByRole("heading", { name: "Catálogo" })).toBeVisible();

  await page.goto("/cambiar-password?email=owner%40demo.local");
  await expect(page).toHaveURL(/\/cambiar-password/);
  await expect(
    page.getByRole("heading", { name: "Cambiar contraseña" }),
  ).toBeVisible();

  await page.goto("/privacy-policy");
  await expect(page).toHaveURL(`${BASE_URL}/privacy-policy`);
  await expect(page.locator("h1")).toHaveText("Aviso de privacidad");
});

test("completing onboarding lifts the gate and serves the app at /", async ({
  page,
}) => {
  const token = lockedToken("gate-complete");
  await page.context().addCookies([{ name: "ab_token", value: token, url: BASE_URL }]);
  const state: GateState = {
    complete: false,
    settings: {
      published: publishedConfig(),
      publishedVersion: 1,
      draft: null,
      draftVersion: null,
    },
  };
  await mockBackend(page, state, async () => {
    await fetch(
      `${MOCK_API_BASE}/__control/unlock?token=${encodeURIComponent(token)}`,
      { method: "POST" },
    );
  });

  await page.goto("/?step=7");
  await expect(page).toHaveURL(`${BASE_URL}/?step=7`);
  await expect(
    page.getByRole("heading", { name: "Revisa, conecta y publica" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Completar puesta en marcha" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Puesta en marcha completada." }),
  ).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Pasos de puesta en marcha" });
  await nav.getByRole("button", { name: /Pruébalo/ }).click();
  await expect(page).toHaveURL(`${BASE_URL}/onboarding?step=6`);
  await expect(page.getByText("Paso 6 de 7")).toBeVisible();
  await nav
    .getByRole("button", { name: /Revisa, conecta y publica/ })
    .click();
  await expect(page).toHaveURL(`${BASE_URL}/onboarding?step=7`);
  await page.getByRole("link", { name: "Ir a la Bandeja" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/inbox`);
  await expect(page.getByRole("heading", { name: "Bandeja" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Puesta en marcha" }),
  ).toHaveCount(0);

  await page.goto("/");
  await expect(page).toHaveURL(`${BASE_URL}/`);
  await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();

  await page.goto("/onboarding?step=1");
  await expect(page).toHaveURL(`${BASE_URL}/onboarding?step=1`);
  await expect(page.getByRole("heading", { name: "Puesta en marcha" })).toBeVisible();
});
