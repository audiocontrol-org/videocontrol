import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  root: ".",
  build: {
    outDir: "dist/editor",
    rollupOptions: {
      input: path.resolve(__dirname, "editor.html"),
    },
  },
  server: {
    port: 3001,
    open: "/editor.html",
  },
  preview: {
    // Otherwise the browser tests would open a tab, as server.open does
    open: false,
  },
});
