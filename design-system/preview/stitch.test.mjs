import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  DEFAULT_STITCH_DEVICE,
  defaultPlan,
  downloadStitchAsset,
  normalizeFileRef,
  parseDownloadFileResult,
  redactSensitiveText,
  resolveScreenAssets,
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
    projectId: "p",
    screenId: "screen-1",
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
