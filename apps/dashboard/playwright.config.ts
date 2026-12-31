import { defineConfig } from "@playwright/test";

const MOCK_API_PORT = process.env.E2E_MOCK_API_PORT ?? "3311";
const MOCK_API_BASE = `http://127.0.0.1:${MOCK_API_PORT}`;
const inheritedEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  ),
);

const E2E_DEMO_WHATSAPP_NUMBER = "521555555555";
const E2E_UNCONFIGURED_PORT = process.env.E2E_UNCONFIGURED_PORT ?? "3011";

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
        "pnpm exec next start -H 0.0.0.0 -p 3010",
      url: "http://127.0.0.1:3010/login",
      env: {
        ...inheritedEnv,
        API_BASE_URL: MOCK_API_BASE,
        NEXT_PUBLIC_DEMO_WHATSAPP_NUMBER: E2E_DEMO_WHATSAPP_NUMBER,
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `pnpm exec next start -H 0.0.0.0 -p ${E2E_UNCONFIGURED_PORT}`,
      url: `http://127.0.0.1:${E2E_UNCONFIGURED_PORT}/login`,
      env: {
        ...inheritedEnv,
        API_BASE_URL: MOCK_API_BASE,
        NEXT_PUBLIC_DEMO_WHATSAPP_NUMBER: "invalid",
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
