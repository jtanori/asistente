import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testTimeout: 120_000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3010",
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      process.env.PLAYWRIGHT_WEBSERVER_COMMAND ??
      "pnpm exec next start -H 127.0.0.1 -p 3010",
    url: "http://127.0.0.1:3010/login",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
