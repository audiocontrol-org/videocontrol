import path from "node:path";
import { defineConfig } from "vitest/config";

// Unit tests only. Tests that start processes or browsers belong in
// test/integration and run with vitest.integration.config.ts.
export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    include: ["test/*.test.ts"],
  },
});
