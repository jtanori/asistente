import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  DEFAULT_STITCH_DEVICE,
  VISUAL_DIRECTIONS,
  contentFromFileGet,
  defaultPlan,
  downloadStitchAsset,
  extractCreatedProjectId,
  loadPromptSources,
  loadTailwindConfig,
  nodeIdFromCanvasNode,
  normalizeFileRef,
  parseDownloadFileResult,
  parsePromptSelection,
  redactSensitiveText,
  resolveRunConfig,
  resolveScreenAssets,
  resolveV2BaseUrl,
  writeJsonAtomic,
} from "./stitch.mjs";

function tempDir() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "wasistant-stitch-test-"));
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

test("normalizeFileRef handles strings and camel/snake-case objects", () => {
  assert.deepEqual(normalizeFileRef("https://example.test/a"), { downloadUrl: "https://example.test/a" });
  assert.deepEqual(normalizeFileRef("projects/1/files/2"), { name: "projects/1/files/2" });
  assert.deepEqual(
    normalizeFileRef({
      name: "projects/1/files/2",
      download_url: "https://example.test/a",
      file_content_base64: "YWJj",
      mime_type: "text/html",
    }),
    {
      name: "projects/1/files/2",
      downloadUrl: "https://example.test/a",
      fileContentBase64: "YWJj",
      mimeType: "text/html",
    }
  );
  assert.equal(normalizeFileRef(null), null);
});

test("parseDownloadFileResult parses MCP text dataString, base64 images, inline content, and URLs", () => {
  const htmlPayload = JSON.stringify({
    mimeType: "text/html",
    dataString: "<!doctype html><html><body>ok</body></html>",
  });
  const parsedHtml = parseDownloadFileResult({ content: [{ type: "text", text: htmlPayload }] }, "html");
  assert.equal(parsedHtml.buffer.toString("utf8"), JSON.parse(htmlPayload).dataString);

  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const parsedImage = parseDownloadFileResult(
    { dataString: pngBytes.toString("base64"), imageMetadata: { mimeType: "image/png" } },
    "image"
  );
  assert.deepEqual(parsedImage.buffer, pngBytes);

  const parsedInline = parseDownloadFileResult({ file_content_base64: Buffer.from("<p>inline</p>").toString("base64") }, "html");
  assert.equal(parsedInline.buffer.toString("utf8"), "<p>inline</p>");

  assert.deepEqual(parseDownloadFileResult({ download_url: "https://example.test/file" }, "html"), {
    url: "https://example.test/file",
  });
});

test("resolveScreenAssets returns existing refs without calling get_screen", async () => {
  let calls = 0;
  const client = { callTool: async () => { calls += 1; return {}; } };
  const refs = await resolveScreenAssets(
    client,
    { data: { screenshot: { name: "projects/p/files/s" }, htmlCode: { name: "projects/p/files/h" } } },
    "p",
    "screen-1"
  );
  assert.equal(calls, 0);
  assert.equal(refs.screenshotRef.name, "projects/p/files/s");
  assert.equal(refs.htmlRef.name, "projects/p/files/h");
});

test("resolveScreenAssets falls back to get_screen when refs are missing", async () => {
  const calls = [];
  const client = {
    callTool: async (name, args) => {
      calls.push({ name, args });
      return {
        name: "projects/p/screens/screen-1",
        screenshot: { name: "projects/p/files/shot" },
        htmlCode: { name: "projects/p/files/html" },
      };
    },
  };
  const refs = await resolveScreenAssets(client, { data: {} }, "p", "screen-1");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, "get_screen");
  assert.deepEqual(calls[0].args, {
    name: "projects/p/screens/screen-1",
  });
  assert.equal(refs.screenshotRef.name, "projects/p/files/shot");
  assert.equal(refs.htmlRef.name, "projects/p/files/html");
});

test("downloadStitchAsset prefers inline base64", async () => {
  const fixture = tempDir();
  try {
    const dest = path.join(fixture.dir, "inline.html");
    const result = await downloadStitchAsset({
      client: null,
      ref: { fileContentBase64: Buffer.from("<p>inline</p>").toString("base64") },
      kind: "html",
      destination: dest,
      label: "inline",
      apiKey: "test-key",
    });
    assert.equal(result.source, "inline:fileContentBase64");
    assert.equal(readFileSync(dest, "utf8"), "<p>inline</p>");
  } finally {
    fixture.cleanup();
  }
});

test("downloadStitchAsset downloads resource name via download_file", async () => {
  const fixture = tempDir();
  const calls = [];
  const client = {
    callTool: async (name, args) => {
      calls.push({ name, args });
      return { dataString: "<!doctype html><html>file</html>" };
    },
  };
  try {
    const dest = path.join(fixture.dir, "file.html");
    const result = await downloadStitchAsset({
      client,
      ref: { name: "projects/p/files/h" },
      kind: "html",
      destination: dest,
      label: "resource",
      apiKey: "test-key",
    });
    assert.equal(result.source, "download_file");
    assert.equal(result.resourceName, "projects/p/files/h");
    assert.deepEqual(calls, [{ name: "download_file", args: { name: "projects/p/files/h" } }]);
    assert.equal(readFileSync(dest, "utf8"), "<!doctype html><html>file</html>");
  } finally {
    fixture.cleanup();
  }
});

test("downloadStitchAsset uses the URL accessor fallback for name-only refs", async () => {
  const fixture = tempDir();
  const client = {
    callTool: async () => {
      throw new Error("service unavailable");
    },
  };
  const fetchImpl = async (url) => ({
    ok: true,
    url,
    headers: new Headers({ "content-type": "text/html" }),
    arrayBuffer: async () => Buffer.from("<p>assessor</p>"),
  });
  try {
    const dest = path.join(fixture.dir, "accessor.html");
    const result = await downloadStitchAsset({
      client,
      ref: { name: "projects/p/files/h" },
      kind: "html",
      destination: dest,
      label: "accessor",
      apiKey: "test-key",
      fetchImpl,
      urlFallback: async () => "https://example.test/fresh.html",
    });
    assert.equal(result.source, "urlAccessor");
    assert.equal(readFileSync(dest, "utf8"), "<p>assessor</p>");
  } finally {
    fixture.cleanup();
  }
});

test("download errors redact API keys and signed URLs", async () => {
  const fixture = tempDir();
  const client = {
    callTool: async () => {
      throw new Error("POST failed https://stitch.googleapis.com/v1/secret?token=abc with key super-secret-key");
    },
  };
  try {
    await assert.rejects(
      () =>
        downloadStitchAsset({
          client,
          ref: { name: "projects/p/files/h" },
          kind: "html",
          destination: path.join(fixture.dir, "redacted.html"),
          label: "redacted",
          apiKey: "super-secret-key",
        }),
      (error) => {
        assert.equal(
          error.message,
          "[stitch] redacted: Stitch download failed via download_file (POST failed [redacted-url] with key [redacted-api-key])"
        );
        return true;
      }
    );
    assert.equal(redactSensitiveText("Bearer abc https://x.test/a?b=1 key", "key"), "Bearer [redacted] [redacted-url] [redacted-api-key]");
  } finally {
    fixture.cleanup();
  }
});

test("writeJsonAtomic replaces manifest atomically without leftover temp files", async () => {
  const fixture = tempDir();
  try {
    const target = path.join(fixture.dir, "manifest.json");
    await writeJsonAtomic(target, { status: "generated", screenId: "s1" });
    await writeJsonAtomic(target, { status: "downloaded", screenId: "s1" });
    assert.deepEqual(JSON.parse(readFileSync(target, "utf8")), { status: "downloaded", screenId: "s1" });
    assert.deepEqual(readdirSync(fixture.dir), ["manifest.json"]);
  } finally {
    fixture.cleanup();
  }
});

test("downloadStitchAsset falls back to signed URL when download_file fails", async () => {
  const fixture = tempDir();
  const fetchedUrls = [];
  const client = {
    callTool: async () => {
      throw new Error("service unavailable");
    },
  };
  const fetchImpl = async (url) => {
    fetchedUrls.push(url);
    return {
      ok: true,
      url,
      headers: new Headers({ "content-type": "image/png" }),
      arrayBuffer: async () => Buffer.from([1, 2, 3, 4]),
    };
  };
  try {
    const dest = path.join(fixture.dir, "fallback.png");
    const result = await downloadStitchAsset({
      client,
      ref: { name: "projects/p/files/img", downloadUrl: "https://example.test/assets/img.png" },
      kind: "image",
      destination: dest,
      label: "fallback",
      apiKey: "test-key",
      fetchImpl,
    });
    assert.equal(result.source, "downloadUrl");
    assert.deepEqual(fetchedUrls, ["https://example.test/assets/img.png"]);
    assert.deepEqual(readFileSync(dest), Buffer.from([1, 2, 3, 4]));
  } finally {
    fixture.cleanup();
  }
});

test("defaultPlan schedules desktop-only screens for the current phase", () => {
  assert.equal(DEFAULT_STITCH_DEVICE, "DESKTOP");
  assert.deepEqual(defaultPlan([0, 1, 11], "DESKTOP", true), [
    { prompt: 0, device: "DESKTOP" },
    { prompt: 1, device: "DESKTOP" },
    { prompt: 11, device: "DESKTOP" },
  ]);
  assert.deepEqual(defaultPlan([3], "DESKTOP", true), [
    { prompt: 3, device: "DESKTOP" },
  ]);
});

test("defaultPlan honors an explicit future device override", () => {
  assert.deepEqual(defaultPlan([1, 11], "MOBILE", false), [
    { prompt: 1, device: "MOBILE" },
    { prompt: 11, device: "MOBILE" },
  ]);
});

test("legacy config keeps project creation and prompt 0-20 defaults", () => {
  const config = resolveRunConfig({});
  assert.equal(config.mode, "generate");
  assert.equal(config.promptSet.id, "legacy");
  assert.equal(config.suppliedProjectId, "");
  assert.equal(config.projectIdSource, "create-project");
  assert.deepEqual(config.promptNumbers, Array.from({ length: 21 }, (_, index) => index));
});

test("dashboard-redesign requires an existing project and only DESKTOP", () => {
  assert.throws(
    () => resolveRunConfig({ STITCH_MODE: "generate", STITCH_PROMPT_SET: "dashboard-redesign" }),
    /requires an existing Stitch project ID/
  );
  assert.throws(
    () =>
      resolveRunConfig({
        STITCH_MODE: "generate",
        STITCH_PROMPT_SET: "dashboard-redesign",
        STITCH_PROJECT_ID_INPUT: "projects/existing-id",
        STITCH_DEVICE_TYPE: "MOBILE",
      }),
    /only supports DESKTOP/
  );
  const config = resolveRunConfig({
    STITCH_MODE: "generate",
    STITCH_PROMPT_SET: "dashboard-redesign",
    STITCH_PROJECT_ID_INPUT: "projects/existing-id",
  });
  assert.equal(config.promptSet.id, "dashboard-redesign");
  assert.equal(config.suppliedProjectId, "existing-id");
  assert.equal(config.projectIdSource, "workflow-input");
  assert.deepEqual(config.promptNumbers, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(config.requestedDevice, "DESKTOP");
});

test("inspect mode requires an existing project and plans no generation", () => {
  assert.throws(
    () => resolveRunConfig({ STITCH_MODE: "inspect" }),
    /requires an existing Stitch project ID/
  );
  const config = resolveRunConfig({
    STITCH_MODE: "inspect",
    STITCH_PROJECT_ID_INPUT: "existing-id",
  });
  assert.equal(config.mode, "inspect");
  assert.deepEqual(config.promptNumbers, []);
});

test("prompt selection enforces prompt-set bounds", () => {
  assert.deepEqual(parsePromptSelection("1,3-4", { promptSet: { minPrompt: 1, maxPrompt: 8 } }), [1, 3, 4]);
  assert.throws(
    () => parsePromptSelection("0", { promptSet: { minPrompt: 1, maxPrompt: 8 } }),
    /prompt numbers must be between 1 and 8/
  );
  assert.throws(
    () => parsePromptSelection("9", { promptSet: { minPrompt: 1, maxPrompt: 8 } }),
    /prompt numbers must be between 1 and 8/
  );
});

test("dashboard-redesign prompt sources load prompts 1-8 without a master prompt", async () => {
  const sources = await loadPromptSources("dashboard-redesign");
  assert.deepEqual([...sources.keys()].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(sources.has(0), false);
  for (const [number, source] of sources) {
    assert.match(source.text, new RegExp(`^## PROMPT ${number}\\s+—`));
    assert.equal(source.source, "docs/design/stitch-dashboard-redesign/PROMPTS.md");
    assert.match(source.sha256, /^[a-f0-9]{64}$/);
  }
});

test("Canvas V2 helpers derive endpoint, node IDs, and file content", () => {
  assert.equal(resolveV2BaseUrl("https://stitch.googleapis.com/mcp"), "https://stitch.googleapis.com/mcp/v2");
  assert.equal(resolveV2BaseUrl("https://stitch.googleapis.com/mcp/v1"), "https://stitch.googleapis.com/mcp/v2");
  assert.equal(resolveV2BaseUrl("https://stitch.googleapis.com/mcp/v2"), "https://stitch.googleapis.com/mcp/v2");
  assert.equal(
    nodeIdFromCanvasNode({ name: "projects/1/canvasNodes/node_123" }),
    "node_123"
  );
  assert.deepEqual(
    contentFromFileGet(
      { fileEntries: [{ path: "screens/home.html", content: "<!doctype html>", mimeType: "text/html" }] },
      "screens/home.html"
    ),
    { content: "<!doctype html>", mimeType: "text/html", path: "screens/home.html" }
  );
  assert.equal(contentFromFileGet({ fileEntries: [] }, "screens/home.html"), null);
  assert.equal(extractCreatedProjectId({ name: "projects/12345" }), "12345");
  assert.equal(extractCreatedProjectId({ projectId: "67890" }), "67890");
  assert.equal(extractCreatedProjectId({ project: { id: "abc" } }), "abc");
  assert.equal(extractCreatedProjectId(null), null);
});

test("dashboard-redesign-v2 requires explicit new-canvas or existing project mode", () => {
  assert.throws(
    () => resolveRunConfig({ STITCH_MODE: "generate", STITCH_PROMPT_SET: "dashboard-redesign-v2" }),
    /requires STITCH_PROJECT_MODE=new-canvas/
  );
  const created = resolveRunConfig({
    STITCH_MODE: "generate",
    STITCH_PROMPT_SET: "dashboard-redesign-v2",
    STITCH_PROJECT_MODE: "new-canvas",
    STITCH_PROJECT_ID: "should-be-ignored-for-new-canvas",
  });
  assert.equal(created.createCanvasProject, true);
  assert.equal(created.suppliedProjectId, "");
  assert.deepEqual(created.promptNumbers, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.throws(
    () =>
      resolveRunConfig({
        STITCH_MODE: "generate",
        STITCH_PROMPT_SET: "dashboard-redesign-v2",
        STITCH_PROJECT_MODE: "new-canvas",
        STITCH_PROJECT_ID_INPUT: "explicit-id",
      }),
    /does not accept an explicit project_id/
  );
  assert.throws(
    () =>
      resolveRunConfig({
        STITCH_MODE: "generate",
        STITCH_PROMPT_SET: "dashboard-redesign-v2",
        STITCH_PROJECT_MODE: "existing",
      }),
    /requires a Stitch project ID/
  );
  const existing = resolveRunConfig({
    STITCH_MODE: "generate",
    STITCH_PROMPT_SET: "dashboard-redesign-v2",
    STITCH_PROJECT_MODE: "existing",
    STITCH_PROJECT_ID_INPUT: "v2-project",
  });
  assert.equal(existing.createCanvasProject, false);
  assert.equal(existing.suppliedProjectId, "v2-project");
  assert.throws(
    () =>
      resolveRunConfig({
        STITCH_MODE: "generate",
        STITCH_PROMPT_SET: "dashboard-redesign-v2",
        STITCH_PROJECT_MODE: "new-canvas",
        STITCH_DEVICE_TYPE: "MOBILE",
      }),
    /only supports DESKTOP/
  );
});

test("edit mode requires project ID, node IDs, and edit prompt", () => {
  assert.throws(
    () =>
      resolveRunConfig({
        STITCH_MODE: "edit",
        STITCH_PROMPT_SET: "dashboard-redesign-v2",
        STITCH_PROJECT_MODE: "existing",
        STITCH_PROJECT_ID_INPUT: "v2-project",
      }),
    /STITCH_EDIT_NODE_IDS/
  );
  const config = resolveRunConfig({
    STITCH_MODE: "edit",
    STITCH_PROMPT_SET: "dashboard-redesign-v2",
    STITCH_PROJECT_MODE: "existing",
    STITCH_PROJECT_ID_INPUT: "v2-project",
    STITCH_EDIT_NODE_IDS: "node_123, projects/1/canvasNodes/node_456",
    STITCH_EDIT_PROMPT: "Remove the redundant link",
  });
  assert.deepEqual(config.editNodeIds, ["node_123", "projects/1/canvasNodes/node_456"]);
  assert.equal(config.editPrompt, "Remove the redundant link");
});

test("dashboard-redesign-v2 prompt sources load prompts 1-12", async () => {
  const sources = await loadPromptSources("dashboard-redesign-v2");
  assert.deepEqual([...sources.keys()].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  for (const [number, source] of sources) {
    assert.match(source.text, new RegExp(`^## PROMPT ${number}\\s+—`));
    assert.equal(source.source, "docs/design/stitch-dashboard-redesign-v2/PROMPTS.md");
    assert.match(source.sha256, /^[a-f0-9]{64}$/);
    assert.equal(/\b#[0-9a-fA-F]{6}\b/.test(source.text), false);
  }
});

test("visual-direction config requires a valid direction and new-canvas/existing mode", () => {
  assert.throws(
    () => resolveRunConfig({ STITCH_MODE: "generate", STITCH_PROMPT_SET: "visual-direction", STITCH_PROJECT_MODE: "new-canvas" }),
    /requires STITCH_DIRECTION=01, 02, or 03/
  );
  assert.throws(
    () =>
      resolveRunConfig({
        STITCH_MODE: "generate",
        STITCH_PROMPT_SET: "visual-direction",
        STITCH_DIRECTION: "99",
        STITCH_PROJECT_MODE: "new-canvas",
      }),
    /requires STITCH_DIRECTION=01, 02, or 03/
  );
  const config = resolveRunConfig({
    STITCH_MODE: "generate",
    STITCH_PROMPT_SET: "visual-direction",
    STITCH_DIRECTION: "01",
    STITCH_PROJECT_MODE: "new-canvas",
    STITCH_PROJECT_ID: "ignored-repository-variable",
  });
  assert.equal(config.createCanvasProject, true);
  assert.equal(config.direction, "01");
  assert.equal(config.directionConfig.projectTitle, "Wasistant Direction 01 — Warm Coral — 2027-01-01");
  assert.deepEqual(config.promptNumbers, [1, 2]);
  assert.throws(
    () =>
      resolveRunConfig({
        STITCH_MODE: "generate",
        STITCH_PROMPT_SET: "visual-direction",
        STITCH_DIRECTION: "02",
        STITCH_PROJECT_MODE: "new-canvas",
        STITCH_PROJECT_ID_INPUT: "explicit",
      }),
    /does not accept an explicit project_id/
  );
});

test("visual-direction prompt sources load prompts 1-2 without raw hex values", async () => {
  const sources = await loadPromptSources("visual-direction");
  assert.deepEqual([...sources.keys()].sort((a, b) => a - b), [1, 2]);
  for (const [number, source] of sources) {
    assert.match(source.text, new RegExp(`^## PROMPT ${number}\\s+—`));
    assert.equal(source.source, "docs/design/stitch-visual-direction/PROMPTS.md");
    assert.equal(/\b#[0-9a-fA-F]{6}\b/.test(source.text), false);
  }
});

test("each visual direction loads its own Tailwind token config", async () => {
  assert.deepEqual(Object.keys(VISUAL_DIRECTIONS).sort(), ["01", "02", "03"]);
  const config01 = await loadTailwindConfig({ directionConfig: VISUAL_DIRECTIONS["01"] });
  assert.match(config01, /#F06443/);
  assert.match(config01, /brand-coral/);
  assert.match(config01, /display: \["30px"/);
  const config02 = await loadTailwindConfig({ directionConfig: VISUAL_DIRECTIONS["02"] });
  assert.match(config02, /#F2E8DA/);
  const config03 = await loadTailwindConfig({ directionConfig: VISUAL_DIRECTIONS["03"] });
  assert.match(config03, /nav: "#292522"/);
});

test("warm-coral-merged config and prompt sources load prompts 1-3", async () => {
  const config = resolveRunConfig({
    STITCH_MODE: "generate",
    STITCH_PROMPT_SET: "warm-coral-merged",
    STITCH_PROJECT_MODE: "new-canvas",
    STITCH_PROJECT_ID: "ignored-repository-variable",
  });
  assert.equal(config.createCanvasProject, true);
  assert.equal(config.promptSet.projectTitle, "Wasistant — Merged Warm Coral Candidate — 2027-01-01");
  assert.deepEqual(config.promptNumbers, [1, 2, 3]);
  const sources = await loadPromptSources("warm-coral-merged");
  assert.deepEqual([...sources.keys()].sort((a, b) => a - b), [1, 2, 3]);
  for (const [number, source] of sources) {
    assert.match(source.text, new RegExp(`^## PROMPT ${number}\\s+—`));
    assert.equal(source.source, "docs/design/stitch-warm-coral-merged/PROMPTS.md");
    assert.equal(/\b#[0-9a-fA-F]{6}\b/.test(source.text), false);
  }
  const tailwind = await loadTailwindConfig({ promptSet: config.promptSet });
  assert.match(tailwind, /#C84B2C/);
  assert.match(tailwind, /#E9DED3/);
  assert.match(tailwind, /#6B6158/);
});

test("warm-coral-final config and prompt sources load the frozen 12-screen batch", async () => {
  const config = resolveRunConfig({
    STITCH_MODE: "generate",
    STITCH_PROMPT_SET: "warm-coral-final",
    STITCH_PROJECT_MODE: "new-canvas",
    STITCH_PROJECT_ID: "ignored-repository-variable",
  });
  assert.equal(config.createCanvasProject, true);
  assert.equal(config.promptSet.projectTitle, "Wasistant — Warm Coral Hospitality (Frozen) — 2027-01-01");
  assert.deepEqual(config.promptNumbers, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const sources = await loadPromptSources("warm-coral-final");
  assert.deepEqual(
    [...sources.keys()].sort((a, b) => a - b),
    Array.from({ length: 61 }, (_, index) => index + 1)
  );
  for (const [number, source] of sources) {
    assert.match(source.text, new RegExp(`^## PROMPT ${number}\\s+—`));
    assert.equal(source.source, "docs/design/stitch-warm-coral-final/PROMPTS.md");
    assert.equal(/\b#[0-9a-fA-F]{6}\b/.test(source.text), false);
  }
  const tailwind = await loadTailwindConfig({ promptSet: config.promptSet });
  assert.match(tailwind, /#C84B2C/);
  assert.match(tailwind, /nav-charcoal/);
});
