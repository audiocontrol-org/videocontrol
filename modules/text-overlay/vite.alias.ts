import path from "node:path";

/** Lets Vite and Vitest find "@/" imports, as tsconfig.json does for others. */
export const alias = { "@": path.resolve(__dirname, "src") };
