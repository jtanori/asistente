import { expect, test, type Page } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";
const NOW = "2026-12-27T12:00:00.000Z";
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

const VALID_SETTINGS = {
  entityName: "Wasistant, S.A. de C.V.",
  address: "Calle 1, Hermosillo, Sonora, 83000",
  websiteUrl: "https://wasistant.com",
  arcoEmail: "privacidad@wasistant.com",
  arcoFormUrl: "https://wasistant.com/arco",
  arcoAddress: "Calle 1, Hermosillo, Sonora, 83000",
  privacyPhone: "+521555000000",
  dpoName: "Unidad de Privacidad",
  dpoEmail: "dpo@wasistant.com",
  dpoPhone: "+521555000000",
  noticeUrl: "https://app.wasistant.com/privacy-policy",
  lastUpdated: "2026-12-22",
  internationalTransferDetails: "Estados Unidos, con cláusulas contractuales.",
};

const VALID_DOCUMENTS = {
  "privacy-policy": {
    es: "Aviso de {{legal.entityName}} en {{legal.noticeUrl}}.",
    en: "Notice of {{legal.entityName}} at {{legal.noticeUrl}}.",
  },
  terms: {
    es: "Términos de {{legal.entityName}}.",
    en: "Terms of {{legal.entityName}}.",
  },
  "data-rights": {
    es: "Derechos ARCO de {{legal.entityName}}; contacto {{legal.dpoName}}.",
    en: "ARCO rights of {{legal.entityName}}; contact {{legal.dpoName}}.",
  },
};

interface LegalContent {
  settings: Record<string, string>;
  documents: Record<string, { es?: string | null; en?: string | null }>;
}

interface LegalMockState {
  platformRole: "admin" | "legal" | null;
  meUserId: string;
  meTenantId: string;
  content: LegalContent | null;
  status: "draft" | "approved";
  approvalMode: string | null;
  saveIssues?: Array<{ path: string; message: string }>;
  approveIssues?: Array<{ path: string; message: string }>;
  lastPut?: unknown;
  approveCalls: number;
}

function initialState(): LegalMockState {
  return {
    platformRole: "admin",
    meUserId: "user-1",
    meTenantId: "tenant-1",
    content: {
      settings: { ...VALID_SETTINGS },
      documents: structuredClone(VALID_DOCUMENTS),
    },
    status: "draft",
    approvalMode: null,
    approveCalls: 0,
  };
}

async function mockApi(page: Page, state: LegalMockState): Promise<void> {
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

    if (path === "me") {
      return json(200, {
        user: {
          id: state.meUserId,
          email: `${state.meUserId}@demo.local`,
          fullName: state.meUserId === "user-1" ? "Dueño Demo" : "Otra Sesión",
          role: "owner",
          platformRole: state.platformRole,
          tenantId: state.meTenantId,
          tenantName: state.meTenantId === "tenant-1" ? "Casa Prueba" : "Casa Dos",
          tenantTimezone: "America/Hermosillo",
        },
      });
    }
    if (path === "dashboard/health") return json(200, OPERATIONAL_HEALTH);
    if (path === "settings" && method === "GET") {
      return json(200, {
        published: null,
        publishedVersion: null,
        draft: null,
        draftVersion: null,
      });
    }
    if (path === "platform/legal" && method === "GET") {
      if (!state.platformRole) return json(403, { error: "forbidden" });
      return json(200, {
        platformRole: state.platformRole,
        content: state.content,
        status: state.status,
        approvalMode: state.approvalMode,
        approvedAt: null,
        analysis: { unknown: [], unresolved: [], missingDocuments: [] },
      });
    }
    if (path === "platform/legal" && method === "PUT") {
      if (!state.platformRole) return json(403, { error: "forbidden" });
      const body = request.postDataJSON() as LegalContent;
      state.lastPut = body;
      if (state.saveIssues && state.saveIssues.length > 0) {
        return json(422, {
          error: "validation_failed",
          issues: state.saveIssues,
        });
      }
      state.content = body;
      state.status = "draft";
      state.approvalMode = null;
      return json(200, {
        ok: true,
        content: body,
        status: "draft",
        analysis: { unknown: [], unresolved: [], missingDocuments: [] },
        updatedAt: NOW,
      });
    }
    if (path === "platform/legal/approve" && method === "POST") {
      if (!state.platformRole) return json(403, { error: "forbidden" });
      state.approveCalls += 1;
      if (state.approveIssues && state.approveIssues.length > 0) {
        return json(422, {
          error: "validation_failed",
          issues: state.approveIssues,
        });
      }
      state.status = "approved";
      state.approvalMode =
        state.platformRole === "admin" ? "self_approved" : "legal_reviewer";
      return json(200, {
        ok: true,
        status: "approved",
        approvalMode: state.approvalMode,
        approvedAt: NOW,
      });
    }
    return json(404, { error: "not_mocked", path });
  });
}

test.beforeEach(async ({ page }) => {
  await page.context().addCookies([
    { name: "ab_token", value: "e2e-session", url: BASE_URL },
  ]);
});

test("legal editor renders ACME shell, fields, document/locale tabs, placeholders and preview", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings/legal");

  await expect(page.getByRole("heading", { name: "Contenido legal" })).toBeVisible();
  await expect(page.locator('[data-slot="page-layout"]')).toBeVisible();
  await expect(page.locator('[data-slot="page-card"]')).toHaveCount(2);
  const legalSections = page.getByRole("navigation", { name: "Secciones legales" });
  await expect(legalSections.getByRole("link", { name: "Datos legales" })).toHaveAttribute(
    "href",
    "#legal-data",
  );
  await expect(
    legalSections.getByRole("link", { name: "Documentos legales" }),
  ).toHaveAttribute("href", "#legal-documents");
  const shellNav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await expect(shellNav.getByRole("link", { name: "Sistema" })).toHaveAttribute(
    "href",
    "/settings",
  );
  await expect(shellNav.getByRole("link", { name: "Legal", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByText("DRAFT", { exact: true })).toBeVisible();
  await expect(page.getByText(/Guardar actualiza el contenido vigente/)).toBeVisible();

  for (const label of [
    "Razón social completa",
    "Domicilio completo",
    "URL del sitio web",
    "Correo ARCO",
    "URL del formulario ARCO",
    "Domicilio para solicitudes ARCO",
    "Teléfono de contacto / privacidad",
    "Encargado de protección de datos / departamento",
    "Correo del encargado de protección de datos",
    "Teléfono del encargado de protección de datos",
    "URL del aviso de privacidad integral",
    "Última actualización",
    "Detalle de transferencias internacionales",
  ]) {
    await expect(page.getByLabel(label)).toBeVisible();
  }
  await expect(page.getByLabel("Razón social completa")).toHaveValue(
    "Wasistant, S.A. de C.V.",
  );

  const docTabs = page.getByRole("tablist", { name: "Documentos legales" });
  await expect(docTabs.getByRole("tab", { name: "Privacidad" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(docTabs.getByRole("tab", { name: "Términos" })).toBeVisible();
  await expect(docTabs.getByRole("tab", { name: "Tus derechos" })).toBeVisible();

  const localeTabs = page.getByRole("tablist", { name: "Idioma del documento" });
  await expect(localeTabs.getByRole("tab", { name: "Español (ES)" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(localeTabs.getByRole("tab", { name: "English (EN)" })).toBeVisible();

  const markdown = page.getByLabel("Markdown — Privacidad (ES)");
  await expect(markdown).toHaveValue(
    "Aviso de {{legal.entityName}} en {{legal.noticeUrl}}.",
  );
  const preview = page.locator('[data-slot="legal-preview"]');
  await expect(preview).toContainText("Aviso de Wasistant, S.A. de C.V.");
  await expect(preview).toContainText("Español");

  await markdown.fill("Contacto: ");
  await markdown.evaluate((element) => {
    const textarea = element as HTMLTextAreaElement;
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  });
  await page.getByRole("button", { name: "{{legal.dpoName}}" }).click();
  await expect(markdown).toHaveValue("Contacto: {{legal.dpoName}}");
  await expect(page.getByText("Tienes cambios sin guardar")).toBeVisible();

  await localeTabs.getByRole("tab", { name: "English (EN)" }).click();
  await expect(page.getByLabel("Markdown — Privacidad (EN)")).toHaveValue(
    "Notice of {{legal.entityName}} at {{legal.noticeUrl}}.",
  );
  await docTabs.getByRole("tab", { name: "Términos" }).click();
  await expect(page.getByLabel("Markdown — Términos (EN)")).toHaveValue(
    "Terms of {{legal.entityName}}.",
  );
  await page
    .getByRole("tablist", { name: "Idioma del documento" })
    .getByRole("tab", { name: "Español (ES)" })
    .click();
  await expect(page.getByLabel("Markdown — Términos (ES)")).toHaveValue(
    "Términos de {{legal.entityName}}.",
  );
});

test("saving legal changes resets DRAFT and admin self-approval uses confirmation dialog", async ({
  page,
}) => {
  const state = initialState();
  state.status = "approved";
  state.approvalMode = "legal_reviewer";
  await mockApi(page, state);
  await page.goto("/settings/legal");

  await expect(page.getByText("Aprobado (revisor legal)")).toBeVisible();
  const approveButton = page.getByRole("button", {
    name: "Aprobar contenido legal",
    exact: true,
  });
  await expect(approveButton).toBeEnabled();

  await page.getByLabel("Razón social completa").fill("Nueva Razón Social");
  await expect(approveButton).toBeDisabled();
  await expect(approveButton).toHaveAttribute(
    "title",
    "Guarda los cambios antes de aprobar",
  );

  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect.poll(() => state.lastPut).toBeTruthy();
  expect(
    (state.lastPut as { settings: Record<string, string> }).settings.entityName,
  ).toBe("Nueva Razón Social");
  await expect(
    page.getByRole("status").filter({ hasText: "Guardado. El contenido vigente quedó en DRAFT" }),
  ).toBeVisible();
  await expect(page.getByText("DRAFT", { exact: true })).toBeVisible();
  await expect(approveButton).toBeEnabled();

  await approveButton.click();
  const dialog = page.getByRole("alertdialog", {
    name: "Confirmar aprobación del contenido legal",
  });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("autorrevisión de admin");
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).toHaveCount(0);
  expect(state.approveCalls).toBe(0);

  await approveButton.click();
  await expect(dialog).toBeVisible();
  await dialog
    .getByRole("button", { name: "Aprobar contenido legal", exact: true })
    .click();
  await expect.poll(() => state.approveCalls).toBe(1);
  await expect(
    page.getByRole("status").filter({ hasText: "Aprobado por admin (autorrevisión)" }),
  ).toBeVisible();
  await expect(page.getByText("Aprobado (autorrevisión admin)")).toBeVisible();
});

test("legal reviewer approval preserves legal_reviewer mode", async ({ page }) => {
  const state = initialState();
  state.platformRole = "legal";
  await mockApi(page, state);
  await page.goto("/settings/legal");

  await page
    .getByRole("button", { name: "Aprobar contenido legal", exact: true })
    .click();
  const dialog = page.getByRole("alertdialog", {
    name: "Confirmar aprobación del contenido legal",
  });
  await expect(dialog).toContainText(
    "Confirmo que revisé el contenido legal y los placeholders están completos.",
  );
  await expect(dialog).not.toContainText("autorrevisión de admin");
  await dialog
    .getByRole("button", { name: "Aprobar contenido legal", exact: true })
    .click();
  await expect.poll(() => state.approveCalls).toBe(1);
  expect(state.approvalMode).toBe("legal_reviewer");
  await expect(
    page.getByRole("status").filter({ hasText: "Aprobado por revisor legal" }),
  ).toBeVisible();
  await expect(page.getByText("Aprobado (revisor legal)")).toBeVisible();
});

test("legal analysis surfaces missing docs, unknown and unresolved placeholders and server issues", async ({
  page,
}) => {
  const state = initialState();
  state.content = {
    settings: { ...VALID_SETTINGS, dpoName: "" },
    documents: {
      "privacy-policy": {
        es: "Aviso de {{legal.entityName}} con {{legal.nope}} y {{legal.dpoName}}.",
        en: "Notice of {{legal.entityName}}.",
      },
      "data-rights": {
        es: "Derechos ARCO de {{legal.entityName}}.",
        en: "ARCO rights of {{legal.entityName}}.",
      },
    },
  };
  state.saveIssues = [
    {
      path: "documents.privacy-policy.es",
      message: "Unknown placeholder legal.nope",
    },
  ];
  state.approveIssues = [
    {
      path: "documents.privacy-policy.es",
      message: "Unresolved placeholders block approval",
    },
  ];
  await mockApi(page, state);
  await page.goto("/settings/legal");

  await expect(
    page.getByText("Placeholders desconocidos: legal.nope. Al guardar serán rechazados."),
  ).toBeVisible();
  await expect(
    page.getByText(/Placeholders sin dato .*: dpoName\./),
  ).toBeVisible();
  await expect(
    page.getByText(/Documentos sin contenido: Términos/),
  ).toBeVisible();

  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "documents.privacy-policy.es: Unknown placeholder legal.nope" }),
  ).toBeVisible();

  state.saveIssues = undefined;
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Guardado. El contenido vigente quedó en DRAFT" }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Aprobar contenido legal", exact: true })
    .click();
  const dialog = page.getByRole("alertdialog", {
    name: "Confirmar aprobación del contenido legal",
  });
  await dialog
    .getByRole("button", { name: "Aprobar contenido legal", exact: true })
    .click();
  await expect.poll(() => state.approveCalls).toBe(1);
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "documents.privacy-policy.es: Unresolved placeholders block approval" }),
  ).toBeVisible();
  await expect(page.getByText("DRAFT", { exact: true })).toBeVisible();
});

test("legal editor guards unsaved changes on shell navigation and can save draft before leaving", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings/legal");

  await page.getByLabel("Razón social completa").fill("Cambio sin guardar");
  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Sistema" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Cambios sin guardar" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Seguir editando" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(`${BASE_URL}/settings/legal`);
  await expect(page.getByLabel("Razón social completa")).toHaveValue(
    "Cambio sin guardar",
  );
  expect(state.lastPut).toBeUndefined();

  await page
    .getByRole("navigation", { name: "Secciones", exact: true })
    .getByRole("link", { name: "Sistema" })
    .click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar borrador y salir" }).click();
  await expect.poll(() => state.lastPut).toBeTruthy();
  expect(
    (state.lastPut as { settings: Record<string, string> }).settings.entityName,
  ).toBe("Cambio sin guardar");
  await expect(page).toHaveURL(`${BASE_URL}/settings`);
  await expect(page.getByRole("heading", { name: "Sistema" })).toBeVisible();
});

test("legal editor session guard blocks saving after a session switch", async ({
  page,
}) => {
  const state = initialState();
  await mockApi(page, state);
  await page.goto("/settings/legal");

  await page.getByLabel("Razón social completa").fill("Cambio de sesión");
  state.meUserId = "user-2";
  state.meTenantId = "tenant-2";
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Tu sesión cambió. Recarga la página para continuar." }),
  ).toBeVisible();
  expect(state.lastPut).toBeUndefined();
  await expect(page.getByRole("button", { name: "Recargar página" })).toBeVisible();
});

test("settings and legal settings share page layout width and section navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const state = initialState();
  await mockApi(page, state);

  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Sistema" })).toBeVisible();
  const rootLayout = page.locator('[data-slot="page-layout"]');
  await expect(rootLayout).toBeVisible();
  const rootBox = await rootLayout.boundingBox();
  await expect(page.locator('[data-slot="settings-tabs-nav"]')).toHaveCount(0);
  const shellNav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await expect(shellNav.getByRole("link", { name: "Sistema" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(
    shellNav.getByRole("link", { name: "Legal", exact: true }),
  ).toHaveAttribute("href", "/settings/legal");

  await page.goto("/settings/legal");
  await expect(page.getByRole("heading", { name: "Contenido legal" })).toBeVisible();
  const legalLayout = page.locator('[data-slot="page-layout"]');
  await expect(legalLayout).toBeVisible();
  const legalBox = await legalLayout.boundingBox();
  expect(Math.round(legalBox?.width ?? 0)).toBe(Math.round(rootBox?.width ?? 0));

  await expect(page.locator('[data-slot="settings-tabs-nav"]')).toHaveCount(0);
  const legalShellNav = page.getByRole("navigation", { name: "Secciones", exact: true });
  await expect(legalShellNav.getByRole("link", { name: "Legal", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(
    legalShellNav.getByRole("link", { name: "Sistema" }),
  ).toHaveAttribute("href", "/settings");
  await expect(page.locator('[data-slot="page-card"]')).toHaveCount(2);
});

test("legal editor does not overflow on mobile", async ({ page }) => {
  const state = initialState();
  await mockApi(page, state);

  for (const viewport of [
    { width: 360, height: 800 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/settings/legal");
    await expect(page.getByRole("heading", { name: "Contenido legal" })).toBeVisible();
    await expect(page.getByLabel("Razón social completa")).toBeVisible();
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(noOverflow, `${viewport.width}px legal editor`).toBe(true);
  }
});
