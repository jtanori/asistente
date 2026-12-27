import { defineConfig } from "@playwright/test";

const MOCK_API_PORT = process.env.E2E_MOCK_API_PORT ?? "3311";
const MOCK_API_BASE = `http://127.0.0.1:${MOCK_API_PORT}`;
const inheritedEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  ),
);

export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3010",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node e2e/mock-api-server.mjs",
      url: `${MOCK_API_BASE}/api/health`,
      env: { ...inheritedEnv, E2E_MOCK_API_PORT: MOCK_API_PORT },
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command:
        process.env.PLAYWRIGHT_WEBSERVER_COMMAND ??
        "pnpm exec next start -H 127.0.0.1 -p 3010",
      url: "http://127.0.0.1:3010/login",
      env: { ...inheritedEnv, API_BASE_URL: MOCK_API_BASE },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
