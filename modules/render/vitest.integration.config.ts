import { defineConfig } from 'vitest/config'
import { alias } from './vitest.alias'

// These tests start browsers and ffmpeg, so they run locally and never in CI.
export default defineConfig({
  resolve: { alias },
  test: {
    include: ['e2e/**/*.test.ts'],
    // Some tests count the processes that they have started
    pool: 'forks',
    // They share one graphics chip, and some measure time
    poolOptions: { forks: { maxForks: 4, minForks: 1 } },
    globalSetup: './e2e/helpers/prepare.ts',
    // Longer than any step of openFrames, whose error says what took so long
    testTimeout: 150_000,
    hookTimeout: 120_000,
  },
})
