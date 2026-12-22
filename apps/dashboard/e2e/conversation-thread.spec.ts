import { expect, test } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const CONVERSATION_ID = "conv-e2e";
const CREATED_AT = "2026-12-21T12:00:00.000Z";

const fixture = {
  conversation: {
    id: CONVERSATION_ID,
    owner: "automated",
    status: "open",
    lastMessageAt: CREATED_AT,
    createdAt: CREATED_AT,
    contactName: "Cliente E2E",
    phone: "+5215550000000",
  },
  messages: [
    {
      id: "m-customer",
      sender: "customer",
      direction: "inbound",
      status: "received",
      body: "Hola, ¿tienen disponibilidad?",
      createdAt: CREATED_AT,
    },
    {
      id: "m-assistant",
      sender: "assistant",
      direction: "outbound",
      status: "sent",
      body: "¡Hola! Sí, tenemos disponibilidad.",
      createdAt: CREATED_AT,
    },
    {
      id: "m-staff",
      sender: "staff",
      direction: "outbound",
      status: "sent",
      body: "Te atiende una persona del equipo.",
      createdAt: CREATED_AT,
    },
  ],
};

test("assistant messages are visually distinct from staff messages", async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);

  await page.route(`**/api/backend/conversations/${CONVERSATION_ID}`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(fixture),
    });
  });

  await page.goto(`/conversations/${CONVERSATION_ID}`);

  const customer = page.locator('[data-sender="customer"]');
  const assistant = page.locator('[data-sender="assistant"]');
  const staff = page.locator('[data-sender="staff"]');

  await expect(customer).toHaveCount(1);
  await expect(assistant).toHaveCount(1);
  await expect(staff).toHaveCount(1);

  await expect(customer).toHaveClass(/\bmessage-customer\b/);
  await expect(assistant).toHaveClass(/\bmessage-assistant\b/);
  await expect(staff).toHaveClass(/\bmessage-staff\b/);
  await expect(assistant.locator(".caption")).toContainText("Asistente");

  const assistantStyle = await assistant.locator(".bubble").evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      backgroundColor: style.backgroundColor,
      borderColor: style.borderColor,
    };
  });
  const staffStyle = await staff.locator(".bubble").evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      backgroundColor: style.backgroundColor,
      borderColor: style.borderColor,
    };
  });

  expect(assistantStyle.backgroundColor).not.toBe(staffStyle.backgroundColor);
  expect(assistantStyle.borderColor).not.toBe(staffStyle.borderColor);
});
