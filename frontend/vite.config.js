import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// In dev, /api is proxied to the FastAPI backend so the app is same-origin (no CORS, phone-friendly).
export default defineConfig({
  // Base path: "/" locally; "/<repo>/" on GitHub Pages (set by the deploy workflow).
  base: process.env.VITE_BASE ?? "/",
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: { "/api": { target: process.env.VITE_PROXY_TARGET ?? "http://localhost:8000", changeOrigin: true } },
  },
  test: { environment: "node" },
});
