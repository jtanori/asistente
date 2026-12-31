import { expect, test, type Page } from "@playwright/test";
import { selectRadixOption } from "./select-helpers";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-29T12:00:00.000Z";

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
  pendingReservations: 0,
  knowledgeGaps: 0,
  knowledgeDrafts: 0,
  lastEventAt: null,
};

const SETTINGS_CONFIG = {
  schemaVersion: 1,
  retentionDays: 90,
  business: {
    name: "Casa Prueba",
    timezone: "America/Hermosillo",
    languages: ["es", "en"],
    defaultLanguage: "es",
    verticalId: "restaurant",
    packVersion: "1.0.0",
    currency: "MXN",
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
    restaurant: true,
  },
  lead: { requiredFields: ["name", "service", "date", "partySize"] },
  handoff: { enabled: false, businessHoursOnly: false },
  notifications: {},
};

interface CatalogItemFixture {
  id: string;
  name: string;
  description: string | null;
  category: string;
  price: number | null;
  currency: string;
  available: boolean;
  servicePeriod: string | null;
  dietaryTags: string[];
  allergens: string[];
  allergensReviewed: boolean;
  seasonalUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

interface CatalogState {
  items: CatalogItemFixture[];
  catalogFailRemaining: number;
  validationOnce?: Array<{ path: string; message: string }>;
  lastPost?: unknown;
  lastPatch?: unknown;
  lastDelete?: string;
  lastBulk?: unknown;
  bulkFailRemaining: number;
  nextId: number;
}

function initialState(): CatalogState {
  return {
    items: [],
    catalogFailRemaining: 0,
    bulkFailRemaining: 0,
    nextId: 1,
  };
}

function makeItem(overrides: Partial<CatalogItemFixture> = {}): CatalogItemFixture {
  return {
    id: `cat-${Date.now()}`,
    name: "Elemento",
    description: null,
    category: "general",
    price: null,
    currency: "MXN",
    available: true,
    servicePeriod: null,
    dietaryTags: [],
    allergens: [],
    allergensReviewed: false,
    seasonalUntil: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

async function mockApi(page: Page, state: CatalogState): Promise<void> {
  await page.route("**/api/backend/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/backend\//, "");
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
    if (path === "settings" && method === "GET") {
      return json(200, {
        published: SETTINGS_CONFIG,
        publishedVersion: 1,
        draft: null,
        draftVersion: null,
      });
    }
    if (path === "knowledge" && method === "GET") return json(200, { items: [] });
    if (path === "knowledge-gaps" && method === "GET") return json(200, { gaps: [] });
    if (path === "catalog" && method === "GET") {
      if (state.catalogFailRemaining > 0) {
        state.catalogFailRemaining -= 1;
        return json(503, {});
      }
      return json(200, { items: state.items });
    }
    if (path === "catalog" && method === "POST") {
      const body = request.postDataJSON() as Record<string, unknown>;
      state.lastPost = body;
      if (state.validationOnce && state.validationOnce.length > 0) {
        const issues = state.validationOnce;
        state.validationOnce = undefined;
        return json(422, { error: "validation_failed", issues });
      }
      const item = makeItem({
        id: `cat-${state.nextId++}`,
        name: String(body.name),
        description: body.description === null ? null : String(body.description),
        category: String(body.category),
        price: typeof body.price === "number" ? body.price : null,
        currency: String(body.currency ?? "MXN"),
        available: body.available === true,
        servicePeriod:
          body.servicePeriod === null ? null : String(body.servicePeriod ?? ""),
        dietaryTags: Array.isArray(body.dietaryTags)
          ? (body.dietaryTags as unknown[]).map(String)
          : [],
        allergens: Array.isArray(body.allergens)
          ? (body.allergens as unknown[]).map(String)
          : [],
        allergensReviewed: body.allergensReviewed === true,
        seasonalUntil:
          body.seasonalUntil === null ? null : String(body.seasonalUntil ?? ""),
      });
      state.items.push(item);
      return json(201, { item });
    }
    if (path === "catalog/bulk-availability" && method === "PATCH") {
      const body = request.postDataJSON() as {
        ids: string[];
        available: boolean;
      };
      state.lastBulk = body;
      if (state.bulkFailRemaining > 0) {
        state.bulkFailRemaining -= 1;
        return json(500, { error: "unavailable" });
      }
      const owned = state.items.filter((item) => body.ids.includes(item.id));
      if (owned.length !== body.ids.length) {
        return json(404, { error: "not_found" });
      }
      for (const item of owned) item.available = body.available;
      return json(200, {
        ok: true,
        updatedIds: owned.map((item) => item.id),
        items: owned,
      });
    }
    if (path.startsWith("catalog/")) {
      const id = path.slice("catalog/".length);
      const existing = state.items.find((item) => item.id === id);
      if (!existing) return json(404, { error: "not_found" });
      if (method === "PATCH") {
        const body = request.postDataJSON() as Record<string, unknown>;
        state.lastPatch = body;
        Object.assign(existing, {
          ...(body.name !== undefined ? { name: String(body.name) } : {}),
          ...(body.description !== undefined
            ? { description: body.description === null ? null : String(body.description) }
            : {}),
          ...(body.category !== undefined ? { category: String(body.category) } : {}),
          ...(body.price !== undefined
            ? { price: typeof body.price === "number" ? body.price : null }
            : {}),
          ...(body.currency !== undefined ? { currency: String(body.currency) } : {}),
          ...(body.available !== undefined ? { available: body.available === true } : {}),
          ...(body.servicePeriod !== undefined
            ? { servicePeriod: body.servicePeriod === null ? null : String(body.servicePeriod) }
            : {}),
          ...(body.dietaryTags !== undefined
            ? { dietaryTags: (body.dietaryTags as unknown[]).map(String) }
            : {}),
          ...(body.allergens !== undefined
            ? { allergens: (body.allergens as unknown[]).map(String) }
            : {}),
          ...(body.allergensReviewed !== undefined
            ? { allergensReviewed: body.allergensReviewed === true }
            : {}),
          ...(body.seasonalUntil !== undefined
            ? { seasonalUntil: body.seasonalUntil === null ? null : String(body.seasonalUntil) }
            : {}),
        });
        return json(200, { item: existing });
      }
      if (method === "DELETE") {
        state.lastDelete = id;
        state.items = state.items.filter((item) => item.id !== id);
        return json(200, { ok: true });
      }
    }
    return json(404, { error: "not_mocked", path });
  });
}

test.beforeEach(async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
});

test("catalog recovers from load errors and supports create, edit and delete", async ({
  page,
}) => {
  const state = initialState();
  state.catalogFailRemaining = 1;
  await mockApi(page, state);
  await page.goto("/catalog");

  await expect(
    page.getByRole("alert").filter({ hasText: "No se pudo cargar el catálogo." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByRole("heading", { name: "Menú" })).toBeVisible();
  await expect(
    page.getByText(
      "Aún no hay elementos en el catálogo. Agrega el primero para que el asistente pueda consultarlo.",
    ),
  ).toBeVisible();

  await page.getByRole("button", { name: "Agregar platillo" }).first().click();
  await page.getByLabel(/^Nombre\b/).fill("Tacos al pastor");
  await page.getByLabel("Categoría").fill("mains");
  await page.getByLabel("Precio").fill("125.50");
  await selectRadixOption(page, "Periodo de servicio", "Cena");
  await page.getByLabel("Etiquetas dietéticas (separadas por coma)").fill("vegetariano, vegano");
  await page.getByLabel("Alérgenos revisados").check();
  await page.getByRole("button", { name: "Guardar" }).click();

  await expect.poll(() => state.lastPost).toBeTruthy();
  expect(state.lastPost).toMatchObject({
    name: "Tacos al pastor",
    category: "mains",
    price: 125.5,
    currency: "MXN",
    servicePeriod: "dinner",
    dietaryTags: ["vegetariano", "vegano"],
    allergens: [],
    allergensReviewed: true,
  });
  const itemCard = page.locator('[data-slot="catalog-item"]');
  await expect(itemCard).toContainText("Tacos al pastor");
  await expect(itemCard).toContainText("$125.50");
  await expect(itemCard.locator('[data-slot="catalog-allergens"]')).toContainText(
    "Alérgenos: Desconocido",
  );
  await expect(itemCard).toContainText("Alérgenos revisados");
  await expect(page.getByText("Sin alérgenos")).toHaveCount(0);

  await itemCard.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel("Precio").fill("150");
  await page.getByLabel("Alérgenos (separados por coma)").fill("cacahuates");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect.poll(() => state.lastPatch).toBeTruthy();
  expect(state.lastPatch).toMatchObject({
    price: 150,
    allergens: ["cacahuates"],
  });
  await expect(itemCard).toContainText("$150.00");
  await expect(itemCard.locator('[data-slot="catalog-allergens"]')).toContainText(
    "Alérgenos: cacahuates",
  );

  await itemCard.getByRole("button", { name: "Eliminar" }).click();
  await itemCard.getByRole("button", { name: "Confirmar eliminación" }).click();
  await expect.poll(() => state.lastDelete).toBeTruthy();
  await expect(page.locator('[data-slot="catalog-item"]')).toHaveCount(0);
  await expect(page.getByText("Elemento eliminado.")).toBeVisible();
});

test("catalog validates prices and surfaces API validation errors", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/catalog");
  await expect(page.getByRole("heading", { name: "Menú" })).toBeVisible();

  await page.getByRole("button", { name: "Agregar platillo" }).first().click();
  await page.getByLabel(/^Nombre\b/).fill("Sopa");
  await page.getByLabel("Categoría").fill("starters");
  await page.getByLabel("Precio").fill("-5");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "precio válido" }),
  ).toBeVisible();
  expect(state.lastPost).toBeUndefined();

  state.validationOnce = [{ path: "name", message: "Nombre inválido" }];
  await page.getByLabel("Precio").fill("80");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "name: Nombre inválido" }),
  ).toBeVisible();
  await expect(page.locator('[data-slot="catalog-item"]')).toHaveCount(0);
});

test("catalog stays usable on mobile without horizontal overflow", async ({ page }) => {
  const state = initialState();
  state.items = [
    makeItem({
      id: "cat-1",
      name: "Tacos de pescado",
      category: "mains",
      price: 180,
      description: "Con col y salsa verde",
      dietaryTags: ["vegetariano"],
      allergens: ["pescado"],
      allergensReviewed: true,
      seasonalUntil: "2026-12-31",
    }),
  ];
  await mockApi(page, state);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/catalog");

  await expect(page.getByRole("heading", { name: "Menú" })).toBeVisible();
  const card = page.locator('[data-slot="catalog-item"]');
  await expect(card).toContainText("Tacos de pescado");
  await expect(card.locator('[data-slot="catalog-allergens"]')).toContainText(
    "Alérgenos: pescado",
  );
  await expect(
    page.getByRole("group", { name: "Filtros de catálogo" }),
  ).toBeVisible();
  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});

test("catalog filters by search, category and availability with reset and visible selection", async ({
  page,
}) => {
  const state = initialState();
  state.items = [
    makeItem({
      id: "cat-1",
      name: "Tacos de pescado",
      category: "mains",
      price: 180,
      description: "Con col y salsa verde",
      dietaryTags: ["vegetariano"],
      available: true,
    }),
    makeItem({
      id: "cat-2",
      name: "Agua de horchata",
      category: "drinks",
      price: 45,
      description: "Bebida fría",
      dietaryTags: ["vegetariano"],
      available: false,
    }),
    makeItem({
      id: "cat-3",
      name: "Ensalada césar",
      category: "mains",
      price: 150,
      description: "Con aderezo cremoso",
      available: true,
    }),
  ];
  await mockApi(page, state);
  await page.goto("/catalog");

  const filters = page.getByRole("group", { name: "Filtros de catálogo" });
  await expect(filters.getByLabel("Buscar en el catálogo")).toBeVisible();
  await expect(page.getByText("Mostrando 3 de 3 elementos")).toBeVisible();
  const cards = page.locator('[data-slot="catalog-item"]');
  await expect(cards).toHaveCount(3);

  await filters.getByLabel("Buscar en el catálogo").fill("salsa verde");
  await expect(page.getByText("Mostrando 1 de 3 elementos")).toBeVisible();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Tacos de pescado");

  await filters.getByLabel("Buscar en el catálogo").fill("cesar");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Ensalada césar");

  await filters.getByLabel("Buscar en el catálogo").fill("vegetariano");
  await expect(cards).toHaveCount(2);
  await filters.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(cards).toHaveCount(3);

  await selectRadixOption(page, "Filtrar por categoría", "mains");
  await expect(page.getByText("Mostrando 2 de 3 elementos")).toBeVisible();
  await expect(cards).toHaveCount(2);
  await selectRadixOption(page, "Filtrar por disponibilidad", "No disponibles");
  await expect(
    page.getByText("No hay elementos que coincidan con los filtros."),
  ).toBeVisible();
  await expect(cards).toHaveCount(0);
  await filters.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(cards).toHaveCount(3);

  await page
    .getByRole("checkbox", { name: "Seleccionar Tacos de pescado" })
    .check();
  await expect(page.getByText("1 seleccionados")).toBeVisible();
  await selectRadixOption(page, "Filtrar por categoría", "drinks");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Agua de horchata");
  await expect(page.getByText("1 seleccionados")).toBeVisible();
  await page.getByRole("button", { name: "Limpiar selección" }).click();
  await expect(page.getByText("0 seleccionados")).toBeVisible();
});

test("catalog bulk availability requires confirmation, handles errors and updates after success", async ({
  page,
}) => {
  const state = initialState();
  state.bulkFailRemaining = 1;
  state.items = [
    makeItem({ id: "cat-1", name: "Tacos al pastor", category: "mains", available: true }),
    makeItem({ id: "cat-2", name: "Agua de horchata", category: "drinks", available: true }),
  ];
  await mockApi(page, state);
  await page.goto("/catalog");

  await page.getByRole("checkbox", { name: "Seleccionar Tacos al pastor" }).check();
  await page.getByRole("checkbox", { name: "Seleccionar Agua de horchata" }).check();
  await expect(page.getByText("2 seleccionados")).toBeVisible();

  await page.getByRole("button", { name: "Marcar no disponibles" }).click();
  let dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("heading", { name: "Marcar como no disponibles" }),
  ).toBeVisible();
  await expect(dialog).toContainText("2 elementos seleccionados");
  await expect(dialog).toContainText("Tacos al pastor");
  await expect(dialog).toContainText("Agua de horchata");
  expect(state.lastBulk).toBeUndefined();
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("checkbox", { name: "Seleccionar Tacos al pastor" }),
  ).toBeChecked();
  expect(state.lastBulk).toBeUndefined();

  await page.getByRole("button", { name: "Marcar no disponibles" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Confirmar" })
    .click();
  await expect.poll(() => state.lastBulk).toBeTruthy();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "No se pudo actualizar la disponibilidad." }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Seleccionar Tacos al pastor" }),
  ).toBeChecked();
  expect(state.items.every((item) => item.available)).toBe(true);

  await page.getByRole("button", { name: "Marcar no disponibles" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Confirmar" })
    .click();
  await expect.poll(() => state.items.every((item) => !item.available)).toBe(true);
  expect(state.lastBulk).toEqual({
    ids: ["cat-1", "cat-2"],
    available: false,
  });
  await expect(page.getByText("Elementos marcados como no disponibles.")).toBeVisible();
  await expect(page.getByText("0 seleccionados")).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Seleccionar Tacos al pastor" }),
  ).not.toBeChecked();
  const cards = page.locator('[data-slot="catalog-item"]');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText("No disponible");
  await expect(cards.nth(1)).toContainText("No disponible");
});
