/**
 * SEO-01 — build-time static SEO artifacts.
 *
 * This module is intentionally dependency-free: `vite.config.ts` imports it to
 * regenerate `dist/robots.txt`, `dist/sitemap.xml` and the `noindex` switch in
 * `dist/index.html` after every build. Keeping it free of React/app imports
 * lets the Vite config bundle it without pulling the UI into the build config.
 *
 * The public pages are the only crawlable routes. Everything that needs a
 * session or role (buyer, supplier, operator, admin) stays out of the index,
 * and `/demo` is a redirect, not a page.
 */

/** Honest local default. Deployments set VITE_SITE_URL to their real origin. */
export const DEFAULT_SITE_URL = "http://localhost:4173";

/** Public, crawlable routes. Keep in sync with `PUBLIC_ROUTES` in `seo.ts`. */
export const PUBLIC_ROUTES = [
  { path: "/", priority: "1.0" },
  { path: "/about", priority: "0.8" },
  { path: "/for-suppliers", priority: "0.8" },
] as const;

/** Session-bound and service routes: never crawled, never canonicalised. */
export const PRIVATE_ROUTES = [
  "/account",
  "/catalog",
  "/basket",
  "/lists",
  "/documents",
  "/procurement",
  "/notifications",
  "/settings",
  "/team",
  "/supplier",
  "/operator",
  "/admin",
  "/demo",
] as const;

/** Accepts a raw env value and returns an absolute origin without a trailing slash. */
export function normalizeSiteUrl(raw?: string | null): string {
  const trimmed = (raw ?? "").trim();
  if (trimmed === "") return DEFAULT_SITE_URL;
  return trimmed.replace(/\/+$/, "");
}

/** Absolute URL for a route, joining exactly one slash. */
export function absoluteUrl(siteUrl: string, path: string): string {
  const root = normalizeSiteUrl(siteUrl);
  if (path === "" || path === "/") return `${root}/`;
  return `${root}${path.startsWith("/") ? "" : "/"}${path}`;
}

export function renderRobotsTxt(input: {
  siteUrl: string;
  /** VITE_NOINDEX=true: exclude every route (staging/preview builds). */
  noindexAll?: boolean;
}): string {
  if (input.noindexAll) {
    return [
      "# VITE_NOINDEX=true: every route is excluded from indexing.",
      "User-agent: *",
      "Disallow: /",
      "",
    ].join("\n");
  }
  const lines = ["User-agent: *", "Allow: /"];
  for (const route of PRIVATE_ROUTES) lines.push(`Disallow: ${route}`);
  lines.push("", `Sitemap: ${absoluteUrl(input.siteUrl, "/sitemap.xml")}`, "");
  return lines.join("\n");
}

export function renderSitemapXml(input: {
  siteUrl: string;
  /** Build date in YYYY-MM-DD. */
  lastmod: string;
}): string {
  const urls = PUBLIC_ROUTES.map((route) => {
    const loc = absoluteUrl(input.siteUrl, route.path);
    return [
      "  <url>",
      `    <loc>${escapeXml(loc)}</loc>`,
      `    <lastmod>${input.lastmod}</lastmod>`,
      `    <priority>${route.priority}</priority>`,
      "  </url>",
    ].join("\n");
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}

/**
 * The static shell must already say `noindex` for a VITE_NOINDEX build, so a
 * crawler that never runs JavaScript still stays out of the index.
 */
export function renderIndexHtml(html: string, noindexAll: boolean): string {
  const meta = '<meta name="robots" content="noindex, nofollow" />';
  const withoutManaged = html.replace(
    /\s*<meta name="robots" content="noindex, nofollow" \/>\n?/g,
    "\n",
  );
  if (!noindexAll) return withoutManaged;
  return withoutManaged.replace("</head>", `    ${meta}\n  </head>`);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
