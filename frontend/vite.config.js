import { defineConfig } from "vite";

export default defineConfig({
  server: {
    proxy: { "/health": "http://localhost:3000" },
  },
  test: { environment: "jsdom" },
});
