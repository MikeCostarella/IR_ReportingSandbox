import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// GitHub Pages project site: base MUST equal "/<RepoName>/" (case-sensitive).
// repo is github.com/MikeCostarella/IR_ReportingSandbox -> served at /IR_ReportingSandbox/
const BASE = "/IR_ReportingSandbox/";

// https://vitejs.dev/config/
export default defineConfig({
  base: BASE,
  define: {
    // Build stamp shown in the footer (rendered in the viewer's time zone).
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.png", "icons/apple-touch-icon.png"],
      manifest: {
        name: "IR Reporting Sandbox",
        short_name: "IR Sandbox",
        description:
          "Institutional-research reporting sandbox: a Banner ODS-shaped synthetic dataset, IPEDS 12-Month Enrollment and Ohio HEI file generation, edit checks, and enrollment dashboards.",
        theme_color: "#1a2a3a",
        background_color: "#1a2a3a",
        display: "standalone",
        orientation: "any",
        scope: BASE,
        start_url: BASE,
        icons: [
          { src: "icons/pwa-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/pwa-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // JSON is precached (the app's working data); the generated .txt/.csv
        // submission files, the gzipped database and the SQLite engine
        // (vendor/sql-wasm.wasm) are fetched on demand and cached at runtime.
        // The data files are network-first, so a rebuilt database reaches a
        // returning visitor on the first load; the cache is the offline copy.
        globPatterns: ["**/*.{js,css,html,png,svg,json}"],
        // og-image.png is only for link previews (Facebook, LinkedIn); the app never shows it, so it is not precached.
        globIgnores: ["**/og-image.png"],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }: { url: URL }) => url.pathname.includes("/data/") && /\.(txt|csv|gz)$/.test(url.pathname),
            handler: "NetworkFirst",
            options: { cacheName: "submission-files", networkTimeoutSeconds: 10, expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 30 } },
          },
          {
            urlPattern: ({ url }: { url: URL }) => url.pathname.includes("/vendor/") && url.pathname.endsWith(".wasm"),
            handler: "StaleWhileRevalidate",
            options: { cacheName: "sqlite-engine", expiration: { maxEntries: 2, maxAgeSeconds: 60 * 60 * 24 * 30 } },
          },
        ],
      },
    }),
  ],
});
