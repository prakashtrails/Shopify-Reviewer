import { defineConfig } from "vite";

// Builds a single self-contained IIFE file: dist/revuo-widget.js
// Drop that file on any CDN/static host and load it from the Shopify theme.
export default defineConfig({
  build: {
    lib: {
      entry: "src/main.ts",
      name: "Revuo",
      formats: ["iife"],
      fileName: () => "revuo-widget.js",
    },
    rollupOptions: { output: { extend: true } },
    cssCodeSplit: false,
    minify: true,
    emptyOutDir: true,
  },
});
