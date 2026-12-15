import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  base: "./",
  plugins: [tailwindcss()],
  build: { assetsInlineLimit: 150000, chunkSizeWarningLimit: 1500 },
});
