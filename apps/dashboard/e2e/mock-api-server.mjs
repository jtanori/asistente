import http from "node:http";

const host = "127.0.0.1";
const port = Number(process.env.E2E_MOCK_API_PORT ?? "3311");
const unlockedTokens = new Set();

function sendJson(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://${host}:${port}`);
  const method = req.method ?? "GET";

  if (url.pathname === "/api/health" && method === "GET") {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (url.pathname === "/api/onboarding/status" && method === "GET") {
    const authorization = req.headers.authorization ?? "";
    const token = authorization.startsWith("Bearer ")
      ? authorization.slice(7)
      : "";
    const complete = !token.includes("locked") || unlockedTokens.has(token);
    sendJson(res, 200, { complete });
    return;
  }

  if (url.pathname === "/__control/unlock" && method === "POST") {
    const token = url.searchParams.get("token");
    if (token) unlockedTokens.add(token);
    sendJson(res, 200, { ok: true });
    return;
  }

  sendJson(res, 404, { error: "not_found" });
});

server.listen(port, host, () => {
  process.stdout.write(`mock-api-server listening on http://${host}:${port}\n`);
});
