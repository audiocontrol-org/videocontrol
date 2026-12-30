import { defineConfig } from 'vitest/config'
import { alias } from './vitest.alias'

// These tests start ffmpeg, a browser and the built command, so they run
// locally and never in CI.
export default defineConfig({
  resolve: { alias },
  test: {
    include: ['e2e/**/*.test.ts'],
    globalSetup: './e2e/prepare.ts',
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
})
