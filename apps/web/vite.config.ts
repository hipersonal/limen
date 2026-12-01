import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  // Production defaults to a sub-path (example.org/demo/), for hosts whose
  // root belongs to something else, such as a marketing page. Without this,
  // emitted asset URLs are root-absolute, resolve against that root, and
  // produce a blank page with a perfectly valid index.html.
  //
  // Dev stays at "/" deliberately: `base` also moves the dev server, and
  // there is no reason to type /demo/ locally. main.tsx derives the router
  // basename from BASE_URL, so both modes work with no hardcoded path.
  //
  // Override for a root-hosted deployment: VITE_BASE=/ npm run build
  base: process.env.VITE_BASE ?? (command === "build" ? "/demo/" : "/"),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    proxy: {
      // Django admin API. changeOrigin stays false so the original Host
      // (localhost:5173) is forwarded and Django's CSRF origin checks see a
      // first-party request; CSRF_TRUSTED_ORIGINS covers the fallback.
      "/api": { target: "http://localhost:8000" },
    },
  },
}))
