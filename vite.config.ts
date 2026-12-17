import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { execFileSync } from "node:child_process";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";
import { previewWorkerReset } from "./src/lib/previewWorkerReset";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    // Exact host used by the managed preview; keep Vite's host check enabled.
    allowedHosts: ["terminal.local"],
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    previewWorkerReset(),
    // Hosts may invoke Vite directly. Generate the route HTML in either build path.
    {
      name: "unipathway-public-route-html",
      apply: "build" as const,
      writeBundle(options: { dir?: string }, bundle: Record<string, unknown>) {
        if (!options.dir || !bundle["index.html"]) return;
        execFileSync(process.execPath, [path.resolve(__dirname, "scripts/build-public-seo.mjs"), path.resolve(options.dir)], { cwd: __dirname, stdio: "inherit" });
      },
    },
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: null,
      devOptions: { enabled: false },
      includeAssets: ["favicon.png", "brand/unipathway-mark.svg", "robots.txt", "brand/unipathway-social.png", "pwa-192x192.png", "pwa-512x512.png", "pwa-maskable-512x512.png"],
      workbox: {
        importScripts: ["purge-private-cache.js"],
        navigateFallback: null,
        navigateFallbackDenylist: [/^\/~oauth/],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,ico,png,svg,woff2,jpg,webp}", "offline.html"],
        runtimeCaching: [
          {
            urlPattern: ({ request, url, sameOrigin }) => request.mode === 'navigate' && sameOrigin && !url.pathname.startsWith('/~oauth'),
            handler: "NetworkFirst",
            options: { cacheName: "app-navigations", networkTimeoutSeconds: 10, expiration: { maxEntries: 20 }, precacheFallback: { fallbackURL: "/offline.html" } },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: "CacheFirst",
            options: { cacheName: "google-fonts-cache", expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: "CacheFirst",
            options: { cacheName: "google-fonts-webfonts", expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
          {
            urlPattern: ({url,sameOrigin}) => sameOrigin && !url.pathname.startsWith('/storage/') && /\.(?:png|jpg|jpeg|svg|gif|webp)$/i.test(url.pathname),
            handler: "CacheFirst",
            options: { cacheName: "images-cache", expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 } },
          },
        ],
      },
      manifest: {
        name: "UniPathway — Learning & Global Progression",
        short_name: "UniPathway",
        description: "UK and international qualifications, Years 8–12 tuition, IELTS, technology and university progression guidance.",
        theme_color: "#0B2D5B",
        background_color: "#ffffff",
        display: "standalone",
        orientation: "any",
        start_url: "/",
        scope: "/",
        shortcuts: [
          { name: "Saved learning", short_name: "Saved", url: "/offline.html" },
          { name: "Study in Jhelum", short_name: "Jhelum", url: "/jhelum" },
          { name: "Learn online", short_name: "Online", url: "/online" },
          { name: "Teach with us", short_name: "Teach", url: "/teach-with-us/apply" },
          { name: "Practice academy", short_name: "Training", description: "Explore fictional UniPathway role workflows", url: "/demo/training" }],
        icons: [
          { src: "/brand/unipathway-mark.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "/pwa-192x192.png?v=2", sizes: "192x192", type: "image/png" },
          { src: "/pwa-512x512.png?v=2", sizes: "512x512", type: "image/png" },
          { src: "/pwa-maskable-512x512.png?v=2", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ].filter(Boolean),
  build: { rollupOptions: { input: { main: path.resolve(__dirname, "index.html"), offline: path.resolve(__dirname, "offline.html") } } },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
