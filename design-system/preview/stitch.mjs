#!/usr/bin/env node
/**
 * Request Wasistant page designs from Stitch using the official SDK.
 *
 * This script is intentionally only invoked by the manually dispatched Stitch
 * workflow. It never runs during static-fixture preparation.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import manifest from "./manifest.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(here, "../..");
const outputRoot = path.resolve(process.env.STITCH_OUTPUT_DIR ?? path.join(repositoryRoot, "artifacts/stitch"));
const manifestPath = path.join(outputRoot, "manifest.json");
const sdkVersion = "0.4.0";

function fail(message) {
  throw new Error(`[stitch] ${message}`);
}

function parsePromptSelection(value) {
  const input = (value || manifest.stitchPromptNumbers.join(",")).trim();
  if (!input) fail("STITCH_PROMPTS cannot be empty");
  const numbers = [];
  for (const part of input.split(",").map((item) => item.trim()).filter(Boolean)) {
    const range = part.match(/^(\d+)-(\d+)$/)?.slice(1).map(Number);
    if (range) {
      const [start, end = start] = range;
      if (end < start || start < 0 || end > 21) fail(`invalid prompt range: ${part}`);
      for (let number = start; number <= end; number += 1) numbers.push(number);
    } else if (/^\d+$/.test(part)) {
      numbers.push(Number(part));
    } else {
      fail(`invalid prompt selection: ${part}`);
    }
  }
  const unique = [...new Set(numbers)].sort((a, b) => a - b);
  if (unique.length !== numbers.length) fail("STITCH_PROMPTS contains duplicate prompts");
  if (unique.some((number) => number < 0 || number > 21)) fail("prompt numbers must be between 0 and 21");
  return unique;
}

function parseDeviceType(value) {
  const device = (value || "DESKTOP").trim().toUpperCase();
  if (!["DESKTOP", "MOBILE", "TABLET", "AGNOSTIC"].includes(device)) fail(`invalid STITCH_DEVICE_TYPE: ${device}`);
  return device;
}

async function loadPromptSources() {
  const [master, sequential] = await Promise.all([
    readFile(path.join(repositoryRoot, "DESIGN.md"), "utf8"),
    readFile(path.join(repositoryRoot, "STITCH-PROMPTS.md"), "utf8"),
  ]);
  // Include the unnumbered final-polish heading as a sentinel so Prompt 21
  // does not accidentally absorb that separate section.
  const headings = [...sequential.matchAll(/^## (?:PROMPT (\d+)\s+—|Final polish prompt).*$/gm)];
  const sources = new Map();
  for (let index = 0; index < headings.length; index += 1) {
    const heading = headings[index];
    if (heading[1] === undefined) continue;
    const number = Number(heading[1]);
    const start = heading.index;
    const end = index + 1 < headings.length ? headings[index + 1].index : sequential.length;
    const body = sequential.slice(start, end).replace(/\n---\s*$/g, "").trim();
    sources.set(number, {
      text: number === 0 ? master.trim() : body,
      source: number === 0 ? "DESIGN.md" : "STITCH-PROMPTS.md",
      sha256: createHash("sha256").update(number === 0 ? master.trim() : body).digest("hex"),
    });
  }
  return sources;
}

function defaultPlan(promptNumbers, deviceType, useManifestDevices) {
  if (!useManifestDevices || (deviceType !== "DESKTOP" && deviceType !== "MOBILE")) {
    return promptNumbers.map((prompt) => ({ prompt, device: deviceType }));
  }
  const plan = [];
  for (const prompt of promptNumbers) {
    const devices = [...new Set(manifest.screens
      .filter((screen) => screen.stitch && screen.prompts.includes(prompt))
      .map((screen) => screen.device))];
    // A prompt with no primary fixture still gets one explicit request.
    for (const device of devices.length > 0 ? devices : [deviceType]) plan.push({ prompt, device });
  }
  return plan;
}

function safeFilename(value) {
  return String(value).replace(/[^a-zA-Z0-9_-]/g, "_");
}

function stitchErrorDetails(error) {
  if (error?.code !== "CLARIFICATION_REQUIRED") {
    return { message: error?.message ?? String(error) };
  }
  const question = typeof error.clarification?.question === "string"
    ? error.clarification.question
    : error?.message || "Unknown clarification question";
  const suggestions = Array.isArray(error.clarification?.suggestions)
    ? error.clarification.suggestions
      .filter((item) => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
    : [];
  const lines = [error?.message || "Stitch asked a clarification question instead of generating a screen"];
  if (suggestions.length > 0) lines.push(`Suggested replies: ${suggestions.join(" | ")}`);
  lines.push("No retry was attempted.");
  return { message: lines.join("\n"), clarification: { question, suggestions } };
}

async function writeArtifact(artifact) {
  await mkdir(outputRoot, { recursive: true });
  await writeFile(manifestPath, `${JSON.stringify(artifact, null, 2)}\n`, "utf8");
}

const STITCH_DOWNLOAD_HOSTS = new Set([
  "stitch.googleapis.com",
  "staging-stitch.sandbox.googleapis.com",
]);

function isStitchDownloadUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:"
      && STITCH_DOWNLOAD_HOSTS.has(parsed.hostname)
      && parsed.pathname.startsWith("/v1/")
      && parsed.pathname.endsWith(":download");
  } catch {
    return false;
  }
}

function isGoogleSignInUrl(value, baseUrl) {
  try {
    return new URL(value, baseUrl).hostname === "accounts.google.com";
  } catch {
    return false;
  }
}

async function downloadAsset(url, destination, label, apiKey) {
  if (!url || typeof url !== "string") fail(`${label}: Stitch returned an empty download URL`);
  const stitchDownload = isStitchDownloadUrl(url);
  if (stitchDownload && !apiKey) fail(`${label}: STITCH_API_KEY is required for this download URL`);

  let response;
  try {
    response = await fetch(url, {
      // Never forward the API key to a redirect target on another host.
      redirect: stitchDownload ? "manual" : "follow",
      headers: stitchDownload ? { "X-Goog-Api-Key": apiKey } : undefined,
    });
  } catch {
    fail(`${label}: download request failed`);
  }
  // A manual redirect exposes its destination in Location even though the
  // response itself is not ok. Check both that destination and a followed
  // response URL before reporting a generic HTTP status error.
  const redirectLocation = response.headers.get("location");
  if ((redirectLocation && isGoogleSignInUrl(redirectLocation, url))
    || (response.url && isGoogleSignInUrl(response.url, url))) {
    fail(`${label}: download requires Google sign-in`);
  }
  if (!response.ok) fail(`${label}: download failed with HTTP ${response.status}`);

  let bytes;
  if (stitchDownload) {
    // Stitch DownloadFile returns JSON: HTML is UTF-8 dataString, while
    // images carry base64 dataString plus imageMetadata.
    let payload;
    try {
      payload = await response.json();
    } catch {
      fail(`${label}: Stitch download returned invalid JSON`);
    }
    if (typeof payload?.dataString !== "string") {
      fail(`${label}: Stitch download response has no dataString`);
    }
    bytes = payload.imageMetadata
      ? Buffer.from(payload.dataString, "base64")
      : Buffer.from(payload.dataString, "utf8");
  } else {
    bytes = Buffer.from(await response.arrayBuffer());
  }
  if (bytes.length === 0) fail(`${label}: download was empty`);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
  return { bytes: bytes.length, contentType: response.headers.get("content-type") ?? "unknown" };
}

async function main() {
  // Validate before importing the SDK or making any network request.
  const apiKey = process.env.STITCH_API_KEY?.trim();
  if (!apiKey) fail("STITCH_API_KEY is required. Set it in the GitHub Actions secret before dispatching this workflow.");
  const projectIdInput = process.env.STITCH_PROJECT_ID_INPUT?.trim();
  const projectIdEnvironment = process.env.STITCH_PROJECT_ID?.trim();
  const suppliedProjectId = (projectIdInput || projectIdEnvironment || "").replace(/^projects\//, "");
  const projectIdSource = projectIdInput ? "workflow-input" : projectIdEnvironment ? "STITCH_PROJECT_ID" : "create-project";
  const promptNumbers = parsePromptSelection(process.env.STITCH_PROMPTS);
  const deviceSetting = process.env.STITCH_DEVICE_TYPE?.trim();
  const requestedDevice = parseDeviceType(deviceSetting);
  const useManifestDevices = !deviceSetting;
  const modelId = process.env.STITCH_MODEL_ID?.trim() || undefined;
  if (modelId && !["GEMINI_3_PRO", "GEMINI_3_FLASH", "GEMINI_3_1_PRO"].includes(modelId)) fail(`invalid STITCH_MODEL_ID: ${modelId}`);

  const promptSources = await loadPromptSources();
  const missing = promptNumbers.filter((number) => !promptSources.has(number));
  if (missing.length > 0) fail(`missing prompt source(s): ${missing.join(", ")}`);
  const plan = defaultPlan(promptNumbers, requestedDevice, useManifestDevices);
  if (plan.length === 0) fail("the selected prompt plan is empty");
  await rm(path.join(outputRoot, "html"), { recursive: true, force: true });
  await rm(path.join(outputRoot, "screenshots"), { recursive: true, force: true });

  const artifact = {
    kind: "stitch-designs",
    status: "running",
    sdk: `@google/stitch-sdk@${sdkVersion}`,
    projectId: suppliedProjectId || null,
    projectIdSource: suppliedProjectId ? projectIdSource : "create-project",
    projectCreated: !suppliedProjectId,
    promptSelection: promptNumbers,
    deviceMode: useManifestDevices ? "manifest-primary-screens" : "explicit",
    requestedDevice: useManifestDevices ? "MANIFEST" : requestedDevice,
    plannedRequests: plan.length,
    modelId: modelId ?? null,
    fixtureOverrides: manifest.fixtureOverrides,
    note: "Stitch designs are proposals, not implemented application routes or integrations. Download URLs and API keys are not stored in this manifest.",
    screens: [],
  };
  await writeArtifact(artifact);

  // Dynamic import keeps the missing-key failure fast and makes the SDK a
  // runtime dependency of this manually dispatched path only.
  let client;
  let project;
  try {
    const { Stitch, StitchToolClient } = await import("@google/stitch-sdk");
    client = new StitchToolClient({ apiKey });
    const sdk = new Stitch(client);
    if (suppliedProjectId) {
      project = sdk.project(suppliedProjectId);
    } else {
      project = await sdk.createProject("Wasistant — restaurant-first Warm Operational SaaS");
      artifact.projectId = project.id || project.projectId;
      if (!artifact.projectId) fail("created project did not return a project ID");
      artifact.projectIdSource = "created";
      // Persist the ID before any paid generation request can fail.
      await writeArtifact(artifact);
    }

    for (const item of plan) {
      const source = promptSources.get(item.prompt);
      const generation = await project.generate(source.text, {
        deviceType: item.device,
        modelId,
      });
      // SDK 0.4.0 returns a Generation container. Keep the existing
      // one-screen-per-plan-item contract by selecting its first screen.
      const screen = generation?.first;
      if (!screen) fail(`prompt ${item.prompt}: generation returned no screen`);
      const screenId = screen.id || screen.screenId;
      if (!screenId) fail(`prompt ${item.prompt}: generated screen has no ID`);
      const base = `prompt-${String(item.prompt).padStart(2, "0")}-${item.device.toLowerCase()}-${safeFilename(screenId)}`;
      const htmlPath = path.join(outputRoot, "html", `${base}.html`);
      const imagePath = path.join(outputRoot, "screenshots", `${base}.png`);
      // Use URL accessors, not the SDK's unauthenticated content readers.
      // downloadAsset below remains responsible for Stitch credentials.
      const htmlUrl = await screen.getHtmlUrl();
      const imageUrl = await screen.getImageUrl();
      const html = await downloadAsset(htmlUrl, htmlPath, `prompt ${item.prompt} HTML`, apiKey);
      const image = await downloadAsset(imageUrl, imagePath, `prompt ${item.prompt} image`, apiKey);
      artifact.screens.push({
        prompt: item.prompt,
        device: item.device,
        screenId,
        html: path.relative(outputRoot, htmlPath),
        screenshot: path.relative(outputRoot, imagePath),
        htmlBytes: html.bytes,
        imageBytes: image.bytes,
        promptSource: source.source,
        promptSha256: source.sha256,
        status: "downloaded",
      });
      await writeArtifact(artifact);
      console.log(`Downloaded Stitch prompt ${item.prompt} (${item.device}) as ${screenId}`);
    }
    artifact.status = "completed";
    await writeArtifact(artifact);
    console.log(`Stitch run complete for project ${artifact.projectId}; manifest: ${path.relative(repositoryRoot, manifestPath)}`);
  } catch (error) {
    const details = stitchErrorDetails(error);
    artifact.status = "failed";
    artifact.error = details.message;
    if (details.clarification) artifact.clarification = details.clarification;
    await writeArtifact(artifact).catch(() => {});
    throw error;
  } finally {
    if (client) await client.close().catch(() => {});
  }
}

export { defaultPlan, downloadAsset, loadPromptSources, parsePromptSelection, stitchErrorDetails };

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  main().catch((error) => {
    console.error(error.stack ?? error.message);
    process.exitCode = 1;
  });
}
