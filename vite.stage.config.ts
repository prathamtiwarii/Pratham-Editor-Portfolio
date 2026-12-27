import { resolve } from "node:path";
import { defineConfig } from "vite";

/** The 3D scene as its own plain script. It shares the page's React, so nothing is sent twice. */
export default defineConfig({
  publicDir: false,
  define: { "process.env.NODE_ENV": '"production"' },
  build: {
    outDir: "site/assets",
    emptyOutDir: false,
    lib: { entry: resolve(__dirname, "src/stage/index.tsx"), formats: ["iife"], name: "PrathamStage", fileName: () => "stage.js" },
    rollupOptions: {
      external: ["react", "react/jsx-runtime"],
      output: { globals: { react: "PRATHAM.React", "react/jsx-runtime": "PRATHAM.jsx" }, exports: "named" },
    },
  },
});
