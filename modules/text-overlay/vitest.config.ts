import { defineConfig } from "vitest/config";
import { alias } from "./vite.alias";

// Unit tests only. Tests that start processes or browsers belong in
// test/integration and run with vitest.integration.config.ts.
export default defineConfig({
  resolve: { alias },
  test: {
    include: ["test/*.test.ts"],
  },
});
