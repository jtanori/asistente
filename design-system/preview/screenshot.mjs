#!/usr/bin/env node
/**
 * Capture the generated static fixtures with Playwright.
 *
 * Chromium comes from the npm-hosted @sparticuz/chromium package (or an
 * explicit CHROMIUM_PATH), not the Playwright CDN. No application server or
 * backend is started by this script.
 */
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium as playwrightChromium } from "@playwright/test";
import chromiumPack, { inflate } from "@sparticuz/chromium";

const here = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(here, "../..");
const outputRoot = path.resolve(process.env.DESIGN_FIXTURE_OUTPUT_DIR ?? path.join(repositoryRoot, "artifacts/design-fixtures"));
const manifestPath = path.join(outputRoot, "manifest.json");
const screenshotDirectory = path.join(outputRoot, "screenshots");

async function loadFixtureManifest() {
  try {
    return JSON.parse(await readFile(manifestPath, "utf8"));
  } catch (error) {
    throw new Error(`Design fixture manifest is missing. Run pnpm design:fixtures first (${error.message})`);
  }
}

async function provisionChromium() {
  const executablePath = process.env.CHROMIUM_PATH || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || await chromiumPack.executablePath();
  // @sparticuz/chromium extracts al2023.tar.br only on Amazon Linux. Ubuntu
  // CI needs the same bundled libraries explicitly for the dynamic loader.
  const require = createRequire(import.meta.url);
  const modulePath = require.resolve("@sparticuz/chromium");
  const binDirectory = path.resolve(path.dirname(modulePath), "../bin");
  await inflate(path.join(binDirectory, "al2023.tar.br"));
  const libraryDirectory = path.join("/tmp", "al2023", "lib");
  process.env.LD_LIBRARY_PATH = [libraryDirectory, process.env.LD_LIBRARY_PATH].filter(Boolean).join(":");
  return executablePath;
}

async function capture(screen, browser) {
  const context = await browser.newContext({
    viewport: { width: screen.width, height: screen.height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const browserErrors = [];
  page.on("pageerror", (error) => browserErrors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(`console: ${message.text()}`);
  });

  try {
    const htmlPath = path.resolve(outputRoot, screen.html);
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });
    await page.locator("h1").first().waitFor({ state: "visible" });
    await page.evaluate(async () => {
      if (document.fonts) await document.fonts.ready;
    });
    // Full-page capture should not leave a fixed mobile nav over the metrics.
    // Preserve normal flow for the header/save bar and place the nav at the
    // document end only in the captured rendering; the HTML fixture is unchanged.
    await page.addStyleTag({ content: "body{position:relative!important}.topbar,.savebar{position:relative!important}.bottom-nav{position:absolute!important}" });
    const dimensions = await page.evaluate(() => ({
      viewportWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
    }));
    if (dimensions.scrollWidth > dimensions.viewportWidth + 1) {
      const offenders = await page.evaluate(() => [...document.querySelectorAll("body *")]
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return { tag: element.tagName.toLowerCase(), className: typeof element.className === "string" ? element.className : "", left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width) };
        })
        .filter((element) => element.right > window.innerWidth + 1 || element.left < -1)
        .slice(0, 8));
      throw new Error(`${screen.id}: unexpected horizontal overflow (${dimensions.scrollWidth}px > ${dimensions.viewportWidth}px); offenders: ${JSON.stringify(offenders)}`);
    }
    if (browserErrors.length > 0) throw new Error(`${screen.id}: ${browserErrors.join("; ")}`);
    const screenshotPath = path.resolve(outputRoot, screen.screenshot);
    await mkdir(path.dirname(screenshotPath), { recursive: true });
    await page.screenshot({ path: screenshotPath, fullPage: true });
    const { size } = await stat(screenshotPath);
    return {
      ...screen,
      captured: true,
      status: "captured",
      screenshotBytes: size,
      dimensions,
    };
  } finally {
    await context.close();
  }
}

async function main() {
  const fixtureManifest = await loadFixtureManifest();
  await rm(screenshotDirectory, { recursive: true, force: true });
  await mkdir(screenshotDirectory, { recursive: true });

  const executablePath = await provisionChromium();
  const browser = await playwrightChromium.launch({
    executablePath,
    args: [...chromiumPack.args, "--no-sandbox", "--disable-dev-shm-usage"],
    headless: true,
  });

  const capturedScreens = [];
  let failure = null;
  try {
    for (const screen of fixtureManifest.screens) {
      capturedScreens.push(await capture(screen, browser));
      console.log(`Captured ${screen.id} (${screen.width}x${screen.height})`);
    }
  } catch (error) {
    failure = error;
  } finally {
    await browser.close();
  }

  const capturedById = new Map(capturedScreens.map((screen) => [screen.id, screen]));
  const screens = fixtureManifest.screens.map((screen) => capturedById.get(screen.id) ?? { ...screen, captured: false, status: "not-captured" });
  const resultManifest = {
    ...fixtureManifest,
    kind: "static-design-fixtures",
    status: failure ? "failed" : "completed",
    capturedScreens: capturedScreens.length,
    totalScreens: fixtureManifest.screens.length,
    screens,
    screenshots: screens.filter((screen) => screen.captured).map((screen) => ({
      id: screen.id,
      path: screen.screenshot,
      width: screen.width,
      height: screen.height,
      dimensions: screen.dimensions,
      bytes: screen.screenshotBytes,
    })),
    ...(failure ? { error: failure.message } : {}),
  };
  await writeFile(manifestPath, `${JSON.stringify(resultManifest, null, 2)}\n`, "utf8");
  if (failure) throw failure;
  console.log(`Captured ${capturedScreens.length} screenshots to ${path.relative(repositoryRoot, screenshotDirectory)}`);
}

main().catch((error) => {
  console.error(`[design-screenshots] ${error.stack ?? error.message}`);
  process.exitCode = 1;
});
