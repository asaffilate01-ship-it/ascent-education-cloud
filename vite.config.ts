import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";
import { previewWorkerReset } from "./src/lib/previewWorkerReset";

// Capture the generated offline entry's static dependency closure. Never
// follow dynamic imports (online app, sync, dashboard and lab code).
type OfflineChunk = { type: string; imports?: string[]; viteMetadata?: { importedCss?: Set<string> } };
let offlineBuildFiles = new Set<string>();
let offlineBuildDir = "";
const brandFiles = new Set(["favicon.png", "brand/unipathway-mark.svg", "pwa-192x192.png", "pwa-512x512.png", "pwa-maskable-512x512.png", "manifest.webmanifest"]);
const PRECACHE_LIMIT = 2 * 1024 * 1024;
function collectOfflineFiles(dir: string, bundle: Record<string, unknown>) {
  const files = new Set<string>(["offline.html"]);
  const html = readFileSync(path.join(dir, "offline.html"), "utf8");
  const visit = (file: string) => {
    if (files.has(file)) return;
    if (!file.startsWith("assets/") || !bundle[file]) throw Error("Missing offline build dependency: " + file);
    files.add(file);
    const chunk = bundle[file] as OfflineChunk;
    if (chunk.type !== "chunk") return;
    for (const imported of chunk.imports ?? []) visit(imported);
    for (const css of chunk.viteMetadata?.importedCss ?? []) visit(css);
  };
  const entryFiles = [...html.matchAll(/(?:src|href)=["']\/(assets\/[^"']+\.(?:js|css))["']/g)].map(match => match[1]);
  if (!entryFiles.some(file => file.endsWith(".js"))) throw Error("Offline entry script missing");
  for (const file of entryFiles) visit(file);
  // Keep local WOFF2 fonts available for the reader. WOFF fallbacks and
  // promotional media are deliberately outside the required install set.
  for (const file of Object.keys(bundle)) if (file.startsWith("assets/") && file.endsWith(".woff2")) files.add(file);
  offlineBuildFiles = files;
  offlineBuildDir = dir;
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  optimizeDeps: { include: ["pdfjs-dist/legacy/build/pdf.mjs"] },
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
        collectOfflineFiles(options.dir, bundle);
      },
    },
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: null,
      devOptions: { enabled: false },
      includeAssets: ["favicon.png", "brand/unipathway-mark.svg", "pwa-192x192.png", "pwa-512x512.png", "pwa-maskable-512x512.png"],
      workbox: {
        importScripts: ["purge-private-cache.js"],
        navigateFallback: null,
        navigateFallbackDenylist: [/^\/~oauth/],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        globPatterns: ["offline.html", "assets/**/*.{js,css,woff2}"],
        cleanupOutdatedCaches: true,
        manifestTransforms: [async (entries) => {
          if (!offlineBuildFiles.size || !offlineBuildDir) throw Error("Offline dependency inventory missing");
          const manifest = entries.filter(entry => {
            const file = entry.url.split("?")[0].replace(/^\//, "");
            return offlineBuildFiles.has(file) || brandFiles.has(file);
          });
          const present = new Set(manifest.map(entry => entry.url.split("?")[0].replace(/^\//, "")));
          for (const file of offlineBuildFiles) if (!present.has(file)) throw Error("Missing required offline precache entry: " + file);
          const size = [...present].reduce((total, file) => total + statSync(path.join(offlineBuildDir, file)).size, 0);
          if (size > PRECACHE_LIMIT || present.size > 100) throw Error("Offline precache budget exceeded: " + size + " bytes / " + present.size + " files");
          console.log("Required offline precache: " + present.size + " files / " + size + " bytes");
          return { manifest, warnings: [] };
        }],
        runtimeCaching: [
          {
            // Fetch documents online, never persist institutional navigation
            // responses. Only a public, static reader can answer offline.
            urlPattern: ({ request, url, sameOrigin }) => request.mode === 'navigate' && sameOrigin &&
              !/^\/(?:~oauth|api|auth|rest|storage|functions)(?:\/|$)/.test(url.pathname) &&
              !url.pathname.startsWith('/~oauth'),
            handler: "NetworkOnly",
            // Workbox generateSW only permits networkTimeoutSeconds with NetworkFirst.
            // Do not restore response caching to impose a timeout; fall back when fetch fails.
            options: { precacheFallback: { fallbackURL: "/offline.html" } },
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
        ],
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
