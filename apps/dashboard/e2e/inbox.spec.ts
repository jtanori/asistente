import { expect, test, type Page } from "@playwright/test";
import { selectRadixOption } from "./select-helpers";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-21T12:00:00.000Z";
const OPERATIONAL_HEALTH = {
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

interface MockState {
  meStatus?: number;
  me?: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    platformRole: "admin" | "legal" | null;
    tenantId: string;
    tenantName: string;
  };
  conversations: Array<{
    id: string;
    owner: "automated" | "handoff_requested" | "human_owned";
    status: string;
    lastMessageAt: string;
    contactName: string;
    phone: string;
    lastMessage: { body: string; createdAt: string };
  }>;
  details: Record<
    string,
    {
      conversation: {
        id: string;
        owner: "automated" | "handoff_requested" | "human_owned";
        status: string;
        lastMessageAt: string;
        createdAt: string;
        contactName: string;
        phone: string;
      };
      messages: Array<{
        id: string;
        sender: string;
        direction: string;
        status: string;
        body: string;
        createdAt: string;
      }>;
    }
  >;
  leads: Array<{
    id: string;
    status: string;
    payload: Record<string, unknown>;
    createdAt: string;
    contactName: string;
    phone: string;
    complete?: boolean;
    statusHistory?: Array<Record<string, unknown>>;
    reservation?: {
      name: string | null;
      date: string | null;
      time: string | null;
      partySize: number | null;
      service: string | null;
      area: string | null;
      notes: string | null;
      proposedTime: string | null;
      complete: boolean;
    };
  }>;
  lastConversationsUrl?: string;
  lastLeadPatch?: { id: string; body: unknown };
  leadPatchRequests?: Array<{ id: string; body: unknown }>;
  leadPatchDelayMs?: number;
  leadPatchFailRemaining?: number;
  lastMessagePost?: { id: string; body: unknown };
  lastTakeover?: string;
  sendStatus?: number;
  leadsFailRemaining?: number;
  conversationsFailRemaining?: number;
  conversationsDelayMs?: number;
  leadsDelayMs?: number;
}

function initialState(): MockState {
  return {
    meStatus: 200,
    me: {
      id: "user-1",
      email: "owner@demo.local",
      fullName: "Dueño Demo",
      role: "owner",
      platformRole: "admin",
      tenantId: "tenant-1",
      tenantName: "Casa Prueba",
    },
    conversations: [
      {
        id: "conv-1",
        owner: "handoff_requested",
        status: "open",
        lastMessageAt: NOW,
        contactName: "María López",
        phone: "+5215550000001",
        lastMessage: { body: "¿Tienen disponibilidad para el fin de semana?", createdAt: NOW },
      },
      {
        id: "conv-2",
        owner: "automated",
        status: "open",
        lastMessageAt: NOW,
        contactName: "Carlos Ruiz",
        phone: "+5215550000002",
        lastMessage: { body: "Hola", createdAt: NOW },
      },
    ],
    details: {
      "conv-1": {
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
            body: "¿Tienen disponibilidad para el fin de semana?",
            createdAt: NOW,
          },
          {
            id: "m-2",
            sender: "assistant",
            direction: "outbound",
            status: "sent",
            body: "¡Hola! Sí, tenemos disponibilidad.",
            createdAt: NOW,
          },
        ],
      },
      "conv-2": {
        conversation: {
          id: "conv-2",
          owner: "automated",
          status: "open",
          lastMessageAt: NOW,
          createdAt: NOW,
          contactName: "Carlos Ruiz",
          phone: "+5215550000002",
        },
        messages: [
          {
            id: "m-3",
            sender: "customer",
            direction: "inbound",
            status: "received",
            body: "Hola",
            createdAt: NOW,
          },
        ],
      },
    },
    leads: [
      {
        id: "lead-1",
        status: "new",
        payload: { intent: "booking_request", partySize: 4, date: "fin de semana" },
        createdAt: NOW,
        contactName: "María López",
        phone: "+5215550000001",
      },
      {
        id: "lead-2",
        status: "contacted",
        payload: { intent: "service_inquiry", service: "tour" },
        createdAt: NOW,
        contactName: "Carlos Ruiz",
        phone: "+5215550000002",
      },
    ],
  };
}

async function mockApi(page: Page, state: MockState): Promise<void> {
  await page.route("**/api/backend/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/backend\//, "");
    const method = request.method();

    if (path === "me") {
      if ((state.meStatus ?? 200) !== 200) {
        await route.fulfill({
          status: state.meStatus ?? 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "unavailable" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ user: state.me }),
      });
      return;
    }

    if (path === "dashboard/health") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(OPERATIONAL_HEALTH),
      });
      return;
    }

    if (path === "conversations" && method === "GET") {
      state.lastConversationsUrl = request.url();
      if ((state.conversationsFailRemaining ?? 0) > 0) {
        state.conversationsFailRemaining =
          (state.conversationsFailRemaining ?? 0) - 1;
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "unavailable" }),
        });
        return;
      }
      if (state.conversationsDelayMs) {
        await new Promise((resolve) =>
          setTimeout(resolve, state.conversationsDelayMs),
        );
      }
      const owner = url.searchParams.get("owner");
      const items = owner
        ? state.conversations.filter((item) => item.owner === owner)
        : state.conversations;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ conversations: items }),
      });
      return;
    }

    const detailMatch = path.match(/^conversations\/([^/]+)$/);
    if (detailMatch && method === "GET") {
      const detail = state.details[decodeURIComponent(detailMatch[1] ?? "")];
      if (!detail) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ error: "not_found" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(detail),
      });
      return;
    }

    const actionMatch = path.match(/^conversations\/([^/]+)\/(takeover|release|messages)$/);
    if (actionMatch && method === "POST") {
      const id = decodeURIComponent(actionMatch[1] ?? "");
      const action = actionMatch[2];
      const detail = state.details[id];
      if (!detail) {
        await route.fulfill({ status: 404, body: JSON.stringify({ error: "not_found" }) });
        return;
      }
      if (action === "takeover") {
        state.lastTakeover = id;
        detail.conversation.owner = "human_owned";
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ owner: "human_owned" }),
        });
        return;
      }
      if (action === "release") {
        detail.conversation.owner = "automated";
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ owner: "automated" }),
        });
        return;
      }
      state.lastMessagePost = { id, body: request.postDataJSON() };
      if (state.sendStatus && state.sendStatus !== 200) {
        await route.fulfill({
          status: state.sendStatus,
          contentType: "application/json",
          body: JSON.stringify({
            error: "outside_service_window",
            message: "Fuera de la ventana de 24 horas.",
          }),
        });
        return;
      }
      detail.messages.push({
        id: "m-new",
        sender: "staff",
        direction: "outbound",
        status: "sent",
        body: (request.postDataJSON() as { text: string }).text,
        createdAt: NOW,
      });
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ messageId: "m-new" }),
      });
      return;
    }

    if (path === "leads" && method === "GET") {
      if (state.leadsDelayMs) {
        await new Promise((resolve) => setTimeout(resolve, state.leadsDelayMs));
      }
      if ((state.leadsFailRemaining ?? 0) > 0) {
        state.leadsFailRemaining = (state.leadsFailRemaining ?? 0) - 1;
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "unavailable" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ leads: state.leads }),
      });
      return;
    }

    const leadMatch = path.match(/^leads\/([^/]+)$/);
    if (leadMatch && method === "PATCH") {
      const id = decodeURIComponent(leadMatch[1] ?? "");
      const body = request.postDataJSON() as {
        status?: string;
        action?: "confirm" | "propose_time" | "decline";
        proposedTime?: string;
      };
      state.lastLeadPatch = { id, body };
      state.leadPatchRequests = [
        ...(state.leadPatchRequests ?? []),
        { id, body },
      ];
      if (state.leadPatchDelayMs) {
        await new Promise((resolve) => setTimeout(resolve, state.leadPatchDelayMs));
      }
      if ((state.leadPatchFailRemaining ?? 0) > 0) {
        state.leadPatchFailRemaining = (state.leadPatchFailRemaining ?? 0) - 1;
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "unavailable" }),
        });
        return;
      }
      const nextStatus =
        body.status ??
        (body.action === "confirm"
          ? "converted"
          : body.action === "decline"
            ? "lost"
            : body.action === "propose_time"
              ? "contacted"
              : undefined);
      const lead = state.leads.find((item) => item.id === id);
      if (lead && nextStatus) lead.status = nextStatus;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, status: nextStatus }),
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

test("shell shows real tenant, final destinations and compact account menu", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/inbox");

  await expect(page.getByRole("heading", { name: "Bandeja" })).toBeVisible();
  await expect(
    page.locator('[data-slot="sidebar"]').getByText("Casa Prueba"),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Casa Pelícano");

  const nav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await expect(nav.getByRole("link")).toHaveCount(5);
  await expect(nav.getByRole("link", { name: "Inicio" })).toHaveAttribute("href", "/");
  await expect(nav.getByRole("link", { name: "Bandeja" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Bandeja" })).toHaveAttribute(
    "href",
    "/inbox",
  );
  await expect(nav.getByRole("link", { name: "Bandeja" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(nav.getByRole("link", { name: "Clientes" })).toHaveAttribute(
    "href",
    "/leads",
  );
  await expect(nav.getByRole("button", { name: "Conocimiento" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(nav.getByRole("button", { name: "Asistente" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Catálogo" })).toHaveAttribute(
    "href",
    "/catalog",
  );
  await expect(page.getByRole("link", { name: "Conversaciones" })).toHaveCount(0);

  await page.getByRole("button", { name: /Cuenta/ }).click();
  const menu = page.getByRole("menu");
  await expect(menu.getByText("Dueño Demo")).toBeVisible();
  await expect(menu.getByText("owner@demo.local")).toBeVisible();
  const settingsLink = menu.getByRole("menuitem", { name: "Ajustes" });
  await expect(settingsLink).toBeVisible();
  await expect(settingsLink).toHaveAttribute("href", "/settings#cuenta");
  await expect(menu.getByRole("menuitem", { name: "Cambiar contraseña" })).toHaveAttribute(
    "href",
    `/cambiar-password?email=${encodeURIComponent("owner@demo.local")}`,
  );
  await expect(menu.getByRole("menuitem", { name: "Salir" })).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Privacidad" })).toHaveCount(0);
  await expect(menu.getByRole("menuitem", { name: "Contenido legal" })).toHaveCount(0);
  await expect(menu.getByRole("group", { name: "Idioma" })).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
});

test("desktop defaults to first conversation while preserving explicit deep links and owner filters", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/inbox");

  await expect(page).toHaveURL(/c=conv-1/);
  await expect(page.getByRole("heading", { name: "María López" })).toBeVisible();

  await page.goto("/inbox?c=conv-2");
  await expect(page).toHaveURL(/c=conv-2/);
  await expect(page.getByRole("heading", { name: "Carlos Ruiz" })).toBeVisible();
  await expect(page.locator('[data-slot="ownership-banner"]')).toContainText(
    "El asistente responde automáticamente.",
  );

  await page.goto("/inbox?owner=automated&c=conv-1");
  await expect(page).toHaveURL(/owner=automated/);
  await expect(page).toHaveURL(/c=conv-2/);
  await expect(page.getByRole("heading", { name: "Carlos Ruiz" })).toBeVisible();
});

test("thread shows ownership banner, captured request, scrolls to latest message and collapses context", async ({
  page,
}) => {
  const state = initialState();
  state.details["conv-1"]!.messages = Array.from({ length: 30 }, (_, index) => ({
    id: `bulk-${index}`,
    sender: index % 2 === 0 ? "customer" : "assistant",
    direction: index % 2 === 0 ? "inbound" : "outbound",
    status: "sent",
    body: `Mensaje de prueba ${index + 1}`,
    createdAt: NOW,
  }));
  await mockApi(page, state);
  await page.goto("/inbox?c=conv-1");

  await expect(page.getByRole("heading", { name: "María López" })).toBeVisible();
  await expect(page.locator('[data-slot="ownership-banner"]')).toContainText(
    "Esta conversación espera atención humana.",
  );

  const captured = page.locator('[data-slot="captured-request"]');
  await expect(captured).toBeVisible();
  await expect(captured.getByRole("heading", { name: "Solicitud capturada" })).toBeVisible();
  await expect(captured).toContainText("Solicitud recibida, no confirmada");
  await expect(captured).toContainText("Reserva");
  await expect(captured).toContainText("4");

  const log = page.getByRole("log");
  await expect(log).toBeVisible();
  await expect(log).toHaveCSS("overflow-y", "auto");
  await expect
    .poll(() =>
      log.evaluate(
        (element) =>
          element.scrollTop + element.clientHeight >= element.scrollHeight - 2,
      ),
    )
    .toBe(true);

  const mainContained = await page
    .locator("#contenido")
    .evaluate((element) => element.scrollHeight <= element.clientHeight + 1);
  expect(mainContained).toBe(true);

  const context = page.getByRole("complementary", { name: "Contexto" });
  await expect(context).toBeVisible();
  await expect(context.getByRole("heading", { name: "Intención actual" })).toBeVisible();
  await expect(
    context.getByRole("link", { name: "Revisar solicitud en Clientes" }),
  ).toHaveAttribute("href", "/leads");
  await context.getByRole("button", { name: "Ocultar" }).click();
  await expect(context).toHaveCount(0);
  await page.getByRole("button", { name: "Mostrar contexto" }).click();
  await expect(page.getByRole("complementary", { name: "Contexto" })).toBeVisible();
});

test("inbox shows loading skeleton while conversations load", async ({ page }) => {
  const state = initialState();
  state.conversationsDelayMs = 1000;
  await mockApi(page, state);
  await page.goto("/inbox");

  await expect(
    page.getByRole("status").filter({ hasText: "Cargando conversaciones…" }),
  ).toBeVisible();
  await expect(
    page.locator('[data-slot="inbox-board-loading"] [data-slot="skeleton"]').first(),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /María López/ }),
  ).toBeVisible();
});

test("filtered empty inbox explains the state and clears the active filter", async ({
  page,
}) => {
  const state = initialState();
  state.conversations = [state.conversations[1]!];
  await mockApi(page, state);
  await page.goto("/inbox?owner=handoff_requested");

  await expect(
    page.getByText("No hay conversaciones con este filtro."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Ver todas" }).click();
  await expect(page).not.toHaveURL(/owner=/);
  await expect(page.getByRole("button", { name: /Carlos Ruiz/ })).toBeVisible();
});

test("filters conversations by owner and opens thread with lead context", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/inbox");

  const attentionRow = page.locator('[data-owner-accent="warning"]');
  await expect(attentionRow).toHaveCount(1);
  await expect(attentionRow).toContainText("Espera atención");
  await page.getByRole("button", { name: "Requieren atención" }).click();
  await expect(page).toHaveURL(/owner=handoff_requested/);
  await expect(page.getByRole("button", { name: /María López/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Carlos Ruiz/ })).toHaveCount(0);
  expect(state.lastConversationsUrl).toContain("owner=handoff_requested");

  await page.getByRole("button", { name: /María López/ }).click();
  await expect(page).toHaveURL(/c=conv-1/);
  await expect(page.getByRole("heading", { name: "María López" })).toBeVisible();
  await expect(
    page.getByRole("log").getByText("¿Tienen disponibilidad para el fin de semana?"),
  ).toBeVisible();

  const context = page.getByRole("complementary", { name: "Contexto" });
  await expect(context.getByText("Reserva")).toBeVisible();
  await expect(context.getByText("4")).toBeVisible();

  await selectRadixOption(page, "Estado del cliente", "Contactado");
  await expect.poll(() => state.lastLeadPatch?.id).toBe("lead-1");
  expect(state.lastLeadPatch?.body).toEqual({ status: "contacted" });

  await page.getByRole("button", { name: "Tomar conversación" }).click();
  await expect.poll(() => state.lastTakeover).toBe("conv-1");
  const composer = page.getByLabel("Mensaje");
  await expect(composer).toBeVisible();
  await composer.fill("Te confirmo la disponibilidad.");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect.poll(() => state.lastMessagePost?.body).toEqual({
    text: "Te confirmo la disponibilidad.",
  });
  await expect(page.getByText("Te confirmo la disponibilidad.")).toBeVisible();
});

test("shows staff send error from API", async ({ page }) => {
  const state = initialState();
  state.details["conv-1"]!.conversation.owner = "human_owned";
  state.sendStatus = 409;
  await mockApi(page, state);
  await page.goto("/inbox?c=conv-1");

  await page.getByLabel("Mensaje").fill("Hola");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Fuera de la ventana de 24 horas." }),
  ).toBeVisible();
});

test("inbox context links to the leads page", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/inbox?c=conv-1");

  const context = page.getByRole("complementary", { name: "Contexto" });
  await context.getByRole("link", { name: "Ver clientes" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/leads`);
  await expect(page.getByRole("heading", { name: "Clientes" })).toBeVisible();
});

test("leads page updates status and opens conversation or lead detail without composer", async ({
  page,
}) => {
  const state = initialState();
  // Remove Carlos's conversation so the leads page must show lead detail only.
  state.conversations = state.conversations.filter((item) => item.id !== "conv-2");
  await mockApi(page, state);
  await page.goto("/leads");

  await expect(page).toHaveURL(`${BASE_URL}/leads`);
  await expect(page.getByRole("heading", { name: "Clientes" })).toBeVisible();
  await expect(page.getByText("2 clientes")).toBeVisible();
  await expect(page.getByText("María López", { exact: true })).toBeVisible();
  await expect(page.getByText("Carlos Ruiz", { exact: true })).toBeVisible();

  const statusSelect = page.getByLabel("Estado de Carlos Ruiz");
  await selectRadixOption(page, "Estado de Carlos Ruiz", "Convertido");
  await expect.poll(() => state.lastLeadPatch).toEqual({
    id: "lead-2",
    body: { status: "converted" },
  });
  await expect(
    page.getByRole("status").filter({ hasText: "Estado del cliente actualizado." }),
  ).toBeVisible();
  await expect(statusSelect).toHaveText("Convertido");

  await page.getByRole("button", { name: /Abrir conversación de María López/ }).click();
  await expect(page).toHaveURL(`${BASE_URL}/inbox?c=conv-1`);
  await expect(page.getByRole("heading", { name: "María López" })).toBeVisible();

  await page.goto("/leads");
  await page.getByRole("button", { name: /Ver cliente Carlos Ruiz/ }).click();
  await expect(page.getByText("Sin conversación registrada")).toBeVisible();
  await expect(page.getByLabel("Mensaje")).toHaveCount(0);
});

test("leads page updates optimistically, serializes writes and rolls back errors", async ({
  page,
}) => {
  const state = initialState();
  state.leadPatchDelayMs = 800;
  state.leadPatchRequests = [];
  await mockApi(page, state);
  await page.goto("/leads");

  const carlos = page.getByLabel("Estado de Carlos Ruiz");
  const maria = page.getByLabel("Estado de María López");
  await selectRadixOption(page, "Estado de Carlos Ruiz", "Convertido");
  await expect(carlos).toHaveText("Convertido");
  await expect(maria).toBeDisabled();
  await expect.poll(() => state.leadPatchRequests?.length ?? 0).toBe(1);
  await expect(
    page.getByRole("status").filter({ hasText: "Estado del cliente actualizado." }),
  ).toBeVisible();
  await expect(carlos).toBeEnabled();
  expect(state.leadPatchRequests).toHaveLength(1);

  state.leadPatchFailRemaining = 1;
  await selectRadixOption(page, "Estado de María López", "Contactado");
  await expect(maria).toHaveText("Contactado");
  await expect(carlos).toBeDisabled();
  await expect(
    page.getByRole("alert").filter({ hasText: "No se pudo actualizar el estado del cliente." }),
  ).toBeVisible();
  await expect(maria).toHaveText("Nuevo");
  await expect(carlos).toBeEnabled();
  expect(state.leadPatchRequests).toHaveLength(2);
});

test("inbox context updates lead status optimistically and blocks overlapping writes", async ({
  page,
}) => {
  const state = initialState();
  state.leadPatchDelayMs = 800;
  state.leadPatchRequests = [];
  await mockApi(page, state);
  await page.goto("/inbox?c=conv-1");

  const context = page.getByRole("complementary", { name: "Contexto" });
  const status = context.getByLabel("Estado del cliente");
  await selectRadixOption(page, "Estado del cliente", "Contactado");
  await expect(status).toHaveText("Contactado");
  await expect(status).toBeDisabled();
  await expect.poll(() => state.leadPatchRequests?.length ?? 0).toBe(1);
  await expect(context.getByText("Estado del cliente actualizado.")).toBeVisible();
  await expect(status).toBeEnabled();
  await expect(status).toHaveText("Contactado");
  expect(state.leadPatchRequests).toHaveLength(1);
});

test("leads shows full-height master-detail, real reservation actions and badges", async ({
  page,
}) => {
  const state = initialState();
  state.conversations = [];
  state.leads = [
    {
      id: "lead-res",
      status: "new",
      payload: {
        intent: "booking_request",
        date: "Viernes 20",
        time: "20:30",
        partySize: 4,
        area: "Terraza",
        notes: "Cumpleaños, mesa junto al patio",
      },
      reservation: {
        name: "Ana López",
        date: "Viernes 20",
        time: "20:30",
        partySize: 4,
        service: null,
        area: "Terraza",
        notes: "Cumpleaños, mesa junto al patio",
        proposedTime: null,
        complete: true,
      },
      statusHistory: [{ status: "new" }, { status: "contacted" }],
      complete: true,
      createdAt: NOW,
      contactName: "Ana López",
      phone: "+5215550000100",
    },
  ];
  await mockApi(page, state);
  await page.goto("/leads");

  await expect(page.getByRole("heading", { name: "Clientes" })).toBeVisible();
  await expect(page.getByText("1 cliente")).toBeVisible();
  await expect(page.getByText("Completa", { exact: true })).toBeVisible();
  await expect(page.getByText("Por confirmar", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Ver cliente Ana López" }).click();
  const detail = page.getByRole("complementary", { name: "Detalle del cliente" });
  await expect(detail.getByRole("heading", { name: "Ana López" })).toBeVisible();
  await expect(detail.getByRole("heading", { name: "Reserva" })).toBeVisible();
  await expect(detail).toContainText("Solicitud recibida, no confirmada");
  await expect(detail).toContainText("Viernes 20");
  await expect(detail).toContainText("20:30");
  await expect(detail).toContainText("Terraza");
  await expect(detail).toContainText("Cumpleaños, mesa junto al patio");
  await expect(detail).toContainText("2 cambios registrados");
  await expect(detail.getByRole("button", { name: "Confirmar" })).toBeVisible();
  await expect(
    detail.getByRole("button", { name: "Proponer otra hora" }),
  ).toBeVisible();
  await expect(detail.getByRole("button", { name: "Sin lugar" })).toBeVisible();

  const mainContained = await page
    .locator("#contenido")
    .evaluate((element) => element.scrollHeight <= element.clientHeight + 1);
  expect(mainContained).toBe(true);
  await expect(page.locator('[data-slot="leads-list"]')).toHaveCSS(
    "overflow-y",
    "auto",
  );
  await expect(detail).toHaveCSS("overflow-y", "auto");

  await detail.getByRole("button", { name: "Confirmar" }).click();
  await expect.poll(() => state.lastLeadPatch).toEqual({
    id: "lead-res",
    body: { action: "confirm" },
  });
  await expect(
    page.getByRole("status").filter({ hasText: "Estado del cliente actualizado." }),
  ).toBeVisible();
  await expect.poll(() => state.leads[0]?.status).toBe("converted");
  await expect(detail).toContainText("Solicitud confirmada");
});

test("leads board cards show states and open the selected detail", async ({
  page,
}) => {
  const state = initialState();
  state.conversations = [];
  state.leads = [
    {
      id: "lead-complete",
      status: "new",
      payload: {
        intent: "booking_request",
        date: "2026-05-15",
        time: "20:00",
        partySize: 4,
        service: "Cena privada",
      },
      complete: true,
      createdAt: NOW,
      contactName: "Ana López",
      phone: "+5215550000100",
    },
    {
      id: "lead-incomplete",
      status: "contacted",
      payload: { intent: "service_inquiry", service: "Tour de kayak" },
      createdAt: NOW,
      contactName: "Carlos Ruiz",
      phone: "+5215550000002",
    },
  ];
  await mockApi(page, state);
  await page.goto("/leads");

  await expect(page.getByText("Incompleta", { exact: true })).toBeVisible();
  await expect(page.getByText("Faltan datos", { exact: true })).toBeVisible();
  await expect(page.getByText("En seguimiento", { exact: true })).toBeVisible();

  await page.getByRole("tab", { name: "Tablero" }).click();
  const board = page.getByRole("tabpanel", { name: "Tablero" });
  await expect(board.getByRole("region", { name: "Nuevo" })).toContainText(
    "Completa",
  );
  await board.getByRole("button", { name: /Ana López/ }).click();
  const detail = page.getByRole("complementary", { name: "Detalle del cliente" });
  await expect(detail.getByRole("heading", { name: "Ana López" })).toBeVisible();
  await expect(detail.getByRole("heading", { name: "Reserva" })).toBeVisible();
});

test("leads shows loading skeletons while loading", async ({ page }) => {
  const state = initialState();
  state.leadsDelayMs = 1000;
  await mockApi(page, state);
  await page.goto("/leads");

  await expect(
    page.getByRole("status").filter({ hasText: "Cargando clientes…" }),
  ).toBeVisible();
  await expect(
    page.locator('[data-slot="leads-list-states"] [data-slot="skeleton"]').first(),
  ).toBeVisible();
  await expect(page.getByLabel("Estado de María López")).toBeVisible();
});

test("leads page recovers from failed load with retry", async ({ page }) => {
  const state = initialState();
  state.leadsFailRemaining = 1;
  await mockApi(page, state);
  await page.goto("/leads");

  const error = page
    .getByRole("alert")
    .filter({ hasText: "No se pudieron cargar los clientes." });
  await expect(error).toBeVisible();
  await error.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByText("María López", { exact: true })).toBeVisible();
});

test("leads detail recovers conversation match after failed request", async ({
  page,
}) => {
  const state = initialState();
  state.conversationsFailRemaining = 1;
  await mockApi(page, state);
  await page.goto("/leads");

  await page.getByRole("button", { name: /Ver cliente Carlos Ruiz/ }).click();
  const error = page
    .getByRole("alert")
    .filter({ hasText: "No se pudieron cargar las conversaciones." });
  await expect(error).toBeVisible();
  await expect(page.getByText("Sin conversación registrada")).toHaveCount(0);
  await error.getByRole("button", { name: "Reintentar" }).click();
  await expect(
    page.getByRole("button", { name: "Abrir conversación", exact: true }),
  ).toBeVisible();
});

test("removed legacy conversation routes return not found", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);

  const legacyList = await page.goto("/conversations");
  expect(legacyList?.status()).toBe(404);
  const legacyDetail = await page.goto("/conversations/conv-1");
  expect(legacyDetail?.status()).toBe(404);
});

test("mobile layout navigates list to thread and opens context sheet", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/inbox");

  await expect(page.getByRole("heading", { name: "Bandeja" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Navegación principal" })).toBeVisible();
  await page.getByRole("button", { name: /María López/ }).click();
  await expect(page.getByRole("heading", { name: "María López" })).toBeVisible();
  await page.getByRole("button", { name: "Contexto" }).click();
  const dialog = page.getByRole("dialog", { name: "Contexto" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Reserva")).toBeVisible();
  await page.getByRole("button", { name: "Cerrar contexto" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Volver" }).click();
  await expect(page.getByRole("button", { name: /María López/ })).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(overflow).toBe(true);
});

test("falls back to Wasistant wordmark and keeps inbox usable when /me fails", async ({
  page,
}) => {
  const state = initialState();
  state.meStatus = 500;
  await mockApi(page, state);
  await page.goto("/inbox");

  await expect(page.getByRole("heading", { name: "Bandeja" })).toBeVisible();
  await expect(
    page.locator('[data-slot="sidebar"]').getByText("Wasistant").first(),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /María López/ })).toBeVisible();
});

test("leads page filters by search, status and completeness across list and board views", async ({
  page,
}) => {
  const state = initialState();
  state.leads = [
    {
      id: "lead-1",
      status: "new",
      payload: {
        intent: "booking_request",
        partySize: 4,
        date: "2026-05-15",
        time: "20:00",
        service: "Cena privada",
        notes: "Mesa junto a la ventana",
      },
      createdAt: NOW,
      contactName: "María López",
      phone: "+5215550000001",
    },
    {
      id: "lead-2",
      status: "contacted",
      payload: {
        intent: "service_inquiry",
        service: "Tour de kayak",
        notes: "Prefiere mañana",
      },
      createdAt: NOW,
      contactName: "Carlos Ruiz",
      phone: "+5215550000002",
    },
  ];
  await mockApi(page, state);
  await page.goto("/leads");

  const filters = page.getByRole("group", { name: "Filtros de clientes" });
  await expect(filters.getByLabel("Buscar clientes")).toBeVisible();
  await expect(page.getByText("2 clientes")).toBeVisible();

  await filters.getByLabel("Buscar clientes").fill("MARIA LOPEZ");
  await expect(page.getByText("1 de 2 clientes")).toBeVisible();
  await expect(page.getByText("María López", { exact: true })).toBeVisible();
  await expect(page.getByText("Carlos Ruiz", { exact: true })).toHaveCount(0);

  await filters.getByLabel("Buscar clientes").fill("ventana");
  await expect(page.getByText("María López", { exact: true })).toBeVisible();
  await filters.getByLabel("Buscar clientes").fill("tour");
  await expect(page.getByText("Carlos Ruiz", { exact: true })).toBeVisible();
  await expect(page.getByText("María López", { exact: true })).toHaveCount(0);
  await filters.getByLabel("Buscar clientes").fill("2026-05-15");
  await expect(page.getByText("María López", { exact: true })).toBeVisible();
  await filters.getByLabel("Buscar clientes").fill("0002");
  await expect(page.getByText("Carlos Ruiz", { exact: true })).toBeVisible();

  await filters.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(page.getByText("2 clientes")).toBeVisible();

  await selectRadixOption(page, "Filtrar por estado", "Nuevo");
  await expect(page.getByText("1 de 2 clientes")).toBeVisible();
  await expect(page.getByText("María López", { exact: true })).toBeVisible();
  await expect(page.getByText("Carlos Ruiz", { exact: true })).toHaveCount(0);

  await page.getByRole("tab", { name: "Tablero" }).click();
  const board = page.getByRole("tabpanel", { name: "Tablero" });
  await expect(board.getByRole("region", { name: "Nuevo" })).toContainText(
    "Nuevo · 1",
  );
  await expect(board.getByRole("region", { name: "Nuevo" })).toContainText(
    "María López",
  );
  await expect(board.getByRole("region", { name: "Contactado" })).toContainText(
    "Contactado · 0",
  );
  await expect(board.getByRole("region", { name: "Contactado" })).not.toContainText(
    "Carlos Ruiz",
  );

  await page.getByRole("tab", { name: "Lista" }).click();
  await filters.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(page.getByText("2 clientes")).toBeVisible();

  await selectRadixOption(
    page,
    "Filtrar por solicitudes",
    "Solicitudes completas",
  );
  await expect(page.getByText("1 de 2 clientes")).toBeVisible();
  await expect(page.getByText("María López", { exact: true })).toBeVisible();
  await expect(page.getByText("Carlos Ruiz", { exact: true })).toHaveCount(0);

  await selectRadixOption(
    page,
    "Filtrar por solicitudes",
    "Solicitudes incompletas",
  );
  await expect(page.getByText("Carlos Ruiz", { exact: true })).toBeVisible();
  await expect(page.getByText("María López", { exact: true })).toHaveCount(0);

  await filters.getByLabel("Buscar clientes").fill("no-match-xyz");
  await expect(page.getByText("0 de 2 clientes")).toBeVisible();
  await expect(
    page.getByText("No hay clientes que coincidan con los filtros."),
  ).toBeVisible();
  await filters.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(page.getByText("2 clientes")).toBeVisible();
  await expect(page.getByText("María López", { exact: true })).toBeVisible();
});

test("leads filters stay consistent with optimistic status updates and rollback", async ({
  page,
}) => {
  const state = initialState();
  state.leadPatchDelayMs = 250;
  state.leadPatchRequests = [];
  await mockApi(page, state);
  await page.goto("/leads");

  const filters = page.getByRole("group", { name: "Filtros de clientes" });
  await selectRadixOption(page, "Filtrar por estado", "Nuevo");
  await expect(page.getByText("1 de 2 clientes")).toBeVisible();

  await selectRadixOption(page, "Estado de María López", "Contactado");
  await expect(
    page.getByText("No hay clientes que coincidan con los filtros."),
  ).toBeVisible();
  await expect(page.getByText("María López", { exact: true })).toHaveCount(0);
  await expect
    .poll(() => state.leadPatchRequests?.length ?? 0)
    .toBe(1);
  await expect(
    page.getByRole("status").filter({ hasText: "Estado del cliente actualizado." }),
  ).toBeVisible();
  await expect(
    page.getByText("No hay clientes que coincidan con los filtros."),
  ).toBeVisible();

  await filters.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(page.getByText("2 clientes")).toBeVisible();
  await expect(page.getByLabel("Estado de María López")).toHaveText("Contactado");

  state.leadPatchFailRemaining = 1;
  await selectRadixOption(page, "Filtrar por estado", "Contactado");
  await expect(page.getByText("María López", { exact: true })).toBeVisible();
  await expect(page.getByText("Carlos Ruiz", { exact: true })).toBeVisible();

  await selectRadixOption(page, "Estado de María López", "Convertido");
  await expect(page.getByText("María López", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Carlos Ruiz", { exact: true })).toBeVisible();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "No se pudo actualizar el estado del cliente." }),
  ).toBeVisible();
  await expect(page.getByText("María López", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Estado de María López")).toHaveText("Contactado");
});

test("leads filters keep selected detail usable and mobile layout contained", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const state = initialState();
  state.conversations = state.conversations.filter((item) => item.id !== "conv-2");
  await mockApi(page, state);
  await page.goto("/leads");

  await page.getByRole("button", { name: /Ver cliente Carlos Ruiz/ }).click();
  await expect(page.getByText("Sin conversación registrada")).toBeVisible();

  const filters = page.getByRole("group", { name: "Filtros de clientes" });
  await selectRadixOption(page, "Filtrar por estado", "Nuevo");
  await expect(page.getByText("María López", { exact: true })).toBeVisible();
  await expect(page.getByText("Carlos Ruiz", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Sin conversación registrada")).toBeVisible();
  await expect(page.getByLabel("Estado del cliente")).toBeEnabled();

  await filters.getByLabel("Buscar clientes").fill("no-match-xyz");
  await expect(
    page.getByText("No hay clientes que coincidan con los filtros."),
  ).toBeVisible();
  await expect(page.getByText("Carlos Ruiz", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Sin conversación registrada")).toBeVisible();
  await expect(page.getByLabel("Estado del cliente")).toBeEnabled();

  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});

test("leads filters render in English without mobile overflow", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.addInitScript(() => {
    window.localStorage.setItem("ab.ui.locale.v1", "en");
  });
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/leads");

  const filters = page.getByRole("group", { name: "Lead filters" });
  await expect(filters.getByLabel("Search leads")).toBeVisible();
  await filters.getByLabel("Search leads").fill("carlos");
  await expect(page.getByText("1 of 2 leads")).toBeVisible();
  await expect(page.getByText("Carlos Ruiz", { exact: true })).toBeVisible();
  await filters.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("2 leads")).toBeVisible();
  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});
