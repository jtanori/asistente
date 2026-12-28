import { mkdirSync } from "node:fs";
import path from "node:path";
import { test, type Page } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-21T12:00:00.000Z";

const me = {
  user: {
    id: "user-demo",
    email: "owner@demo.local",
    fullName: "Dueño Demo",
    role: "owner",
    platformRole: null,
    tenantId: "tenant-demo",
    tenantName: "Casa Pelícano",
  },
};

const summary = {
  openConversations: 3,
  automatedConversations: 2,
  activeHandoffs: 1,
  newLeads: 4,
  failedMessages: 0,
  lastEventAt: NOW,
};

const conversations = {
  conversations: [
    {
      id: "conv-demo",
      owner: "automated",
      status: "open",
      lastMessageAt: NOW,
      contactName: "María López",
      phone: "+5215550000001",
      lastMessage: {
        body: "¿Tienen disponibilidad para el fin de semana?",
        createdAt: NOW,
      },
    },
  ],
};

const detail = {
  conversation: {
    id: "conv-demo",
    owner: "automated",
    status: "open",
    lastMessageAt: NOW,
    createdAt: NOW,
    contactName: "María López",
    phone: "+5215550000001",
  },
  messages: [
    {
      id: "m1",
      sender: "customer",
      direction: "inbound",
      status: "received",
      body: "Hola, ¿tienen disponibilidad para el fin de semana?",
      createdAt: NOW,
    },
    {
      id: "m2",
      sender: "assistant",
      direction: "outbound",
      status: "sent",
      body: "¡Hola! Sí, tenemos disponibilidad. ¿Para cuántas personas?",
      createdAt: NOW,
    },
    {
      id: "m3",
      sender: "staff",
      direction: "outbound",
      status: "sent",
      body: "Te confirmo los detalles por aquí.",
      createdAt: NOW,
    },
  ],
};

const leads = {
  leads: [
    {
      id: "lead-demo",
      status: "new",
      payload: { intent: "quote", guests: 4, dates: "fin de semana" },
      createdAt: NOW,
      contactName: "María López",
      phone: "+5215550000001",
    },
  ],
};

const knowledge = {
  items: [
    {
      id: "kn-1",
      locale: "es",
      category: "Check-in",
      question: "¿A qué hora es el check-in?",
      answer: "El check-in es a partir de las 15:00.",
      status: "published",
      updatedAt: NOW,
    },
  ],
};

const health = {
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

const settings = {
  published: {
    schemaVersion: 1,
    business: { name: "Casa Pelícano" },
    assistant: { enabled: true, autoReplyEnabled: true },
    modules: { leadCapture: true, humanHandoff: true, vacationRental: true },
  },
  publishedVersion: 1,
  draft: null,
  draftVersion: null,
};

function screenshotsDir(): string {
  const configured = process.env.SCREENSHOTS_DIR?.trim();
  return configured
    ? path.resolve(configured)
    : path.resolve(process.cwd(), "../../artifacts/screenshots");
}

async function mockApi(page: Page): Promise<void> {
  await page.route("**/api/backend/**", async (route) => {
    const url = new URL(route.request().url());
    const backendPath = url.pathname.replace(/^\/api\/backend\//, "");
    let payload: unknown;
    if (backendPath === "me") payload = me;
    else if (backendPath === "dashboard/summary") payload = summary;
    else if (backendPath === "dashboard/health") payload = health;
    else if (backendPath === "conversations/conv-demo") payload = detail;
    else if (backendPath === "conversations") payload = conversations;
    else if (backendPath === "leads") payload = leads;
    else if (backendPath === "knowledge") payload = knowledge;
    else if (backendPath === "knowledge-gaps") payload = { gaps: [] };
    else if (backendPath === "settings") payload = settings;
    else {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ error: "not_mocked" }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(payload),
    });
  });
}

test("captura full-page de pantallas públicas y privadas", async ({ browser }) => {
  const outDir = screenshotsDir();
  mkdirSync(outDir, { recursive: true });

  const publicContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const publicPage = await publicContext.newPage();
  for (const [name, route] of [
    ["login", "/login"],
    ["privacy-policy", "/privacy-policy"],
    ["terms", "/terms"],
    ["data-rights", "/data-rights"],
  ] as const) {
    await publicPage.goto(route, { waitUntil: "networkidle" });
    await publicPage.locator("h1").first().waitFor();
    await publicPage.screenshot({
      path: path.join(outDir, `${name}.png`),
      fullPage: true,
    });
  }
  await publicContext.close();

  const appContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await appContext.addCookies([
    { name: "ab_token", value: "screenshot-session", url: BASE_URL },
  ]);
  const appPage = await appContext.newPage();
  await mockApi(appPage);

  for (const [name, route] of [
    ["home", "/"],
    ["inbox", "/inbox"],
    ["leads", "/leads"],
    ["conversation-detail", "/inbox?c=conv-demo"],
    ["assistant-summary", "/asistente"],
    ["knowledge", "/knowledge"],
    ["settings", "/settings"],
    ["assistant-config", "/asistente?tab=configuracion"],
  ] as const) {
    await appPage.goto(route, { waitUntil: "networkidle" });
    if (name === "conversation-detail") {
      await appPage.locator('[data-sender="assistant"]').waitFor();
    } else {
      await appPage.locator("h1").first().waitFor();
    }
    await appPage.screenshot({
      path: path.join(outDir, `${name}.png`),
      fullPage: true,
    });
  }
  await appContext.close();
});
