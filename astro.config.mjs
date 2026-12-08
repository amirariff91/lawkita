// @ts-check
import { defineConfig, passthroughImageService } from "astro/config";
import node from "@astrojs/node";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://lawkita.com",
  output: "server",
  adapter: node({ mode: "standalone" }),
  trailingSlash: "never",
  compressHTML: true,
  security: { checkOrigin: true },
  // No page uses astro:assets. Passthrough keeps /_image from loading sharp,
  // which is not installed for the Alpine runtime image.
  image: { service: passthroughImageService() },
  build: { inlineStylesheets: "auto" },
  vite: {
    plugins: [tailwindcss()],
  },
});
