import { defineConfig, loadEnv, type Plugin, type UserConfig } from "vite";
import react from "@vitejs/plugin-react";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, URL } from "node:url";
import {
  normalizeSiteUrl,
  PUBLIC_ROUTES,
  renderNoindexShellHtml,
  renderPublicPageHtml,
  renderRobotsTxt,
  renderSitemapXml,
} from "./src/app/seoStatic.ts";

// Local-only prototype config. No proxy to any backend, no external hosts.
//
// `VITE_BASE` lets a sub-path host (e.g. a GitHub Pages project site served at
// /<repo>/) build with the right asset base. It defaults to "/" so local dev,
// CI and E2E are unchanged.
//
// SEO-01: the build writes `robots.txt`/`sitemap.xml`, prerenders the three
// public pages as their own HTML files, and emits `app.html` as the noindex
// SPA fallback for every other path. `VITE_NOINDEX=true` keeps even the public
// pages out of the index for staging/preview builds.
function seoArtifacts(env: Record<string, string>): Plugin {
  let root = process.cwd();
  let outDir = "dist";
  return {
    name: "seo-artifacts",
    apply: "build",
    configResolved(config) {
      root = config.root;
      outDir = config.build.outDir;
    },
    closeBundle() {
      const dir = resolve(root, outDir);
      const siteUrl = normalizeSiteUrl(env.VITE_SITE_URL);
      const noindexAll = env.VITE_NOINDEX === "true";
      const lastmod = new Date().toISOString().slice(0, 10);
      writeFileSync(join(dir, "robots.txt"), renderRobotsTxt({ siteUrl, noindexAll }));
      writeFileSync(
        join(dir, "sitemap.xml"),
        renderSitemapXml({ siteUrl, lastmod, noindexAll }),
      );

      const shell = readFileSync(join(dir, "index.html"), "utf8");
      for (const route of PUBLIC_ROUTES) {
        const html = renderPublicPageHtml(shell, { route, siteUrl, noindexAll });
        if (route.path === "/") {
          writeFileSync(join(dir, "index.html"), html);
          continue;
        }
        const file = join(dir, route.path.replace(/^\/+/, ""), "index.html");
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, html);
      }
      writeFileSync(join(dir, "app.html"), renderNoindexShellHtml(shell));
    },
  };
}

/**
 * Preview-only routing so `vite preview` serves the built artifact the way the
 * documented hosts do: a public page resolves to its own prerendered HTML, and
 * every other navigation gets the noindex `app.html` shell. Without this, the
 * preview server would serve `index.html` for every path and local raw-HTTP
 * checks would not match a real deployment.
 */
function previewSeoRouting(): Plugin {
  return {
    name: "seo-preview-routing",
    configurePreviewServer(server) {
      const publicPaths = new Set(PUBLIC_ROUTES.map((route) => route.path));
      server.middlewares.use((request, _response, next) => {
        if (request.method !== "GET" && request.method !== "HEAD") return next();
        const [rawPath] = (request.url ?? "/").split("?");
        const path = (rawPath ?? "/").replace(/\/+$/, "") || "/";
        if (path === "/") return next();
        if (publicPaths.has(path)) {
          request.url = `${path}/index.html`;
          return next();
        }
        if (/\.[a-zA-Z0-9]+$/.test(path)) return next();
        request.url = "/app.html";
        next();
      });
    },
  };
}

/**
 * Shared base config. `envDir` lets the A11Y evidence build ignore the
 * developer's `.env` files (see `vite.a11y.config.ts`).
 */
export function createBaseConfig(mode: string, envDir?: string): UserConfig {
  const env = loadEnv(mode, envDir ?? process.cwd(), "");
  return {
    base: env.VITE_BASE ?? "/",
    plugins: [react(), seoArtifacts(env), previewSeoRouting()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
    },
    preview: {
      host: "127.0.0.1",
      port: 4173,
      strictPort: true,
    },
    build: {
      outDir: "dist",
      sourcemap: true,
    },
  };
}

export default defineConfig(({ mode }) => createBaseConfig(mode));
