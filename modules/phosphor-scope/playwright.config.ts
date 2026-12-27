import { defineConfig, devices } from '@playwright/test'

const PORT = 4173
const BASE_URL = `http://localhost:${PORT}`

/** An integration suite to run locally with `pnpm test:e2e`. CI does not run it. */
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  tsconfig: './tsconfig.node.json',
  fullyParallel: true,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Leaves exactly 1920x1080 for the picture, beside the controls and
        // below the top bar, so that screenshots show every pixel of it
        viewport: { width: 2176, height: 1135 },
      },
    },
  ],
  webServer: {
    // Built here, so that the tests never run against an old build
    command: `pnpm build && pnpm exec vite preview --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: false,
  },
})
