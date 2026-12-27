#!/usr/bin/env node
/**
 * Request Wasistant page designs from Stitch using the official SDK.
 *
 * This script is intentionally only invoked by the manually dispatched Stitch
 * workflow. It never runs during static-fixture preparation.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, rm, unlink, writeFile } from "node:fs/promises";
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

export function redactSensitiveText(value, apiKey) {
  let text = String(value ?? "");
  if (apiKey) text = text.split(apiKey).join("[redacted-api-key]");
  text = text.replace(/https?:\/\/[^\s"'<>)]+/gi, "[redacted-url]");
  text = text.replace(/\bBearer\s+\S+/gi, "Bearer [redacted]");
  return text;
}

export async function writeJsonAtomic(filePath, data) {
  await mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp-${process.pid}-${Math.random().toString(16).slice(2)}`;
  try {
    await writeFile(tempPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
    await rename(tempPath, filePath);
  } catch (error) {
    await unlink(tempPath).catch(() => {});
    throw error;
  }
}

async function writeArtifact(artifact) {
  await writeJsonAtomic(manifestPath, artifact);
}

const STITCH_DOWNLOAD_HOSTS = new Set([
  "stitch.googleapis.com",
  "staging-stitch.sandbox.googleapis.com",
]);

function getKey(obj, camel, snake) {
  if (!obj || typeof obj !== "object") return undefined;
  if (obj[camel] !== undefined) return obj[camel];
  if (snake && obj[snake] !== undefined) return obj[snake];
  return undefined;
}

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

export function normalizeFileRef(ref) {
  if (!ref) return null;
  if (typeof ref === "string") {
    return /^https?:\/\//i.test(ref) ? { downloadUrl: ref } : { name: ref };
  }
  if (typeof ref !== "object") return null;
  return {
    downloadUrl: getKey(ref, "downloadUrl", "download_url") || null,
    fileContentBase64: getKey(ref, "fileContentBase64", "file_content_base64") || null,
    name: ref.name || null,
    mimeType: getKey(ref, "mimeType", "mime_type") || null,
  };
}

function hasRefContent(ref) {
  const file = normalizeFileRef(ref);
  return Boolean(file && (file.name || file.downloadUrl || file.fileContentBase64));
}

function looksLikeHtml(text) {
  return typeof text === "string" && /<[a-z!]/i.test(text);
}

function looksBase64(text) {
  if (typeof text !== "string") return false;
  const trimmed = text.trim();
  if (trimmed.length < 64) return false;
  if (trimmed.includes("<") || trimmed.includes(" ")) return false;
  return /^[A-Za-z0-9+/=\r\n]+$/.test(trimmed);
}

function decodeBase64Payload(text) {
  const raw = String(text || "").trim();
  const comma = raw.startsWith("data:") ? raw.indexOf(",") : -1;
  const payload = comma >= 0 ? raw.slice(comma + 1) : raw;
  return Buffer.from(payload, "base64");
}

export function parseDownloadFileResult(res, kind) {
  if (res === null || res === undefined) return null;
  if (res instanceof Uint8Array) return { buffer: Buffer.from(res) };
  if (typeof res === "string") {
    const trimmed = res.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return parseDownloadFileResult(JSON.parse(trimmed), kind);
      } catch {
        /* fall through */
      }
    }
    if (kind === "html" && looksLikeHtml(trimmed)) return { buffer: Buffer.from(trimmed, "utf8") };
    if (trimmed.startsWith("data:") || looksBase64(trimmed)) {
      try {
        return { buffer: decodeBase64Payload(trimmed) };
      } catch {
        /* fall through */
      }
    }
    return { buffer: Buffer.from(trimmed, "utf8") };
  }
  if (typeof res !== "object") return null;
  if (Array.isArray(res.content)) {
    const texts = res.content
      .filter((c) => c && c.type === "text" && typeof c.text === "string")
      .map((c) => c.text)
      .join("");
    if (texts) return parseDownloadFileResult(texts, kind);
  }
  const obj = res.file && typeof res.file === "object" ? res.file : res;
  const metaMime = (obj.imageMetadata && (obj.imageMetadata.mimeType || obj.imageMetadata.mime_type))
    || getKey(obj, "mimeType", "mime_type")
    || null;
  if (typeof obj.dataString === "string") {
    const isImage = kind === "image" || Boolean(obj.imageMetadata) || Boolean(metaMime?.startsWith?.("image/"));
    return {
      buffer: isImage ? decodeBase64Payload(obj.dataString) : Buffer.from(obj.dataString, "utf8"),
      mime: metaMime,
    };
  }
  const b64Candidates = [
    getKey(obj, "fileContentBase64", "file_content_base64"),
    obj.imageBase64,
    obj.contentBase64,
    obj.content_base64,
    obj.base64,
    typeof obj.image === "string" ? obj.image : null,
  ];
  for (const candidate of b64Candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return { buffer: decodeBase64Payload(candidate), mime: metaMime };
    }
  }
  const url = getKey(obj, "downloadUrl", "download_url") || obj.url || null;
  if (url) return { url };
  const content = obj.html !== undefined
    ? obj.html
    : obj.content !== undefined
      ? obj.content
      : obj.text !== undefined
        ? obj.text
        : obj.data !== undefined
          ? obj.data
          : obj.code;
  if (typeof content === "string") {
    if (kind === "html" && looksLikeHtml(content)) {
      return { buffer: Buffer.from(content, "utf8"), mime: metaMime };
    }
    if (content.startsWith("data:") || looksBase64(content)) {
      return { buffer: decodeBase64Payload(content), mime: metaMime };
    }
    return { buffer: Buffer.from(content, "utf8"), mime: metaMime };
  }
  return null;
}

async function downloadFromUrl(url, label, apiKey, fetchImpl = fetch) {
  if (!url || typeof url !== "string") fail(`${label}: empty download URL`);
  const stitchDownload = isStitchDownloadUrl(url);
  if (stitchDownload && !apiKey) fail(`${label}: STITCH_API_KEY is required for this download URL`);

  let response;
  try {
    response = await fetchImpl(url, {
      // Never forward the API key to a redirect target on another host.
      redirect: stitchDownload ? "manual" : "follow",
      headers: stitchDownload ? { "X-Goog-Api-Key": apiKey } : undefined,
    });
  } catch {
    fail(`${label}: download request failed`);
  }
  const redirectLocation = response.headers?.get?.("location");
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
  return { bytes: bytes.length, buffer: bytes, contentType: response.headers?.get?.("content-type") ?? "unknown" };
}

export async function downloadAsset(url, destination, label, apiKey, fetchImpl = fetch) {
  const downloaded = await downloadFromUrl(url, label, apiKey, fetchImpl);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, downloaded.buffer);
  return { bytes: downloaded.bytes, contentType: downloaded.contentType };
}

async function writeDownloaded(destination, buffer) {
  if (!buffer || buffer.length === 0) fail("download was empty");
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, buffer);
  return buffer.length;
}

/**
 * Resolve screenshot/htmlCode refs from the screen payload, asking get_screen
 * when the generation response did not include complete references.
 */
export async function resolveScreenAssets(client, screen, projectId, screenId) {
  let raw = screen?.data && typeof screen.data === "object" ? screen.data : {};
  let screenshotRef = raw.screenshot ?? null;
  let htmlRef = raw.htmlCode ?? raw.html_code ?? null;
  if (client?.callTool && (!hasRefContent(screenshotRef) || !hasRefContent(htmlRef))) {
    try {
      const got = await client.callTool("get_screen", {
        projectId,
        screenId,
        name: `projects/${projectId}/screens/${screenId}`,
      });
      if (got && typeof got === "object") {
        raw = { ...raw, ...got };
        htmlRef = got.htmlCode ?? got.html_code ?? htmlRef ?? raw.htmlCode ?? raw.html_code;
        screenshotRef = got.screenshot ?? screenshotRef ?? raw.screenshot;
      }
    } catch {
      // Fall through: the SDK URL accessors may still provide fresh URLs.
    }
  }
  return { screenshotRef, htmlRef };
}

/**
 * Download one Stitch screen asset. Order: inline base64/resource-name via
 * download_file MCP tool -> signed downloadUrl fallback. Does not log secrets.
 */
export async function downloadStitchAsset({
  client,
  ref,
  kind,
  destination,
  label,
  apiKey,
  fetchImpl = fetch,
  urlFallback,
}) {
  const file = normalizeFileRef(ref);
  if (!file) fail(`${label}: Stitch did not provide a file reference`);

  const attempts = [];
  if (file.fileContentBase64) {
    try {
      const buffer = decodeBase64Payload(file.fileContentBase64);
      const bytes = await writeDownloaded(destination, buffer);
      return { bytes, source: "inline:fileContentBase64", mime: file.mimeType || null };
    } catch (error) {
      attempts.push(`inline (${redactSensitiveText(error.message, apiKey)})`);
    }
  }

  if (file.name && typeof client?.callTool === "function") {
    try {
      const raw = await client.callTool("download_file", { name: file.name });
      const parsed = parseDownloadFileResult(raw, kind);
      if (!parsed) throw new Error(`download_file returned no ${kind} content`);
      if (parsed.buffer) {
        const bytes = await writeDownloaded(destination, parsed.buffer);
        return {
          bytes,
          source: "download_file",
          resourceName: file.name,
          mime: parsed.mime || file.mimeType || null,
        };
      }
      if (parsed.url) {
        const fetched = await downloadFromUrl(parsed.url, label, apiKey, fetchImpl);
        const bytes = await writeDownloaded(destination, fetched.buffer);
        return {
          bytes,
          source: "download_file:url",
          resourceName: file.name,
          mime: file.mimeType || null,
        };
      }
      throw new Error(`download_file returned no usable ${kind} content`);
    } catch (error) {
      attempts.push(`download_file (${redactSensitiveText(error.message, apiKey)})`);
    }
  }

  if (file.downloadUrl) {
    try {
      const fetched = await downloadFromUrl(file.downloadUrl, label, apiKey, fetchImpl);
      const bytes = await writeDownloaded(destination, fetched.buffer);
      return {
        bytes,
        source: "downloadUrl",
        resourceName: file.name || null,
        mime: file.mimeType || null,
      };
    } catch (error) {
      attempts.push(`downloadUrl (${redactSensitiveText(error.message, apiKey)})`);
    }
  }

  if (typeof urlFallback === "function") {
    try {
      const fallbackUrl = await urlFallback();
      if (fallbackUrl) {
        const fetched = await downloadFromUrl(fallbackUrl, label, apiKey, fetchImpl);
        const bytes = await writeDownloaded(destination, fetched.buffer);
        return {
          bytes,
          source: "urlAccessor",
          resourceName: file.name || null,
          mime: file.mimeType || null,
        };
      }
      attempts.push("urlAccessor (no download URL returned)");
    } catch (error) {
      attempts.push(`urlAccessor (${redactSensitiveText(error.message, apiKey)})`);
    }
  }

  if (attempts.length > 0) {
    fail(`${label}: Stitch download failed via ${attempts.join(" and ")}`);
  }
  fail(`${label}: Stitch file reference has no resource name, inline content, or download URL`);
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
  if (modelId && !["GEMINI_3_PRO", "GEMINI_3_FLASH", "GEMINI_3_1_PRO", "GEMINI_3_8_FLASH", "GEMINI_3_5_FLASH_LITE"].includes(modelId)) {
    fail(`invalid STITCH_MODEL_ID: ${modelId}`);
  }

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
      project = await sdk.createProject("Wasistant — restaurant-first Warm Hospitality Operations");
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
      const projectId = screen.projectId || generation?.raw?.projectId || project.id || artifact.projectId;
      const base = `prompt-${String(item.prompt).padStart(2, "0")}-${item.device.toLowerCase()}-${safeFilename(screenId)}`;
      const htmlPath = path.join(outputRoot, "html", `${base}.html`);
      const imagePath = path.join(outputRoot, "screenshots", `${base}.png`);
      const entry = {
        prompt: item.prompt,
        device: item.device,
        screenId,
        promptSource: source.source,
        promptSha256: source.sha256,
        html: path.relative(outputRoot, htmlPath),
        screenshot: path.relative(outputRoot, imagePath),
        status: "generated",
      };
      // Persist the screen id/status before downloading so a paid generation is
      // recoverable if an asset transfer fails.
      artifact.screens.push(entry);
      await writeArtifact(artifact);

      const refs = await resolveScreenAssets(client, screen, projectId, screenId);
      const assetJobs = [
        {
          kind: "html",
          destination: htmlPath,
          ref: refs.htmlRef,
          urlFallback: () => screen.getHtmlUrl(),
          label: `prompt ${item.prompt} HTML`,
        },
        {
          kind: "image",
          destination: imagePath,
          ref: refs.screenshotRef,
          urlFallback: () => screen.getImageUrl(),
          label: `prompt ${item.prompt} image`,
        },
      ];
      let htmlError = null;
      let imageError = null;
      for (const job of assetJobs) {
        try {
          let ref = job.ref;
          if (!hasRefContent(ref)) {
            ref = { downloadUrl: await job.urlFallback() };
          }
          const downloaded = await downloadStitchAsset({
            client,
            ref,
            kind: job.kind,
            destination: job.destination,
            label: job.label,
            apiKey,
            urlFallback: job.urlFallback,
          });
          if (job.kind === "html") {
            entry.htmlBytes = downloaded.bytes;
            entry.htmlSource = downloaded.source;
          } else {
            entry.imageBytes = downloaded.bytes;
            entry.imageSource = downloaded.source;
          }
        } catch (error) {
          const message = redactSensitiveText(error.message, apiKey);
          if (job.kind === "html") {
            htmlError = new Error(message);
            entry.htmlError = message;
          } else {
            imageError = new Error(message);
            entry.imageError = message;
          }
        }
      }
      if (htmlError || imageError) {
        entry.status = "download_failed";
        await writeArtifact(artifact);
        fail(
          `${entry.status} for prompt ${item.prompt} (${item.device}) screen ${screenId}: ` +
            [htmlError?.message, imageError?.message].filter(Boolean).join("; ")
        );
      }
      entry.status = "downloaded";
      await writeArtifact(artifact);
      console.log(`Downloaded Stitch prompt ${item.prompt} (${item.device}) as ${screenId}`);
    }
    artifact.status = "completed";
    await writeArtifact(artifact);
    console.log(`Stitch run complete for project ${artifact.projectId}; manifest: ${path.relative(repositoryRoot, manifestPath)}`);
  } catch (error) {
    const details = stitchErrorDetails(error);
    artifact.status = "failed";
    artifact.error = redactSensitiveText(details.message, apiKey);
    if (details.clarification) artifact.clarification = details.clarification;
    await writeArtifact(artifact).catch(() => {});
    throw new Error(artifact.error);
  } finally {
    if (client) await client.close().catch(() => {});
  }
}

export { defaultPlan, loadPromptSources, parsePromptSelection, stitchErrorDetails };

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  main().catch((error) => {
    const apiKey = process.env.STITCH_API_KEY?.trim();
    const output = error.stack ?? error.message;
    console.error(redactSensitiveText(output, apiKey));
    process.exitCode = 1;
  });
}
