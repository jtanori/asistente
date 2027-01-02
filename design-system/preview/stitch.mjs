#!/usr/bin/env node
/**
 * Request Wasistant page designs from Stitch using the official SDK.
 *
 * This script is intentionally only invoked by the manually dispatched Stitch
 * workflow. It never runs during static-fixture preparation.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, unlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import manifest from "./manifest.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(here, "../..");
const outputRoot = path.resolve(process.env.STITCH_OUTPUT_DIR ?? path.join(repositoryRoot, "artifacts/stitch"));
const manifestPath = path.join(outputRoot, "manifest.json");
const sdkVersion = "0.4.0";

function fail(message) {
  throw new Error(`[stitch] ${message}`);
}

const PROMPT_SETS = {
  legacy: {
    id: "legacy",
    masterPath: "DESIGN.md",
    promptsPath: "STITCH-PROMPTS.md",
    defaultPromptSelection: manifest.stitchPromptNumbers.join(","),
    minPrompt: 0,
    maxPrompt: 21,
    requireExistingProject: false,
    allowedDevices: ["DESKTOP", "MOBILE", "TABLET", "AGNOSTIC"],
  },
  "dashboard-redesign": {
    id: "dashboard-redesign",
    masterPath: null,
    promptsPath: "docs/design/stitch-dashboard-redesign/PROMPTS.md",
    defaultPromptSelection: "1-8",
    minPrompt: 1,
    maxPrompt: 8,
    requireExistingProject: true,
    allowedDevices: ["DESKTOP"],
  },
  "dashboard-redesign-v2": {
    id: "dashboard-redesign-v2",
    masterPath: null,
    designMdPath: "docs/design/stitch-dashboard-redesign-v2/DESIGN.md",
    promptsPath: "docs/design/stitch-dashboard-redesign-v2/PROMPTS.md",
    defaultPromptSelection: "1-12",
    minPrompt: 1,
    maxPrompt: 12,
    requireExistingProject: false,
    allowedDevices: ["DESKTOP"],
    projectTitle: "Wasistant Dashboard Redesign v2 — 2027-01-01",
  },
  "visual-direction": {
    id: "visual-direction",
    masterPath: null,
    promptsPath: "docs/design/stitch-visual-direction/PROMPTS.md",
    defaultPromptSelection: "1-2",
    minPrompt: 1,
    maxPrompt: 2,
    requireExistingProject: false,
    allowedDevices: ["DESKTOP"],
    requiresDirection: true,
  },
  "warm-coral-merged": {
    id: "warm-coral-merged",
    masterPath: null,
    designMdPath: "docs/design/stitch-warm-coral-merged/DESIGN.md",
    tailwindConfigPath: "docs/design/stitch-warm-coral-merged/tailwind.config.js",
    promptsPath: "docs/design/stitch-warm-coral-merged/PROMPTS.md",
    defaultPromptSelection: "1-3",
    minPrompt: 1,
    maxPrompt: 3,
    requireExistingProject: false,
    allowedDevices: ["DESKTOP"],
    projectTitle: "Wasistant — Merged Warm Coral Candidate — 2027-01-01",
  },
  "warm-coral-final": {
    id: "warm-coral-final",
    masterPath: null,
    designMdPath: "docs/design/stitch-warm-coral-final/DESIGN.md",
    tailwindConfigPath: "docs/design/stitch-warm-coral-final/tailwind.config.js",
    promptsPath: "docs/design/stitch-warm-coral-final/PROMPTS.md",
    defaultPromptSelection: "1-12",
    minPrompt: 1,
    maxPrompt: 61,
    requireExistingProject: false,
    allowedDevices: ["DESKTOP"],
    projectTitle: "Wasistant — Warm Coral Hospitality (Frozen) — 2027-01-01",
  },
};

export const VISUAL_DIRECTIONS = {
  "01": {
    id: "01",
    slug: "warm-coral",
    name: "Warm Coral",
    projectTitle: "Wasistant Direction 01 — Warm Coral — 2027-01-01",
    designMdPath: "docs/design/stitch-visual-direction/DESIGN-01-warm-coral.md",
    tailwindConfigPath: "docs/design/stitch-visual-direction/tailwind-01-warm-coral.js",
  },
  "02": {
    id: "02",
    slug: "terracotta-hospitality",
    name: "Terracotta Hospitality",
    projectTitle: "Wasistant Direction 02 — Terracotta Hospitality — 2027-01-01",
    designMdPath: "docs/design/stitch-visual-direction/DESIGN-02-terracotta-hospitality.md",
    tailwindConfigPath: "docs/design/stitch-visual-direction/tailwind-02-terracotta-hospitality.js",
  },
  "03": {
    id: "03",
    slug: "charcoal-coral",
    name: "Charcoal & Coral",
    projectTitle: "Wasistant Direction 03 — Charcoal & Coral — 2027-01-01",
    designMdPath: "docs/design/stitch-visual-direction/DESIGN-03-charcoal-coral.md",
    tailwindConfigPath: "docs/design/stitch-visual-direction/tailwind-03-charcoal-coral.js",
  },
};

function getPromptSet(id) {
  const promptSet = PROMPT_SETS[id || "legacy"];
  if (!promptSet) fail(`invalid STITCH_PROMPT_SET: ${id}`);
  return promptSet;
}

function parsePromptSelection(value, options = {}) {
  const promptSet = options.promptSet ?? PROMPT_SETS.legacy;
  const input = (value || promptSet.defaultPromptSelection).trim();
  const min = promptSet.minPrompt;
  const max = promptSet.maxPrompt;
  if (!input) fail("STITCH_PROMPTS cannot be empty");
  const numbers = [];
  for (const part of input.split(",").map((item) => item.trim()).filter(Boolean)) {
    const range = part.match(/^(\d+)-(\d+)$/)?.slice(1).map(Number);
    if (range) {
      const [start, end = start] = range;
      if (end < start || start < min || end > max) fail(`invalid prompt range: ${part}`);
      for (let number = start; number <= end; number += 1) numbers.push(number);
    } else if (/^\d+$/.test(part)) {
      numbers.push(Number(part));
    } else {
      fail(`invalid prompt selection: ${part}`);
    }
  }
  const unique = [...new Set(numbers)].sort((a, b) => a - b);
  if (unique.length !== numbers.length) fail("STITCH_PROMPTS contains duplicate prompts");
  if (unique.some((number) => number < min || number > max)) {
    fail(`prompt numbers must be between ${min} and ${max}`);
  }
  return unique;
}

function parseDeviceType(value) {
  const device = (value || "DESKTOP").trim().toUpperCase();
  if (!["DESKTOP", "MOBILE", "TABLET", "AGNOSTIC"].includes(device)) fail(`invalid STITCH_DEVICE_TYPE: ${device}`);
  return device;
}

export function resolveRunConfig(env = process.env) {
  const mode = (env.STITCH_MODE || "generate").trim().toLowerCase();
  if (!["generate", "inspect", "edit"].includes(mode)) fail(`invalid STITCH_MODE: ${mode}`);
  const promptSet = getPromptSet((env.STITCH_PROMPT_SET || "legacy").trim());
  const projectModeInput = (env.STITCH_PROJECT_MODE || "auto").trim().toLowerCase();
  if (!["auto", "existing", "new-canvas"].includes(projectModeInput)) {
    fail(`invalid STITCH_PROJECT_MODE: ${projectModeInput}`);
  }
  const projectIdInput = env.STITCH_PROJECT_ID_INPUT?.trim();
  const projectIdEnvironment = env.STITCH_PROJECT_ID?.trim();
  let suppliedProjectId = (projectIdInput || projectIdEnvironment || "").replace(/^projects\//, "");
  let projectIdSource = projectIdInput
    ? "workflow-input"
    : projectIdEnvironment
      ? "STITCH_PROJECT_ID"
      : "create-project";

  let direction = null;
  let directionConfig = null;
  if (promptSet.requiresDirection) {
    direction = (env.STITCH_DIRECTION || "").trim();
    directionConfig = VISUAL_DIRECTIONS[direction];
    if (!directionConfig) {
      fail(`STITCH_PROMPT_SET=${promptSet.id} requires STITCH_DIRECTION=01, 02, or 03`);
    }
  }

  let projectMode = projectModeInput;
  let createCanvasProject = false;
  const isCanvasV2Set = promptSet.id === "dashboard-redesign-v2"
    || promptSet.id === "visual-direction"
    || promptSet.id === "warm-coral-merged"
    || promptSet.id === "warm-coral-final";
  if (isCanvasV2Set) {
    if (mode !== "generate" && projectModeInput === "new-canvas") {
      fail(`STITCH_PROMPT_SET=${promptSet.id} only supports project_mode=new-canvas in generate mode`);
    }
    if (mode === "inspect" || mode === "edit") {
      projectMode = "existing";
    } else if (projectModeInput === "auto") {
      fail(
        `STITCH_PROMPT_SET=${promptSet.id} requires STITCH_PROJECT_MODE=new-canvas ` +
          `(new seeded Canvas project) or existing (with a ${promptSet.id} project ID)`
      );
    } else if (projectModeInput === "new-canvas") {
      if (projectIdInput) {
        fail(
          `STITCH_PROJECT_MODE=new-canvas does not accept an explicit project_id; ` +
            "leave it blank so a new Canvas project is recorded"
        );
      }
      suppliedProjectId = "";
      projectIdSource = "create-canvas-v2";
      createCanvasProject = true;
    } else if (!suppliedProjectId) {
      fail(`STITCH_PROJECT_MODE=existing for ${promptSet.id} requires a Stitch project ID`);
    }
  } else {
    if (projectModeInput === "new-canvas") {
      fail(
        "STITCH_PROJECT_MODE=new-canvas is only supported for STITCH_PROMPT_SET=dashboard-redesign-v2, visual-direction, warm-coral-merged, or warm-coral-final"
      );
    }
    projectMode = "existing";
  }
  if (mode === "inspect" && !suppliedProjectId) {
    fail("STITCH_MODE=inspect requires an existing Stitch project ID; project creation is disabled");
  }
  if (mode === "edit" && !suppliedProjectId) {
    fail("STITCH_MODE=edit requires an existing Stitch project ID");
  }
  if (mode === "generate" && promptSet.requireExistingProject && !suppliedProjectId) {
    fail(
      `STITCH_PROMPT_SET=${promptSet.id} requires an existing Stitch project ID; ` +
        "creating a new project is disabled for this sequence"
    );
  }
  const deviceSetting = env.STITCH_DEVICE_TYPE?.trim();
  const requestedDevice = parseDeviceType(deviceSetting);
  if (!promptSet.allowedDevices.includes(requestedDevice)) {
    fail(
      `STITCH_PROMPT_SET=${promptSet.id} only supports ${promptSet.allowedDevices.join(", ")}; ` +
        `got STITCH_DEVICE_TYPE=${requestedDevice}`
    );
  }
  const promptNumbers = mode === "generate"
    ? parsePromptSelection(env.STITCH_PROMPTS, { promptSet })
    : [];
  const editNodeIds = mode === "edit"
    ? (env.STITCH_EDIT_NODE_IDS || "").split(",").map((item) => item.trim()).filter(Boolean)
    : [];
  const editPrompt = mode === "edit" ? (env.STITCH_EDIT_PROMPT || "").trim() : "";
  if (mode === "edit" && editNodeIds.length === 0) {
    fail("STITCH_MODE=edit requires STITCH_EDIT_NODE_IDS");
  }
  if (mode === "edit" && !editPrompt) {
    fail("STITCH_MODE=edit requires STITCH_EDIT_PROMPT");
  }
  const modelId = env.STITCH_MODEL_ID?.trim() || undefined;
  if (
    modelId &&
    !["GEMINI_3_PRO", "GEMINI_3_FLASH", "GEMINI_3_1_PRO", "GEMINI_3_8_FLASH", "GEMINI_3_5_FLASH_LITE"].includes(modelId)
  ) {
    fail(`invalid STITCH_MODEL_ID: ${modelId}`);
  }
  return {
    mode,
    promptSet,
    direction,
    directionConfig,
    projectMode,
    createCanvasProject,
    suppliedProjectId,
    projectIdSource,
    promptNumbers,
    editNodeIds,
    editPrompt,
    deviceSetting,
    requestedDevice,
    useManifestDevices: !deviceSetting,
    modelId,
  };
}

export async function loadPromptSources(options = {}) {
  const promptSet = typeof options === "string" ? getPromptSet(options) : (options.promptSet ?? PROMPT_SETS.legacy);
  const [master, sequential] = await Promise.all([
    promptSet.masterPath
      ? readFile(path.join(repositoryRoot, promptSet.masterPath), "utf8")
      : Promise.resolve(null),
    readFile(path.join(repositoryRoot, promptSet.promptsPath), "utf8"),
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
    const useMaster = number === 0 && master !== null;
    const text = useMaster ? master.trim() : body;
    sources.set(number, {
      text,
      source: useMaster ? promptSet.masterPath : promptSet.promptsPath,
      sha256: createHash("sha256").update(text).digest("hex"),
    });
  }
  return sources;
}

export const DEFAULT_STITCH_DEVICE = "DESKTOP";

function defaultPlan(promptNumbers, deviceType, useManifestDevices) {
  if (!useManifestDevices) {
    return promptNumbers.map((prompt) => ({ prompt, device: deviceType }));
  }
  // Current phase is desktop-only: blank/manifest planning never schedules
  // MOBILE fixtures unless the operator explicitly sets STITCH_DEVICE_TYPE.
  return promptNumbers.map((prompt) => ({ prompt, device: DEFAULT_STITCH_DEVICE }));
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
      // Stitch get_screen accepts only the resource name; sending extra
      // projectId/screenId fields makes the server reject the call.
      const got = await client.callTool("get_screen", {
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

function resolveV2BaseUrl(baseOverride) {
  const base = baseOverride ?? (process.env.STITCH_BASE_URL?.trim() || "https://stitch.googleapis.com/mcp");
  if (/\/mcp(?:\/v[12])?\/?$/.test(base)) return base.replace(/\/mcp(?:\/v[12])?\/?$/, "/mcp/v2");
  return `${base.replace(/\/$/, "")}/mcp/v2`;
}

export function extractCreatedProjectId(response) {
  if (!response || typeof response !== "object") return null;
  const candidates = [
    response.projectId,
    response.id,
    response.name,
    response.project?.projectId,
    response.project?.id,
    response.project?.name,
  ];
  for (const candidate of candidates) {
    if (typeof candidate !== "string" || !candidate.trim()) continue;
    const value = candidate.trim();
    if (value.startsWith("projects/")) return value.slice("projects/".length);
    if (/^[A-Za-z0-9_-]+$/.test(value)) return value;
  }
  return null;
}

async function bootstrapCanvasV2Project({ v2Client, promptSet, directionConfig, artifact }) {
  const projectTitle = directionConfig?.projectTitle ?? promptSet.projectTitle;
  const designMdPath = directionConfig?.designMdPath ?? promptSet.designMdPath;
  const tailwindConfigPath = directionConfig?.tailwindConfigPath ?? promptSet.tailwindConfigPath;
  if (!projectTitle || !designMdPath) {
    fail(`STITCH_PROMPT_SET=${promptSet.id} is missing bootstrap configuration`);
  }
  const created = await v2Client.callTool("project_create", { title: projectTitle });
  let projectId = extractCreatedProjectId(created);
  if (!projectId) {
    try {
      const listed = await v2Client.callTool("project_list", {});
      const projects = listed?.projects ?? listed?.projectList ?? listed;
      const match = Array.isArray(projects)
        ? projects.find((project) => (project?.title ?? project?.displayName) === projectTitle)
        : null;
      projectId = extractCreatedProjectId(match);
    } catch {
      // Fall through to the explicit failure below.
    }
  }
  if (!projectId) fail("V2 project_create did not return a project ID");
  artifact.projectId = projectId;
  artifact.projectIdSource = "created-canvas-v2";
  artifact.projectCreated = true;
  await writeArtifact(artifact);

  const designMd = (await readFile(path.join(repositoryRoot, designMdPath), "utf8")).trim();
  const files = [
    {
      path: "DESIGN.md",
      content: designMd,
      mimeType: "text/markdown",
    },
  ];
  let tailwindConfig = null;
  if (tailwindConfigPath) {
    tailwindConfig = (await readFile(path.join(repositoryRoot, tailwindConfigPath), "utf8")).trim();
    files.push({
      path: "tailwind.config.js",
      content: tailwindConfig,
      mimeType: "text/javascript",
    });
  }
  await v2Client.callTool("file_save", { projectId, files });
  await v2Client.callTool("canvas_add", {
    projectId,
    sourceUri: "DESIGN.md",
    sourceType: "DESIGN_SYSTEM",
    title: directionConfig
      ? `Wasistant — ${directionConfig.name} Direction`
      : "Wasistant — Design System v2",
  });
  artifact.designMd = {
    path: designMdPath,
    sha256: createHash("sha256").update(designMd).digest("hex"),
    seeded: true,
  };
  if (tailwindConfigPath && tailwindConfig) {
    artifact.tailwindConfig = {
      path: tailwindConfigPath,
      sha256: createHash("sha256").update(tailwindConfig).digest("hex"),
      seeded: true,
    };
  }
  await writeArtifact(artifact);
  const nodes = await listCanvasNodesV2(v2Client, projectId);
  if (!nodes.some((node) => node?.sourceUri === "DESIGN.md")) {
    fail("DESIGN.md was seeded but did not appear on the new Stitch canvas");
  }
  return projectId;
}

export async function loadTailwindConfig({ promptSet, directionConfig } = {}) {
  const configPath = directionConfig?.tailwindConfigPath ?? promptSet?.tailwindConfigPath;
  if (!configPath) return FALLBACK_TAILWIND_CONFIG;
  return (await readFile(path.join(repositoryRoot, configPath), "utf8")).trim();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function listCanvasNodesV2(v2Client, projectId) {
  const canvas = await v2Client.callTool("canvas_list", { projectId });
  const nodes = canvas?.nodes ?? canvas?.canvasNodes ?? canvas;
  return Array.isArray(nodes) ? nodes : [];
}

function nodeIdFromCanvasNode(node) {
  if (typeof node?.name === "string" && node.name.includes("/")) {
    return node.name.split("/").filter(Boolean).pop();
  }
  return node?.id ?? node?.canvasNodeId ?? null;
}

function summarizeV2Response(response, apiKey) {
  if (!response || typeof response !== "object") return null;
  const summary = {
    keys: Object.keys(response),
  };
  if (typeof response.responseText === "string") {
    summary.responseText = redactSensitiveText(response.responseText, apiKey).slice(0, 4000);
  }
  if (typeof response.conversationId === "string") summary.conversationId = response.conversationId;
  return summary;
}

function contentFromFileGet(response, targetPath) {
  const entries = response?.fileEntries ?? response?.files ?? [];
  if (!Array.isArray(entries) || entries.length === 0) return null;
  const entry = entries.find((item) => item?.path === targetPath) ?? entries[0];
  if (!entry || typeof entry !== "object") return null;
  const content = entry.content ?? entry.text ?? entry.data ?? null;
  if (typeof content !== "string") return null;
  return {
    content,
    mimeType: entry.mimeType ?? entry.mime_type ?? null,
    path: entry.path ?? targetPath,
  };
}

const FALLBACK_TAILWIND_CONFIG = `globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        canvas: "#F3F5F3",
        "on-canvas": "#24332F",
        workspace: "#F3F5F3",
        nav: "#EAF0EC",
        "nav-surface": "#EAF0EC",
        surface: "#FFFFFF",
        "on-surface": "#24332F",
        subtle: "#EEF3F0",
        selected: "#D6ECE8",
        "border-subtle": "#D7E1DC",
        "border-strong": "#C4D2CB",
        muted: "#5B6862",
        primary: "#0B766E",
        "on-primary": "#FFFFFF",
        "primary-hover": "#095B55",
        "primary-dark": "#095B55",
        "ai-soft": "#E4F3F0",
        "on-ai-soft": "#095B55",
        terracotta: "#9C4737",
        "on-terracotta": "#FFFFFF",
        "terracotta-hover": "#833A2D",
        "terracotta-soft": "#F8EBE6",
        "on-terracotta-soft": "#8A3D2E",
        "terracotta-decor": "#B85C4A",
        amber: "#B45309",
        warning: "#B45309",
        "amber-soft": "#FEF3C7",
        "warning-soft": "#FEF3C7",
        "on-amber-soft": "#5A3B00",
        "on-warning-soft": "#5A3B00",
        indigo: "#4338CA",
        human: "#4338CA",
        "indigo-soft": "#EEF2FF",
        "human-soft": "#EEF2FF",
        "on-indigo-soft": "#3730A3",
        "on-human-soft": "#3730A3",
        info: "#1D4ED8",
        "info-soft": "#E8EEFF",
        "on-info-soft": "#1E40AF",
        success: "#15803D",
        "on-success": "#FFFFFF",
        "success-soft": "#DDF3E4",
        "on-success-soft": "#136F36",
        destructive: "#B42318",
        "on-destructive": "#FFFFFF",
        "destructive-soft": "#FDE8E6",
        "on-destructive-soft": "#991B1B",
      },
      borderRadius: { xs: "4px", sm: "6px", md: "8px", lg: "8px", xl: "12px", DEFAULT: "8px" },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', "sans-serif"],
        headline: ['"Plus Jakarta Sans"', "sans-serif"],
        title: ['"Plus Jakarta Sans"', "sans-serif"],
        body: ['"Plus Jakarta Sans"', "sans-serif"],
        label: ['"Plus Jakarta Sans"', "sans-serif"],
      },
      fontSize: {
        display: ["30px", { lineHeight: "38px", fontWeight: "600" }],
        h1: ["24px", { lineHeight: "32px", fontWeight: "600" }],
        h2: ["19px", { lineHeight: "26px", fontWeight: "600" }],
        h3: ["15px", { lineHeight: "22px", fontWeight: "600" }],
        body: ["14px", { lineHeight: "20px", fontWeight: "400" }],
        secondary: ["13px", { lineHeight: "18px", fontWeight: "400" }],
        caption: ["12px", { lineHeight: "16px", fontWeight: "500" }],
        overline: ["11px", { lineHeight: "14px", fontWeight: "600" }],
      },
    },
  },
};`;

async function captureHtmlScreenshot(htmlPath, imagePath, options = {}) {
  const { chromium: playwrightChromium } = await import("@playwright/test");
  const html = await readFile(htmlPath, "utf8");
  const tailwindConfig = options.tailwindConfig ?? FALLBACK_TAILWIND_CONFIG;
  let previewPath = htmlPath;
  let previewTempPath = null;
  if (/<script[^>]+src=["'][^"']*tailwind\.config\.js["'][^>]*><\/script>/i.test(html)) {
    const inlined = html.replace(
      /<script[^>]+src=["'][^"']*tailwind\.config\.js["'][^>]*><\/script>/i,
      `<script id="stitch-tailwind-config">${tailwindConfig}</script>`,
    );
    previewTempPath = path.join(path.dirname(htmlPath), `${path.basename(htmlPath)}.preview.html`);
    await writeFile(previewTempPath, inlined, "utf8");
    previewPath = previewTempPath;
  }
  let browser;
  try {
    if (process.platform !== "linux") {
      browser = await playwrightChromium.launch({ headless: true });
    } else {
      const chromiumPackModule = await import("@sparticuz/chromium");
      const chromiumPack = chromiumPackModule.default;
      const { inflate } = chromiumPackModule;
      const executablePath = process.env.CHROMIUM_PATH
        || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
        || await chromiumPack.executablePath();
      const require = createRequire(import.meta.url);
      const modulePath = require.resolve("@sparticuz/chromium");
      const binDirectory = path.resolve(path.dirname(modulePath), "../bin");
      await inflate(path.join(binDirectory, "al2023.tar.br"));
      const libraryDirectory = path.join("/tmp", "al2023", "lib");
      process.env.LD_LIBRARY_PATH = [libraryDirectory, process.env.LD_LIBRARY_PATH].filter(Boolean).join(":");
      browser = await playwrightChromium.launch({
        executablePath,
        args: [...chromiumPack.args, "--no-sandbox", "--disable-dev-shm-usage"],
        headless: true,
      });
    }
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    await page.goto(pathToFileURL(path.resolve(previewPath)).href, {
      waitUntil: "load",
      timeout: 60_000,
    });
    await page.waitForTimeout(1500);
    await page.evaluate(async () => {
      if (document.fonts) await document.fonts.ready;
    });
    await page.screenshot({ path: imagePath, fullPage: true });
    await context.close();
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (previewTempPath) await rm(previewTempPath, { force: true }).catch(() => {});
  }
}

async function generateScreenV2({ v2Client, projectId, prompt, apiKey }) {
  const before = await listCanvasNodesV2(v2Client, projectId);
  const beforeNames = new Set(before.map((node) => node?.name).filter(Boolean));
  const hasDesignMd = before.some((node) => node?.sourceUri === "DESIGN.md");
  const args = { projectId, text: prompt };
  if (hasDesignMd) args.contextPaths = ["DESIGN.md"];

  let response = null;
  let sendError = null;
  try {
    response = await v2Client.callTool("conversation_send_message", args);
  } catch (error) {
    sendError = error;
  }

  let newScreens = [];
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const nodes = await listCanvasNodesV2(v2Client, projectId);
    newScreens = nodes.filter(
      (node) => node?.sourceType === "SCREEN" && !beforeNames.has(node?.name),
    );
    if (newScreens.length > 0) break;
    if (attempt < 19) await sleep(15_000);
  }
  if (newScreens.length === 0) {
    if (sendError) throw sendError;
    fail("Stitch V2 conversation produced no new SCREEN canvas node");
  }
  const node = newScreens[0];
  const screenId = nodeIdFromCanvasNode(node);
  if (!screenId) fail("Stitch V2 screen node has no canvas node ID");
  const fileResponse = await v2Client.callTool("file_get", {
    projectId,
    paths: [node.sourceUri],
  });
  const file = contentFromFileGet(fileResponse, node.sourceUri);
  if (!file) fail(`Stitch V2 file_get returned no content for ${node.sourceUri}`);
  return {
    screenId,
    node,
    html: file.content,
    summary: summarizeV2Response(response, apiKey),
    sendError: sendError ? redactSensitiveText(sendError.message, apiKey) : null,
  };
}

async function findProjectDesignSystem(client, projectId) {
  try {
    const response = await client.callTool("list_design_systems", { projectId });
    const first = (response?.designSystems ?? []).find((item) => item?.name || item?.assetId);
    if (!first) return null;
    const id = first.name || first.assetId;
    return id.startsWith("assets/") ? id : `assets/${id}`;
  } catch {
    return null;
  }
}

async function generateScreen({ client, project, projectId, prompt, deviceType, modelId, designSystem }) {
  if (!designSystem) {
    return project.generate(prompt, { deviceType, modelId });
  }
  const args = { projectId, prompt, deviceType, designSystem };
  if (modelId) args.modelId = modelId;
  const raw = await client.callTool("generate_screen_from_text", args);
  const firstRaw = (raw?.outputComponents ?? [])
    .flatMap((component) => component?.design?.screens ?? [])[0];
  if (!firstRaw) return { first: null, raw };
  const screenId = firstRaw.id || firstRaw.screenId;
  if (!screenId) return { first: null, raw };
  const screen = project.screen(screenId);
  screen.data = {
    ...(screen.data && typeof screen.data === "object" ? screen.data : {}),
    ...firstRaw,
    projectId,
  };
  return { first: screen, raw };
}

async function downloadScreenAssets({ client, screen, projectId, screenId, apiKey, jobs }) {
  const refs = await resolveScreenAssets(client, screen, projectId, screenId);
  const results = {};
  for (const job of jobs) {
    const ref = job.kind === "html" ? refs.htmlRef : refs.screenshotRef;
    try {
      let nextRef = ref;
      if (!hasRefContent(nextRef)) {
        nextRef = { downloadUrl: await job.urlFallback() };
      }
      const downloaded = await downloadStitchAsset({
        client,
        ref: nextRef,
        kind: job.kind,
        destination: job.destination,
        label: job.label,
        apiKey,
        urlFallback: job.urlFallback,
      });
      results[job.kind] = { ...downloaded, error: null };
    } catch (error) {
      results[job.kind] = { error: redactSensitiveText(error.message, apiKey) };
    }
  }
  return results;
}

async function runInspect({ apiKey, config }) {
  const { suppliedProjectId, projectIdSource, promptSet } = config;
  await rm(path.join(outputRoot, "inspect"), { recursive: true, force: true });
  const artifact = {
    kind: "stitch-inspect",
    status: "running",
    sdk: `@google/stitch-sdk@${sdkVersion}`,
    projectId: suppliedProjectId,
    projectIdSource,
    projectCreated: false,
    promptSet: promptSet.id,
    projectTitle: null,
    note: "Read-only Stitch project audit. Download URLs and API keys are not stored in this manifest.",
    screens: [],
  };
  await writeArtifact(artifact);

  let client;
  try {
    const { Stitch, StitchToolClient } = await import("@google/stitch-sdk");
    client = new StitchToolClient({ apiKey });
    const sdk = new Stitch(client);
    try {
      const projects = await sdk.projects();
      const listedProject = projects.find((item) => (item.id || item.projectId) === suppliedProjectId);
      artifact.projectTitle = listedProject?.title ?? null;
    } catch {
      // Project title is informational; get_project/list_screens below are authoritative.
    }
    try {
      const rawProject = await client.callTool("get_project", {
        name: `projects/${suppliedProjectId}`,
      });
      const meta = rawProject && typeof rawProject === "object" ? rawProject : {};
      artifact.projectTitle = meta.title ?? artifact.projectTitle;
      artifact.projectMeta = {
        title: meta.title ?? null,
        projectType: meta.projectType ?? null,
        deviceType: meta.deviceType ?? null,
        origin: meta.origin ?? null,
        visibility: meta.visibility ?? null,
        createTime: meta.createTime ?? null,
        updateTime: meta.updateTime ?? null,
        screenInstanceCount: Array.isArray(meta.screenInstances) ? meta.screenInstances.length : null,
        screenInstances: Array.isArray(meta.screenInstances)
          ? meta.screenInstances.slice(0, 30).map((instance) => ({
            id: instance.id ?? null,
            sourceScreen: instance.sourceScreen ?? null,
            type: instance.type ?? null,
            label: instance.label ?? null,
            hidden: instance.hidden ?? null,
          }))
          : null,
        hasDesignTheme: Boolean(meta.designTheme),
        designTheme: meta.designTheme ?? null,
      };
    } catch (error) {
      artifact.projectMetaError = redactSensitiveText(error.message, apiKey);
    }
    try {
      const designSystems = await client.callTool("list_design_systems", {
        projectId: suppliedProjectId,
      });
      artifact.designSystems = Array.isArray(designSystems?.designSystems)
        ? designSystems.designSystems.map((item) => ({
          name: item.name ?? null,
          title: item.title ?? item.displayName ?? null,
        }))
        : [];
    } catch (error) {
      artifact.designSystemsError = redactSensitiveText(error.message, apiKey);
    }
    if (artifact.projectMeta?.projectType === "DESIGN_V2") {
      let v2Client;
      try {
        v2Client = new StitchToolClient({ apiKey, baseUrl: resolveV2BaseUrl() });
        artifact.v2BaseUrl = resolveV2BaseUrl();
        const canvas = await v2Client.callTool("canvas_list", { projectId: suppliedProjectId });
        artifact.canvas = canvas?.nodes ?? canvas?.canvasNodes ?? canvas;
        const designNode = Array.isArray(artifact.canvas)
          ? artifact.canvas.find((node) => node?.sourceUri === "DESIGN.md" || node?.sourceType === "DESIGN_SYSTEM")
          : null;
        if (designNode) {
          const designFile = await v2Client.callTool("file_get", {
            projectId: suppliedProjectId,
            paths: ["DESIGN.md"],
          });
          artifact.designMdFile = designFile;
        }
      } catch (error) {
        artifact.canvasError = redactSensitiveText(error.message, apiKey);
      } finally {
        if (v2Client) await v2Client.close().catch(() => {});
      }
    }
    const project = sdk.project(suppliedProjectId);
    const screens = await project.screens();
    const isCanvasV2 = artifact.projectMeta?.projectType === "DESIGN_V2";
    for (let index = 0; index < screens.length; index += 1) {
      const listed = screens[index];
      const screenId = listed.id || listed.screenId;
      if (!screenId) continue;
      const base = `screen-${String(index + 1).padStart(2, "0")}-${safeFilename(screenId)}`;
      const htmlPath = path.join(outputRoot, "inspect", "html", `${base}.html`);
      const imagePath = path.join(outputRoot, "inspect", "screenshots", `${base}.png`);
      const screenName = listed.data?.name || `projects/${suppliedProjectId}/screens/${screenId}`;
      const entry = {
        screenId,
        resourceName: screenName,
        title: listed.title ?? null,
        html: path.relative(outputRoot, htmlPath),
        screenshot: isCanvasV2 ? null : path.relative(outputRoot, imagePath),
        status: "listed",
      };
      artifact.screens.push(entry);
      await writeArtifact(artifact);

      let screen = listed;
      try {
        const rawScreen = await client.callTool("get_screen", { name: screenName });
        if (rawScreen && typeof rawScreen === "object") {
          screen = project.screen(screenId);
          screen.data = { ...(listed.data ?? {}), ...rawScreen, projectId: suppliedProjectId };
          entry.title = rawScreen.title ?? entry.title;
        }
      } catch (error) {
        entry.getScreenError = redactSensitiveText(error.message, apiKey);
      }
      const assetJobs = [
        {
          kind: "html",
          destination: htmlPath,
          urlFallback: () => screen.getHtmlUrl(),
          label: `screen ${screenId} HTML`,
        },
      ];
      if (!isCanvasV2) {
        assetJobs.push({
          kind: "image",
          destination: imagePath,
          urlFallback: () => screen.getImageUrl(),
          label: `screen ${screenId} image`,
        });
      }
      const results = await downloadScreenAssets({
        client,
        screen,
        projectId: suppliedProjectId,
        screenId,
        apiKey,
        jobs: assetJobs,
      });
      if (results.html?.error) entry.htmlError = results.html.error;
      else {
        entry.htmlBytes = results.html.bytes;
        entry.htmlSource = results.html.source;
      }
      if (results.image?.error) entry.imageError = results.image.error;
      else if (results.image) {
        entry.imageBytes = results.image.bytes;
        entry.imageSource = results.image.source;
      }
      entry.status = entry.htmlError || entry.imageError ? "download_failed" : "downloaded";
      await writeArtifact(artifact);
      console.log(`Inspected Stitch screen ${screenId} (${entry.status})`);
    }
    artifact.status = artifact.screens.some((screen) => screen.status === "download_failed")
      ? "partial"
      : "completed";
    await writeArtifact(artifact);
    console.log(
      `Stitch inspect complete for project ${suppliedProjectId} (${artifact.screens.length} screens); ` +
        `manifest: ${path.relative(repositoryRoot, manifestPath)}`
    );
  } catch (error) {
    const details = stitchErrorDetails(error);
    artifact.status = "failed";
    artifact.error = redactSensitiveText(details.message, apiKey);
    await writeArtifact(artifact).catch(() => {});
    throw new Error(artifact.error);
  } finally {
    if (client) await client.close().catch(() => {});
  }
}

function normalizeCanvasNodeId(value) {
  const raw = String(value || "").trim();
  if (raw.startsWith("projects/") && raw.includes("/canvasNodes/")) {
    return raw.split("/").filter(Boolean).pop();
  }
  return raw;
}

async function runEdit({ apiKey, config }) {
  const {
    suppliedProjectId,
    projectIdSource,
    editNodeIds,
    editPrompt,
    promptSet,
    direction,
    directionConfig,
  } = config;
  const tailwindConfig = await loadTailwindConfig({ promptSet, directionConfig });
  const nodeIds = editNodeIds.map(normalizeCanvasNodeId);
  await rm(path.join(outputRoot, "edit"), { recursive: true, force: true });
  const artifact = {
    kind: "stitch-edit",
    status: "running",
    sdk: `@google/stitch-sdk@${sdkVersion}`,
    projectId: suppliedProjectId,
    projectIdSource,
    projectCreated: false,
    promptSet: promptSet.id,
    direction: direction ?? null,
    nodeIds,
    editPromptSha256: createHash("sha256").update(editPrompt).digest("hex"),
    note: "Targeted Stitch Canvas V2 edit. Download URLs and API keys are not stored in this manifest.",
    screens: [],
  };
  await writeArtifact(artifact);

  let v2Client;
  try {
    const { StitchToolClient } = await import("@google/stitch-sdk");
    v2Client = new StitchToolClient({ apiKey, baseUrl: resolveV2BaseUrl() });
    const before = await listCanvasNodesV2(v2Client, suppliedProjectId);
    const beforeById = new Map(before.map((node) => [nodeIdFromCanvasNode(node), node]));
    const beforeHashes = new Map();
    for (const id of nodeIds) {
      const node = beforeById.get(id);
      if (!node) fail(`Stitch edit target canvas node not found: ${id}`);
      const fileResponse = await v2Client.callTool("file_get", {
        projectId: suppliedProjectId,
        paths: [node.sourceUri],
      });
      const file = contentFromFileGet(fileResponse, node.sourceUri);
      if (!file) fail(`Stitch edit target file not readable: ${node.sourceUri}`);
      beforeHashes.set(id, createHash("sha256").update(file.content).digest("hex"));
    }
    const hasDesignMd = before.some((node) => node?.sourceUri === "DESIGN.md");
    let response = null;
    let sendError = null;
    try {
      const args = {
        projectId: suppliedProjectId,
        text: editPrompt,
        canvasNodeIds: nodeIds,
        waitForCompletion: true,
      };
      if (hasDesignMd) args.contextPaths = ["DESIGN.md"];
      response = await v2Client.callTool("conversation_send_message", args);
    } catch (error) {
      sendError = error;
    }
    artifact.v2Response = summarizeV2Response(response, apiKey);
    if (sendError) artifact.v2SendError = redactSensitiveText(sendError.message, apiKey);
    await writeArtifact(artifact);

    let updatedNodes = [];
    let updatedContents = new Map();
    let changed = false;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const nodes = await listCanvasNodesV2(v2Client, suppliedProjectId);
      const byId = new Map(nodes.map((node) => [nodeIdFromCanvasNode(node), node]));
      updatedNodes = nodeIds.map((id) => byId.get(id)).filter(Boolean);
      updatedContents = new Map();
      changed = updatedNodes.length === nodeIds.length;
      if (changed) {
        for (const node of updatedNodes) {
          const id = nodeIdFromCanvasNode(node);
          const fileResponse = await v2Client.callTool("file_get", {
            projectId: suppliedProjectId,
            paths: [node.sourceUri],
          });
          const file = contentFromFileGet(fileResponse, node.sourceUri);
          if (!file) {
            changed = false;
            break;
          }
          const hash = createHash("sha256").update(file.content).digest("hex");
          if (hash === beforeHashes.get(id)) {
            changed = false;
            break;
          }
          updatedContents.set(id, file.content);
        }
      }
      if (changed) break;
      if (attempt < 19) await sleep(15_000);
    }
    if (!changed) {
      if (sendError) throw sendError;
      fail("Stitch V2 edit did not persist to the target canvas node(s)");
    }

    for (const node of updatedNodes) {
      const screenId = nodeIdFromCanvasNode(node);
      const base = `edit-${safeFilename(screenId)}`;
      const htmlPath = path.join(outputRoot, "edit", "html", `${base}.html`);
      const imagePath = path.join(outputRoot, "edit", "screenshots", `${base}.png`);
      const entry = {
        screenId,
        canvasNodeName: node.name ?? null,
        sourceUri: node.sourceUri ?? null,
        html: path.relative(outputRoot, htmlPath),
        screenshot: path.relative(outputRoot, imagePath),
        status: "updated",
      };
      artifact.screens.push(entry);
      await writeArtifact(artifact);
      const content = updatedContents.get(screenId);
      if (typeof content !== "string") fail(`Stitch edit content missing for ${screenId}`);
      await mkdir(path.dirname(htmlPath), { recursive: true });
      await writeFile(htmlPath, content, "utf8");
      entry.htmlBytes = Buffer.byteLength(content, "utf8");
      entry.htmlSource = "v2:file_get";
      await writeArtifact(artifact);
      try {
        await mkdir(path.dirname(imagePath), { recursive: true });
        await captureHtmlScreenshot(htmlPath, imagePath, { tailwindConfig });
        entry.imageBytes = (await stat(imagePath)).size;
        entry.imageSource = "v2:html-render";
      } catch (error) {
        entry.imageError = redactSensitiveText(error.message, apiKey);
        entry.status = "download_failed";
        await writeArtifact(artifact);
        fail(`${entry.status} for edited screen ${screenId}: ${entry.imageError}`);
      }
      entry.status = "downloaded";
      await writeArtifact(artifact);
      console.log(`Edited Stitch canvas node ${screenId}`);
    }
    artifact.status = "completed";
    await writeArtifact(artifact);
    console.log(
      `Stitch edit complete for project ${suppliedProjectId}; ` +
        `manifest: ${path.relative(repositoryRoot, manifestPath)}`
    );
  } catch (error) {
    const details = stitchErrorDetails(error);
    artifact.status = "failed";
    artifact.error = redactSensitiveText(details.message, apiKey);
    await writeArtifact(artifact).catch(() => {});
    throw new Error(artifact.error);
  } finally {
    if (v2Client) await v2Client.close().catch(() => {});
  }
}

async function main() {
  // Validate before importing the SDK or making any network request.
  const apiKey = process.env.STITCH_API_KEY?.trim();
  if (!apiKey) fail("STITCH_API_KEY is required. Set it in the GitHub Actions secret before dispatching this workflow.");
  const config = resolveRunConfig(process.env);
  const {
    mode,
    promptSet,
    direction,
    directionConfig,
    projectMode,
    createCanvasProject,
    suppliedProjectId,
    projectIdSource,
    promptNumbers,
    editNodeIds,
    editPrompt,
    requestedDevice,
    useManifestDevices,
    modelId,
  } = config;

  if (mode === "inspect") {
    await runInspect({ apiKey, config });
    return;
  }
  if (mode === "edit") {
    await runEdit({ apiKey, config });
    return;
  }

  const promptSources = await loadPromptSources({ promptSet });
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
    projectIdSource: suppliedProjectId
      ? projectIdSource
      : createCanvasProject
        ? "create-canvas-v2"
        : "create-project",
    projectCreated: !suppliedProjectId,
    projectMode,
    promptSet: promptSet.id,
    direction: direction ?? null,
    directionName: directionConfig?.name ?? null,
    directionSlug: directionConfig?.slug ?? null,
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
  let v2Client;
  try {
    const { Stitch, StitchToolClient } = await import("@google/stitch-sdk");
    let projectIdForGeneration;
    let projectType = null;
    let useCanvasV2 = false;
    let designSystemId = null;
    if (createCanvasProject) {
      v2Client = new StitchToolClient({ apiKey, baseUrl: resolveV2BaseUrl() });
      artifact.v2BaseUrl = resolveV2BaseUrl();
      projectIdForGeneration = await bootstrapCanvasV2Project({
        v2Client,
        promptSet,
        directionConfig,
        artifact,
      });
      useCanvasV2 = true;
      projectType = "DESIGN_V2";
      artifact.projectTitle = directionConfig?.projectTitle ?? promptSet.projectTitle;
    } else {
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
      projectIdForGeneration = project.id || project.projectId || artifact.projectId;
      try {
        const rawProject = await client.callTool("get_project", {
          name: `projects/${projectIdForGeneration}`,
        });
        projectType = rawProject?.projectType ?? null;
        artifact.projectTitle = rawProject?.title ?? null;
        const expectedTitle = directionConfig?.projectTitle ?? promptSet.projectTitle;
        const requiresTitle = promptSet.id === "dashboard-redesign-v2"
          || promptSet.id === "visual-direction"
          || promptSet.id === "warm-coral-merged"
          || promptSet.id === "warm-coral-final";
        if (requiresTitle && rawProject?.title !== expectedTitle) {
          fail(
            `STITCH_PROMPT_SET=${promptSet.id} cannot target project ` +
              `"${rawProject?.title ?? "unknown"}"; use project_mode=new-canvas or the recorded project`
          );
        }
      } catch (error) {
        if (promptSet.id === "dashboard-redesign-v2"
          || promptSet.id === "visual-direction"
          || promptSet.id === "warm-coral-merged"
          || promptSet.id === "warm-coral-final") {
          throw error;
        }
        // Fall back to V1 when project metadata is unavailable.
      }
      useCanvasV2 = projectType === "DESIGN_V2";
      if (useCanvasV2) {
        v2Client = new StitchToolClient({ apiKey, baseUrl: resolveV2BaseUrl() });
        artifact.v2BaseUrl = resolveV2BaseUrl();
      }
      designSystemId = !useCanvasV2 && promptSet.id === "dashboard-redesign"
        ? await findProjectDesignSystem(client, projectIdForGeneration)
        : null;
    }
    artifact.projectType = projectType;
    artifact.generationProtocol = useCanvasV2 ? "v2-canvas" : "v1";
    artifact.designSystemId = designSystemId;
    const tailwindConfig = await loadTailwindConfig({ promptSet, directionConfig });
    await writeArtifact(artifact);

    for (const item of plan) {
      const source = promptSources.get(item.prompt);
      if (useCanvasV2) {
        const generated = await generateScreenV2({
          v2Client,
          projectId: projectIdForGeneration,
          prompt: source.text,
          apiKey,
        });
        const screenId = generated.screenId;
        const base = `prompt-${String(item.prompt).padStart(2, "0")}-${item.device.toLowerCase()}-${safeFilename(screenId)}`;
        const htmlPath = path.join(outputRoot, "html", `${base}.html`);
        const imagePath = path.join(outputRoot, "screenshots", `${base}.png`);
        const entry = {
          prompt: item.prompt,
          device: item.device,
          screenId,
          canvasNodeName: generated.node?.name ?? null,
          sourceUri: generated.node?.sourceUri ?? null,
          promptSource: source.source,
          promptSha256: source.sha256,
          html: path.relative(outputRoot, htmlPath),
          screenshot: path.relative(outputRoot, imagePath),
          status: "generated",
        };
        if (generated.summary) entry.v2Response = generated.summary;
        if (generated.sendError) entry.v2SendError = generated.sendError;
        artifact.screens.push(entry);
        await writeArtifact(artifact);

        await mkdir(path.dirname(htmlPath), { recursive: true });
        await writeFile(htmlPath, generated.html, "utf8");
        entry.htmlBytes = Buffer.byteLength(generated.html, "utf8");
        entry.htmlSource = "v2:file_get";
        await writeArtifact(artifact);
        try {
          await mkdir(path.dirname(imagePath), { recursive: true });
          await captureHtmlScreenshot(htmlPath, imagePath, { tailwindConfig });
          entry.imageBytes = (await stat(imagePath)).size;
          entry.imageSource = "v2:html-render";
        } catch (error) {
          entry.imageError = redactSensitiveText(error.message, apiKey);
          entry.status = "download_failed";
          await writeArtifact(artifact);
          fail(
            `${entry.status} for prompt ${item.prompt} (${item.device}) screen ${screenId}: ` +
              entry.imageError
          );
        }
        entry.status = "downloaded";
        await writeArtifact(artifact);
        console.log(`Downloaded Stitch prompt ${item.prompt} (${item.device}) as ${screenId}`);
        continue;
      }
      const generation = await generateScreen({
        client,
        project,
        projectId: projectIdForGeneration,
        prompt: source.text,
        deviceType: item.device,
        modelId,
        designSystem: designSystemId,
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

      const results = await downloadScreenAssets({
        client,
        screen,
        projectId,
        screenId,
        apiKey,
        jobs: [
          {
            kind: "html",
            destination: htmlPath,
            urlFallback: () => screen.getHtmlUrl(),
            label: `prompt ${item.prompt} HTML`,
          },
          {
            kind: "image",
            destination: imagePath,
            urlFallback: () => screen.getImageUrl(),
            label: `prompt ${item.prompt} image`,
          },
        ],
      });
      if (results.html?.error) entry.htmlError = results.html.error;
      else {
        entry.htmlBytes = results.html.bytes;
        entry.htmlSource = results.html.source;
      }
      if (results.image?.error) entry.imageError = results.image.error;
      else {
        entry.imageBytes = results.image.bytes;
        entry.imageSource = results.image.source;
      }
      if (entry.htmlError || entry.imageError) {
        entry.status = "download_failed";
        await writeArtifact(artifact);
        fail(
          `${entry.status} for prompt ${item.prompt} (${item.device}) screen ${screenId}: ` +
            [entry.htmlError, entry.imageError].filter(Boolean).join("; ")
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
    if (v2Client) await v2Client.close().catch(() => {});
    if (client) await client.close().catch(() => {});
  }
}

export {
  captureHtmlScreenshot,
  contentFromFileGet,
  defaultPlan,
  nodeIdFromCanvasNode,
  parsePromptSelection,
  resolveV2BaseUrl,
  stitchErrorDetails,
};

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  main().catch((error) => {
    const apiKey = process.env.STITCH_API_KEY?.trim();
    const output = error.stack ?? error.message;
    console.error(redactSensitiveText(output, apiKey));
    process.exitCode = 1;
  });
}
