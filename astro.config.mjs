// @ts-check
import { defineConfig } from "astro/config";
import node from "@astrojs/node";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://lawkita.com",
  output: "server",
  adapter: node({ mode: "standalone" }),
  trailingSlash: "never",
  compressHTML: true,
  security: { checkOrigin: true },
  build: { inlineStylesheets: "auto" },
  vite: {
    plugins: [tailwindcss()],
  },
});
