/**
 * SEO-01 — build-time static SEO artifacts.
 *
 * This module is intentionally dependency-free: `vite.config.ts` imports it to
 * generate the deployed HTML/robots/sitemap files after every build. Keeping it
 * free of React/app imports lets the Vite config use it without pulling the UI
 * into the build config.
 *
 * The public pages are the only crawlable routes. They ship as their own static
 * HTML (`/about/index.html`, `/for-suppliers/index.html`) so a scraper that
 * never runs JavaScript still reads that page's title, description, canonical
 * and social tags. Every other path is served the `app.html` shell, which
 * carries a static `noindex, nofollow`; that is why `robots.txt` does not block
 * crawling — a `Disallow` would hide the `noindex` directive from the crawler.
 */

/** Honest local default. Deployments set VITE_SITE_URL to their real origin. */
export const DEFAULT_SITE_URL = "http://localhost:4173";

export const SITE_NAME = "HoReCa Marketplace";

export interface PublicRoute {
  readonly path: string;
  readonly priority: string;
  /** Russian copy; the build artefact is Russian, the runtime follows locale. */
  readonly title: string;
  readonly description: string;
}

/** Public, crawlable routes with their static (ru) metadata. */
export const PUBLIC_ROUTES: readonly PublicRoute[] = [
  {
    path: "/",
    priority: "1.0",
    title: "HoReCa Marketplace — закупки для заведений",
    description:
      "B2B-закупки для кафе, ресторанов и отелей: каталог, сравнение фасовок и согласование условий.",
  },
  {
    path: "/about",
    priority: "0.8",
    title: "Как устроены закупки — HoReCa Marketplace",
    description:
      "Как HoReCa собирает потребность заведения, сравнивает предложения и явно согласует изменения. Честные границы интерфейса.",
  },
  {
    path: "/for-suppliers",
    priority: "0.8",
    title: "Поставщикам HoReCa — HoReCa Marketplace",
    description:
      "Каталог, заявки и согласование условий для поставщиков HoReCa в одном рабочем пространстве.",
  },
] as const;

/** Session-bound and service routes: never in the sitemap, always noindex. */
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

/** Absolute URL for the social banner. PNG: X/Facebook do not render SVG. */
export const OG_IMAGE_PATH = "/og-banner.png";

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
  return `${root}/${path.replace(/^\/+/, "")}`;
}

/**
 * robots.txt never uses `Disallow` for a page that relies on `noindex`:
 * a crawl block hides the `noindex` directive, and search engines may still
 * list a URL they discover through a link. Every non-public response is the
 * `noindex` `app.html` shell, so crawling is safe.
 */
export function renderRobotsTxt(input: {
  siteUrl: string;
  /** VITE_NOINDEX=true: every route is excluded (staging/preview builds). */
  noindexAll?: boolean;
}): string {
  if (input.noindexAll) {
    return [
      '# VITE_NOINDEX=true: every page carries <meta name="robots" content="noindex, nofollow">.',
      "# Crawling stays allowed so crawlers can read that directive; Disallow would hide it.",
      "User-agent: *",
      "Allow: /",
      "",
    ].join("\n");
  }
  return [
    "User-agent: *",
    "Allow: /",
    "",
    `Sitemap: ${absoluteUrl(input.siteUrl, "/sitemap.xml")}`,
    "",
  ].join("\n");
}

export function renderSitemapXml(input: {
  siteUrl: string;
  /** Build date in YYYY-MM-DD. */
  lastmod: string;
  /** VITE_NOINDEX=true: every page is excluded, so the sitemap lists nothing. */
  noindexAll?: boolean;
}): string {
  const urls = input.noindexAll
    ? []
    : PUBLIC_ROUTES.map((route) => {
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

/** Organization + WebSite, with no invented contacts, ratings or offers. */
export function buildJsonLd(siteUrl: string, locale: string): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: SITE_NAME,
        url: absoluteUrl(siteUrl, "/"),
      },
      {
        "@type": "WebSite",
        name: SITE_NAME,
        url: absoluteUrl(siteUrl, "/"),
        inLanguage: locale,
      },
    ],
  });
}

/**
 * Preview-only routing decision: which URL `vite preview` should serve for a
 * navigation request, or `null` to let Vite handle it. Kept pure so the
 * project-subpath case (`VITE_BASE=/<repo>/`) is unit-testable.
 *
 * Rewrites keep the configured base prefix, because Vite's base middleware
 * expects to strip it before the file lookup.
 */
export function previewRewrite(requestUrl: string, base: string): string | null {
  const normalizedBase = base === "" ? "/" : base.endsWith("/") ? base : `${base}/`;
  const mounted = normalizedBase === "/" ? "" : normalizedBase.slice(0, -1);
  const [rawPath] = requestUrl.split("?");
  const path = rawPath === "" || rawPath === undefined ? "/" : rawPath;

  let routePath: string;
  if (mounted === "") {
    routePath = path;
  } else if (path === mounted) {
    routePath = "/";
  } else if (path.startsWith(normalizedBase)) {
    routePath = path.slice(normalizedBase.length - 1);
  } else {
    return null;
  }

  const normalized = routePath.replace(/\/+$/, "") || "/";
  if (normalized === "/") return null;
  if (PUBLIC_ROUTES.some((route) => route.path === normalized)) {
    return `${mounted}${normalized}/index.html`;
  }
  // Assets and other files resolve on disk; only navigations need the shell.
  if (/\.[a-zA-Z0-9]+$/.test(normalized)) return null;
  return `${mounted}/app.html`;
}

/**
 * Tags this module owns. They are stripped before a new set is injected, so a
 * build can never accumulate duplicates or keep another route's canonical.
 */
const MANAGED_HEAD_PATTERNS: readonly RegExp[] = [
  /<title>[\s\S]*?<\/title>\s*/gi,
  /[ \t]*<meta[^>]+name="description"[^>]*>\s*/gi,
  /[ \t]*<meta[^>]+name="robots"[^>]*>\s*/gi,
  /[ \t]*<link[^>]+rel="canonical"[^>]*>\s*/gi,
  /[ \t]*<link[^>]+rel="alternate"[^>]*>\s*/gi,
  /[ \t]*<meta[^>]+property="og:[^"]*"[^>]*>\s*/gi,
  /[ \t]*<meta[^>]+name="twitter:[^"]*"[^>]*>\s*/gi,
  /[ \t]*<script[^>]+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>\s*/gi,
];

function stripManagedHead(html: string): string {
  return MANAGED_HEAD_PATTERNS.reduce(
    (current, pattern) => current.replace(pattern, ""),
    html,
  );
}

function injectHeadTags(html: string, tags: readonly string[]): string {
  const block = tags.map((tag) => `    ${tag}`).join("\n");
  return stripManagedHead(html).replace("</head>", `${block}\n  </head>`);
}

/**
 * Static HTML for a public route. `noindexAll` (VITE_NOINDEX) keeps the page
 * out of the index while leaving the same artifact shape.
 */
export function renderPublicPageHtml(
  html: string,
  input: {
    route: PublicRoute;
    siteUrl: string;
    noindexAll: boolean;
  },
): string {
  const { route, noindexAll } = input;
  const canonical = absoluteUrl(input.siteUrl, route.path);
  const indexable = !noindexAll;
  const tags: string[] = [
    `<title>${escapeHtml(route.title)}</title>`,
    `<meta name="description" content="${escapeHtml(route.description)}" />`,
  ];

  if (!indexable) {
    tags.push('<meta name="robots" content="noindex, nofollow" />');
    return injectHeadTags(html, tags);
  }

  tags.push(
    '<meta name="robots" content="index, follow" />',
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
  );
  for (const hreflang of ["ru", "kk", "x-default"]) {
    tags.push(
      `<link rel="alternate" hreflang="${hreflang}" href="${escapeHtml(canonical)}" />`,
    );
  }
  tags.push(
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:title" content="${escapeHtml(route.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(route.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    '<meta property="og:locale" content="ru_RU" />',
    `<meta property="og:image" content="${escapeHtml(absoluteUrl(input.siteUrl, OG_IMAGE_PATH))}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${escapeHtml(route.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(route.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(absoluteUrl(input.siteUrl, OG_IMAGE_PATH))}" />`,
  );
  if (route.path === "/") {
    tags.push(
      `<script type="application/ld+json">${buildJsonLd(input.siteUrl, "ru")}</script>`,
    );
  }
  return injectHeadTags(html, tags);
}

/**
 * SPA fallback for every non-public path (unknown URLs, `/catalog`, `/admin`,
 * …). It is a static noindex page, so the exclusion directive is in the first
 * response even for a crawler that does not execute JavaScript.
 */
export function renderNoindexShellHtml(html: string): string {
  return injectHeadTags(html, [
    `<title>${escapeHtml(SITE_NAME)}</title>`,
    '<meta name="robots" content="noindex, nofollow" />',
  ]);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
