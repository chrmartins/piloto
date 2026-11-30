import { defineConfig } from "vite";

export default defineConfig({
  server: {
    proxy: { "/health": `http://localhost:${process.env.PORT || 3000}` },
  },
  test: { environment: "jsdom" },
});
