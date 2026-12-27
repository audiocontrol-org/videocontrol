import { defineConfig } from "vitest/config";
import { alias } from "./vite.alias";

// These tests start child processes, so they run locally and never in CI.
export default defineConfig({
  resolve: { alias },
  test: {
    include: ["test/integration/*.test.ts"],
    testTimeout: 180_000,
    hookTimeout: 180_000,
  },
});
