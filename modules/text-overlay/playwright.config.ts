import { defineConfig, devices } from "@playwright/test";

// Not phosphor-scope's port, so that both browser suites can run at once
const PORT = 4174;
const BASE_URL = `http://localhost:${PORT}`;

/** An integration suite to run locally with `pnpm test:e2e`. CI does not run it. */
export default defineConfig({
  testDir: "e2e",
  testMatch: "*.spec.ts",
  fullyParallel: true,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Built here, so that the tests never run against an old build
    command: `pnpm build:editor && pnpm exec vite preview --port ${PORT} --strictPort`,
    url: `${BASE_URL}/editor.html`,
    reuseExistingServer: false,
  },
});
