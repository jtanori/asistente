import { expect, test } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3010";

const PROJECTS = [
  {
    id: "acme-ui",
    name: "ACME-UI",
    href: "https://github.com/jtanori/acme-ui",
  },
  {
    id: "secretweaver",
    name: "SecretWeaver",
    href: "https://github.com/jtanori/SecretSurfer",
  },
  {
    id: "rust-admin",
    name: "Rust-Admin",
    href: "https://github.com/jtanori/rust-admin",
  },
] as const;

const LEGAL_LINKS = [
  { href: "/privacy-policy", label: "Privacidad" },
  { href: "/terms", label: "Términos" },
  { href: "/data-rights", label: "Tus derechos" },
] as const;

test("open-source landing is public, lists verified projects and keeps legal navigation", async ({
  page,
}) => {
  await page.goto("/open-source");

  await expect(page).toHaveURL(`${BASE_URL}/open-source`);
  await expect(page.locator("h1")).toHaveText("Código abierto");
  await expect(
    page.getByRole("heading", { name: "Proyectos", exact: true }),
  ).toBeVisible();
  await expect(page.locator('[data-slot="public-pages"]')).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Secciones", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Cuenta" })).toHaveCount(0);

  const nav = page.getByRole("navigation", { name: "Páginas públicas" });
  for (const link of LEGAL_LINKS) {
    await expect(nav.getByRole("link", { name: link.label })).toHaveAttribute(
      "href",
      link.href,
    );
  }

  for (const project of PROJECTS) {
    const card = page.locator(`[data-project="${project.id}"]`);
    await expect(card.getByRole("heading", { name: project.name })).toBeVisible();
    const repoLink = card.getByRole("link", { name: new RegExp(project.name) });
    await expect(repoLink).toHaveAttribute("href", project.href);
    await expect(repoLink).toHaveAttribute("target", "_blank");
    await expect(repoLink).toHaveAttribute("rel", "noopener noreferrer");
  }

  await nav.getByRole("link", { name: "Términos" }).click();
  await expect(page).toHaveURL(`${BASE_URL}/terms`);
  await expect(page.locator("h1")).toHaveText("Términos del servicio");
});

test("open-source landing trailing slash resolves without login", async ({
  page,
}) => {
  await page.goto("/open-source/");

  await expect(page.locator("h1")).toHaveText("Código abierto");
  expect(new URL(page.url()).pathname.replace(/\/$/, "")).toBe("/open-source");
});

test("open-source landing renders English copy when locale is stored", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("ab.ui.locale.v1", "en");
  });
  await page.goto("/open-source");

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("h1")).toHaveText("Open source");
  await expect(
    page.getByText("These are some of our other open-source projects."),
  ).toBeVisible();
  await expect(page.locator('[data-project="acme-ui"]')).toContainText(
    "Design system compatible with shadcn/ui, built on OKLCH tokens, CVA and Radix UI.",
  );
  await expect(
    page.locator('[data-project="secretweaver"]').getByRole("link"),
  ).toHaveAttribute(
    "aria-label",
    "View on GitHub: SecretWeaver repository (opens in a new tab)",
  );
});

test("open-source landing does not overflow on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/open-source");

  await expect(page.locator("h1")).toBeVisible();
  for (const project of PROJECTS) {
    await expect(page.locator(`[data-project="${project.id}"]`)).toBeVisible();
  }
  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(noOverflow).toBe(true);
});
