import { defineConfig } from 'vitest/config'
import { alias } from './vitest.alias'

// Unit tests only. Tests that need a browser, ffmpeg or a child process belong
// in e2e and run with vitest.integration.config.ts.
export default defineConfig({
  resolve: { alias },
  test: { include: ['src/**/*.test.ts'] },
})
