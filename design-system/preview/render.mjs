#!/usr/bin/env node
/**
 * Render the CI-only static HTML design fixtures.
 *
 * No Next.js route, API, ACME component, or real integration is involved.
 * Generated files live under artifacts/ by default and are ignored by Git.
 */
import { mkdir, rm, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import manifest from "./manifest.mjs";
import { renderFixture } from "./templates.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(here, "../..");
const outputRoot = path.resolve(process.env.DESIGN_FIXTURE_OUTPUT_DIR ?? path.join(repositoryRoot, "artifacts/design-fixtures"));
const htmlDirectory = path.join(outputRoot, "html");

function assertManifest(value) {
  if (!value || !Array.isArray(value.screens) || value.screens.length === 0) {
    throw new Error("Design manifest must contain at least one screen");
  }
  if (!Array.isArray(value.routeGroups) || value.routeGroups.length !== 10) {
    throw new Error("Design manifest must preserve exactly ten proposed route groups");
  }
  const ids = new Set();
  for (const screen of value.screens) {
    if (!screen.id || ids.has(screen.id)) throw new Error(`Missing or duplicate screen id: ${screen.id ?? "<unknown>"}`);
    ids.add(screen.id);
    if (!["DESKTOP", "MOBILE"].includes(screen.device)) throw new Error(`${screen.id}: invalid device`);
    if (screen.device === "MOBILE" && (screen.width !== 375 || screen.height !== 812)) throw new Error(`${screen.id}: mobile viewport must be 375x812`);
    if (screen.device === "DESKTOP" && (screen.width !== 1440 || screen.height !== 1000)) throw new Error(`${screen.id}: desktop viewport must be 1440x1000`);
    if (!Number.isInteger(screen.width) || !Number.isInteger(screen.height)) throw new Error(`${screen.id}: invalid viewport`);
    if (!Array.isArray(screen.prompts) || screen.prompts.some((prompt) => !Number.isInteger(prompt) || prompt < 0)) throw new Error(`${screen.id}: invalid prompt reference`);
  }
}

async function main() {
  assertManifest(manifest);
  await rm(htmlDirectory, { recursive: true, force: true });
  await mkdir(htmlDirectory, { recursive: true });
  await copyFile(path.join(here, "preview.css"), path.join(htmlDirectory, "preview.css"));

  const renderedScreens = [];
  for (const screen of manifest.screens) {
    const html = renderFixture(screen);
    if (!html.includes('name="design-fixture"')) throw new Error(`${screen.id}: fixture marker missing`);
    const filename = `${screen.id}.html`;
    await writeFile(path.join(htmlDirectory, filename), html, "utf8");
    renderedScreens.push({
      ...screen,
      html: `html/${filename}`,
      screenshot: `screenshots/${screen.id}.png`,
    });
  }

  const index = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="design-fixture" content="true"><title>Wasistant design fixtures</title><link rel="stylesheet" href="./preview.css"></head><body><main class="main"><h1>Wasistant design fixtures</h1><p class="muted">CI-only static HTML. These are not application routes.</p><ul class="list">${renderedScreens.map((screen) => `<li class="list-item"><div class="list-item-main"><strong>${screen.id}</strong><span>${screen.title} · ${screen.width}×${screen.height}</span></div><a class="btn btn-secondary btn-small" href="./${screen.id}.html">Abrir</a></li>`).join("")}</ul></main></body></html>`;
  await writeFile(path.join(htmlDirectory, "index.html"), index, "utf8");

  const fixtureManifest = {
    kind: "static-design-fixtures",
    version: manifest.version,
    design: manifest.design,
    note: manifest.note,
    routeGroups: manifest.routeGroups,
    fixtureOverrides: manifest.fixtureOverrides,
    generatedBy: "design-system/preview/render.mjs",
    screens: renderedScreens,
  };
  await writeFile(path.join(outputRoot, "manifest.json"), `${JSON.stringify(fixtureManifest, null, 2)}\n`, "utf8");
  console.log(`Rendered ${renderedScreens.length} static fixtures to ${path.relative(repositoryRoot, htmlDirectory)}`);
  console.log(`Manifest: ${path.relative(repositoryRoot, path.join(outputRoot, "manifest.json"))}`);
}

main().catch((error) => {
  console.error(`[design-fixtures] ${error.stack ?? error.message}`);
  process.exitCode = 1;
});
