import { expect, test, type Page } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-23T12:00:00.000Z";

const ME = {
  user: {
    id: "user-1",
    email: "owner@demo.local",
    fullName: "Dueño Demo",
    role: "owner",
    platformRole: "admin",
    tenantId: "tenant-1",
    tenantName: "Casa Prueba",
    tenantTimezone: "America/Hermosillo",
  },
};

const ACTIVE_HEALTH = {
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
  openConversations: 3,
  automatedConversations: 2,
  activeHandoffs: 1,
  newLeads: 4,
  failedMessages: 0,
  lastEventAt: NOW,
};

function fullConfig(name = "Casa Prueba") {
  return {
    schemaVersion: 1,
    retentionDays: 90,
    business: {
      name,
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

async function mockApi(page: Page): Promise<void> {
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
    if (path === "dashboard/health") return json(200, ACTIVE_HEALTH);
    if (path === "dashboard/summary") return json(200, SUMMARY);
    if (path === "settings" && method === "GET") {
      return json(200, {
        published: fullConfig(),
        publishedVersion: 1,
        draft: null,
        draftVersion: null,
      });
    }
    if (path === "settings/draft" && method === "PUT") {
      return json(200, { ok: true, version: 1 });
    }
    if (path === "settings/publish" && method === "POST") {
      return json(200, { ok: true, version: 2 });
    }
    if (path === "knowledge" && method === "GET") {
      return json(200, {
        items: [
          {
            id: "kn-1",
            locale: "es",
            category: "Check-in",
            question: "¿A qué hora es el check-in?",
            answer: "A las 15:00",
            status: "published",
            updatedAt: NOW,
          },
        ],
      });
    }
    if (path === "knowledge-gaps" && method === "GET") {
      return json(200, { gaps: [] });
    }
    if (path === "conversations" && method === "GET") {
      return json(200, {
        conversations: [
          {
            id: "conv-1",
            owner: "handoff_requested",
            status: "open",
            lastMessageAt: NOW,
            contactName: "María López",
            phone: "+5215550000001",
            lastMessage: { body: "Hola", createdAt: NOW },
          },
        ],
      });
    }
    if (path === "conversations/conv-1" && method === "GET") {
      return json(200, {
        conversation: {
          id: "conv-1",
          owner: "handoff_requested",
          status: "open",
          lastMessageAt: NOW,
          createdAt: NOW,
          contactName: "María López",
          phone: "+5215550000001",
        },
        messages: [
          {
            id: "m-1",
            sender: "customer",
            direction: "inbound",
            status: "received",
            body: "Hola",
            createdAt: NOW,
          },
        ],
      });
    }
    if (path === "leads" && method === "GET") {
      return json(200, {
        leads: [
          {
            id: "lead-1",
            status: "new",
            payload: { intent: "booking_request", partySize: 4 },
            createdAt: NOW,
            contactName: "María López",
            phone: "+5215550000001",
          },
        ],
      });
    }
    if (path === "platform/legal" && method === "GET") {
      return json(200, {
        platformRole: "admin",
        content: {
          settings: {},
          documents: {
            "privacy-policy": { es: "# Privacidad", en: "# Privacy" },
          },
        },
        status: "approved",
        approvalMode: "legal_review",
        approvedAt: NOW,
        analysis: { unknown: [], unresolved: [], missingDocuments: [] },
      });
    }

    return json(200, { ok: true });
  });
}

async function setLocale(page: Page, locale: "es" | "en"): Promise<void> {
  await page.addInitScript((value) => {
    window.localStorage.setItem("ab.ui.locale.v1", value);
  }, locale);
}

async function authenticate(page: Page): Promise<void> {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
}

test("defaults to Spanish, switches to English, persists and keeps unsaved forms", async ({
  page,
}) => {
  await authenticate(page);
  await mockApi(page);
  await page.goto("/settings");

  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("heading", { name: "Sistema" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cuenta", exact: true })).toBeVisible();
  await page.getByLabel("Nombre del negocio").fill("Casa Bilingüe");

  const languageGroup = page.getByRole("group", { name: "Idioma", exact: true });
  await expect(languageGroup).toBeVisible();
  await languageGroup.getByRole("button", { name: "English" }).click();

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "System" })).toBeVisible();
  await expect(page.getByLabel("Business name")).toHaveValue("Casa Bilingüe");
  await expect(page.getByRole("button", { name: "Account", exact: true })).toBeVisible();

  await page
    .getByRole("navigation", { name: "Sections", exact: true })
    .getByRole("button", { name: "Assistant" })
    .click();
  await page
    .getByRole("navigation", { name: "Sections", exact: true })
    .getByRole("link", { name: "Personality" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Unsaved changes" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/settings`);
  await expect(page.getByLabel("Business name")).toHaveValue("Casa Bilingüe");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "System" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Account", exact: true })).toBeVisible();

  const englishLanguageGroup = page.getByRole("group", { name: "Language", exact: true });
  await englishLanguageGroup.getByRole("button", { name: "Español" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("heading", { name: "Sistema" })).toBeVisible();
});

test("English UI covers inbox, assistant, onboarding, legal editor and public pages", async ({
  page,
}) => {
  await setLocale(page, "en");
  await authenticate(page);
  await mockApi(page);
  await page.goto("/inbox");

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
  await expect(page.getByRole("button", { name: "All" })).toBeVisible();
  await page.getByRole("button", { name: /María López/ }).click();
  await expect(page.getByRole("heading", { name: "María López" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Take over conversation" }),
  ).toBeVisible();
  await expect(page.locator("[data-context-toggle]")).toHaveText("Context");
  await page
    .getByRole("complementary", { name: "Context" })
    .getByRole("link", { name: "View leads" })
    .click();
  await expect(page).toHaveURL(`${BASE_URL}/leads`);
  await expect(page.getByRole("heading", { name: "Leads" })).toBeVisible();

  await page
    .getByRole("navigation", { name: "Sections", exact: true })
    .getByRole("button", { name: "Assistant" })
    .click();
  await page
    .getByRole("navigation", { name: "Sections", exact: true })
    .getByRole("link", { name: "Personality" })
    .click();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=personalidad`);
  await expect(page.getByRole("heading", { name: "Personality" })).toBeVisible();
  await expect(page.getByRole("tablist")).toHaveCount(0);
  await expect(
    page
      .getByRole("navigation", { name: "Sections", exact: true })
      .getByRole("link", { name: "Personality" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.getByLabel("Tone")).toBeVisible();
  await page.goto("/knowledge");
  await expect(page).toHaveURL(`${BASE_URL}/knowledge`);
  await expect(page.getByRole("heading", { name: "Questions" })).toBeVisible();
  await expect(page.getByRole("tablist")).toHaveCount(0);
  const knowledgeNav = page.getByRole("navigation", { name: "Sections", exact: true });
  await expect(knowledgeNav.getByRole("link", { name: "Questions" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(
    knowledgeNav.getByRole("link", { name: "Information and policies" }),
  ).toBeVisible();
  await expect(page.getByLabel("Category")).toBeVisible();
  await expect(page.getByLabel("Question", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Approved answer")).toBeVisible();
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/settings#cuenta`);
  await expect(page.getByRole("heading", { name: "System" })).toBeVisible();
  await expect(page.getByLabel("Business name")).toHaveValue("Casa Prueba");
  await page.getByLabel("Business name").fill("Casa Prueba EN");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status")).toContainText("Draft saved");
  await page
    .getByRole("navigation", { name: "Sections", exact: true })
    .getByRole("button", { name: "Assistant" })
    .click();
  await page
    .getByRole("navigation", { name: "Sections", exact: true })
    .getByRole("link", { name: "Personality" })
    .click();
  await expect(page).toHaveURL(`${BASE_URL}/assistant?tab=personalidad`);
  await expect(page.getByRole("heading", { name: "Personality" })).toBeVisible();
  await page.getByRole("button", { name: "Test assistant" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Test assistant" })).toBeVisible();
  await expect(page.getByLabel("Test question")).toBeVisible();

  await page.goto("/help");
  await expect(page.getByRole("heading", { name: "Help" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open Assistant" })).toBeVisible();

  await page.goto("/onboarding?step=1");
  await expect(page.getByRole("heading", { name: "Setup" })).toBeVisible();
  await expect(page.getByText("Step 1 of 7")).toBeVisible();
  await expect(page.getByLabel("Business name")).toBeVisible();
  await expect(page.getByRole("button", { name: "Next" })).toBeVisible();

  await page.goto("/settings/legal");
  await expect(page.getByRole("heading", { name: "Legal content" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Privacy", exact: true })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Terms", exact: true })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Your rights", exact: true })).toBeVisible();
  await expect(page.getByLabel("Full legal entity name")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save" })).toBeVisible();

  await page.goto("/privacy-policy");
  await expect(page.locator("h1")).toHaveText("Privacy notice");
  await expect(page.locator('[data-slot="public-pages"]')).not.toContainText(
    "requires legal review",
  );
  const legalNav = page.getByRole("navigation", { name: "Public pages" });
  await expect(legalNav.getByRole("link", { name: "Privacy" })).toBeVisible();
  await expect(legalNav.getByRole("link", { name: "Your rights" })).toBeVisible();

  await page.context().clearCookies();
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel(/^Password\b/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Terms" })).toBeVisible();
});

test("English mobile layout does not overflow horizontally", async ({ page }) => {
  await setLocale(page, "en");
  await authenticate(page);
  await mockApi(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/inbox");
  await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(page.getByText(/Hi, Dueño Demo/)).toBeVisible();
  const homeNoOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(homeNoOverflow).toBe(true);
});
