import path from "node:path";
import { defineConfig } from "vitest/config";

// These tests start child processes, so they run locally and never in CI.
export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    include: ["test/integration/*.test.ts"],
    testTimeout: 180_000,
    hookTimeout: 180_000,
  },
});
