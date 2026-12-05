import { defineConfig, loadEnv, type Plugin, type UserConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, URL } from "node:url";
import {
  normalizeSiteUrl,
  renderIndexHtml,
  renderRobotsTxt,
  renderSitemapXml,
} from "./src/app/seoStatic.ts";

// Local-only prototype config. No proxy to any backend, no external hosts.
//
// `VITE_BASE` lets a sub-path host (e.g. a GitHub Pages project site served at
// /<repo>/) build with the right asset base. It defaults to "/" so local dev,
// CI and E2E are unchanged.
//
// SEO-01: the build regenerates `robots.txt`/`sitemap.xml` from `VITE_SITE_URL`
// and stamps `index.html` with a static `noindex` when `VITE_NOINDEX=true`.
// This keeps a staging/preview artifact out of search indexes even for crawlers
// that never execute JavaScript.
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
      writeFileSync(join(dir, "sitemap.xml"), renderSitemapXml({ siteUrl, lastmod }));
      const indexPath = join(dir, "index.html");
      writeFileSync(
        indexPath,
        renderIndexHtml(readFileSync(indexPath, "utf8"), noindexAll),
      );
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
    plugins: [react(), seoArtifacts(env)],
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
