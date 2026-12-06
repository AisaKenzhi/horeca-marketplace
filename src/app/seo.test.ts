// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { MESSAGES } from "@/app/i18n";
import { applyDocumentSeo, isPublicPath, normalizePath, resolveSeo } from "./seo";
import {
  PUBLIC_ROUTES,
  SITE_NAME,
  absoluteUrl,
  normalizeSiteUrl,
  previewRewrite,
  renderNoindexShellHtml,
  renderPublicPageHtml,
  renderRobotsTxt,
  renderSitemapXml,
} from "./seoStatic";

const SITE = "https://market.example";
const ru = MESSAGES.ru;
const kk = MESSAGES.kk;

afterEach(() => {
  document.head.innerHTML = "";
  document.title = "";
  document.documentElement.lang = "";
});

describe("SEO-01 — site URL and path helpers", () => {
  it("normalizes the site URL and joins absolute paths", () => {
    expect(normalizeSiteUrl(undefined)).toBe("http://localhost:4173");
    expect(normalizeSiteUrl("")).toBe("http://localhost:4173");
    expect(normalizeSiteUrl(" https://market.example/ ")).toBe("https://market.example");
    expect(normalizeSiteUrl("https://market.example/sub/")).toBe(
      "https://market.example/sub",
    );
    expect(absoluteUrl(SITE, "/")).toBe("https://market.example/");
    expect(absoluteUrl(SITE, "/about")).toBe("https://market.example/about");
    expect(absoluteUrl(SITE, "for-suppliers")).toBe(
      "https://market.example/for-suppliers",
    );
  });

  it("treats only the three public pages as crawlable", () => {
    for (const path of ["/", "/about", "/about/", "/for-suppliers"]) {
      expect(isPublicPath(path)).toBe(true);
    }
    for (const path of [
      "/catalog",
      "/catalog/off-alpha-flour",
      "/basket",
      "/procurement",
      "/supplier",
      "/operator",
      "/admin",
      "/admin/gates",
      "/demo",
      "/unknown",
    ]) {
      expect(isPublicPath(path)).toBe(false);
    }
    expect(normalizePath("/about/?x=1")).toBe("/about");
    expect(normalizePath("/")).toBe("/");
  });

  it("routes preview navigations to prerendered pages or the noindex shell", () => {
    expect(previewRewrite("/", "/")).toBeNull();
    expect(previewRewrite("/about", "/")).toBe("/about/index.html");
    expect(previewRewrite("/for-suppliers?from=mail", "/")).toBe(
      "/for-suppliers/index.html",
    );
    expect(previewRewrite("/catalog", "/")).toBe("/app.html");
    expect(previewRewrite("/assets/index-abc.js", "/")).toBeNull();
    expect(previewRewrite("/robots.txt", "/")).toBeNull();
  });

  it("keeps the configured base prefix for project-subpath previews", () => {
    const base = "/horeca-marketplace/";
    // The mounted homepage is served by Vite itself.
    expect(previewRewrite("/horeca-marketplace", base)).toBeNull();
    expect(previewRewrite("/horeca-marketplace/", base)).toBeNull();
    expect(previewRewrite("/horeca-marketplace/about", base)).toBe(
      "/horeca-marketplace/about/index.html",
    );
    expect(previewRewrite("/horeca-marketplace/catalog", base)).toBe(
      "/horeca-marketplace/app.html",
    );
    expect(previewRewrite("/horeca-marketplace/assets/index-abc.js", base)).toBeNull();
    // Requests outside the mount stay with Vite.
    expect(previewRewrite("/about", base)).toBeNull();
    expect(previewRewrite("/", base)).toBeNull();
    // A base without the trailing slash is normalized.
    expect(previewRewrite("/repo/about", "/repo")).toBe("/repo/about/index.html");
  });
});

describe("SEO-01 — per-route descriptor", () => {
  it("gives every public page a unique title and description", () => {
    const home = resolveSeo({ pathname: "/", locale: "ru", messages: ru, siteUrl: SITE });
    const about = resolveSeo({
      pathname: "/about",
      locale: "ru",
      messages: ru,
      siteUrl: SITE,
    });
    const suppliers = resolveSeo({
      pathname: "/for-suppliers",
      locale: "ru",
      messages: ru,
      siteUrl: SITE,
    });
    const titles = [home.title, about.title, suppliers.title];
    expect(new Set(titles).size).toBe(3);
    for (const page of [home, about, suppliers]) {
      expect(page.indexable).toBe(true);
      expect(page.description.length).toBeGreaterThan(20);
      expect(page.canonical).toMatch(/^https:\/\/market\.example\//);
    }
    expect(home.canonical).toBe("https://market.example/");
    expect(about.canonical).toBe("https://market.example/about");
  });

  it("uses the active locale for title, description, lang and og:locale", () => {
    const homeRu = resolveSeo({
      pathname: "/",
      locale: "ru",
      messages: ru,
      siteUrl: SITE,
    });
    const homeKk = resolveSeo({
      pathname: "/",
      locale: "kk",
      messages: kk,
      siteUrl: SITE,
    });
    expect(homeKk.title).not.toBe(homeRu.title);
    expect(homeKk.description).not.toBe(homeRu.description);
    expect(homeRu.htmlLang).toBe("ru");
    expect(homeKk.htmlLang).toBe("kk");
    expect(homeRu.ogLocale).toBe("ru_RU");
    expect(homeKk.ogLocale).toBe("kk_KZ");
  });

  it("marks session-bound routes noindex with no canonical and no structured data", () => {
    for (const pathname of ["/catalog", "/basket", "/supplier", "/admin", "/operator"]) {
      const page = resolveSeo({ pathname, locale: "ru", messages: ru, siteUrl: SITE });
      expect(page.indexable).toBe(false);
      expect(page.canonical).toBeNull();
      expect(page.jsonLd).toBeNull();
    }
  });

  it("honours the VITE_NOINDEX kill switch for public pages", () => {
    const page = resolveSeo({
      pathname: "/",
      locale: "ru",
      messages: ru,
      siteUrl: SITE,
      noindex: true,
    });
    expect(page.indexable).toBe(false);
    expect(page.canonical).toBeNull();
    expect(page.jsonLd).toBeNull();
    expect(page.noindexAll).toBe(true);
  });

  it("emits Organization + WebSite JSON-LD on the home page only, with no invented claims", () => {
    const home = resolveSeo({ pathname: "/", locale: "ru", messages: ru, siteUrl: SITE });
    expect(home.jsonLd).not.toBeNull();
    const data = JSON.parse(home.jsonLd ?? "{}") as {
      "@graph": Array<Record<string, unknown>>;
    };
    expect(data["@graph"].map((node) => node["@type"])).toEqual([
      "Organization",
      "WebSite",
    ]);
    const serialized = JSON.stringify(data);
    for (const forbidden of [
      "telephone",
      "email",
      "address",
      "aggregateRating",
      "review",
      "priceRange",
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
    const about = resolveSeo({
      pathname: "/about",
      locale: "ru",
      messages: ru,
      siteUrl: SITE,
    });
    expect(about.jsonLd).toBeNull();
  });
});

describe("SEO-01 — static artifacts", () => {
  const shell =
    '<!doctype html><html lang="ru"><head><meta charset="UTF-8" />' +
    "<title>base title</title>" +
    '<meta name="description" content="base description" />' +
    '<meta property="og:title" content="base og" />' +
    '<meta name="twitter:card" content="summary" />' +
    '<link rel="icon" href="/favicon.svg" />' +
    '</head><body><div id="root"></div></body></html>';

  it("allows crawling because exclusion is noindex, not a crawl block", () => {
    const robots = renderRobotsTxt({ siteUrl: SITE });
    expect(robots).toContain("User-agent: *");
    expect(robots).toContain("Allow: /");
    // A Disallow hides the noindex directive from the crawler.
    expect(robots).not.toContain("Disallow:");
    expect(robots).toContain("Sitemap: https://market.example/sitemap.xml");
  });

  it("keeps the preview kill switch crawlable because every page is noindex", () => {
    const robots = renderRobotsTxt({ siteUrl: SITE, noindexAll: true });
    expect(robots).toContain("Allow: /");
    expect(robots).not.toContain("Disallow:");
    expect(robots).not.toContain("Sitemap:");
  });

  it("lists only the public pages in sitemap.xml", () => {
    const xml = renderSitemapXml({ siteUrl: SITE, lastmod: "2026-12-05" });
    expect(xml).toContain("<loc>https://market.example/</loc>");
    expect(xml).toContain("<loc>https://market.example/about</loc>");
    expect(xml).toContain("<loc>https://market.example/for-suppliers</loc>");
    expect(xml).toContain("<lastmod>2026-12-05</lastmod>");
    for (const privatePath of ["/catalog", "/admin", "/supplier", "/demo"]) {
      expect(xml).not.toContain(`<loc>https://market.example${privatePath}</loc>`);
    }
  });

  it("empties the sitemap when every page is noindex", () => {
    const xml = renderSitemapXml({
      siteUrl: SITE,
      lastmod: "2026-12-05",
      noindexAll: true,
    });
    expect(xml).toContain("<urlset");
    expect(xml).not.toContain("<url>");
    expect(xml).not.toContain("<loc>");
  });

  it("prerenders each public page with its own head and no duplicate tags", () => {
    const pages = PUBLIC_ROUTES.map((route) =>
      renderPublicPageHtml(shell, { route, siteUrl: SITE, noindexAll: false }),
    );
    const titles = new Set<string>();
    for (const [index, route] of PUBLIC_ROUTES.entries()) {
      const html = pages[index] ?? "";
      titles.add(route.title);
      expect(html.match(/<title>/g)).toHaveLength(1);
      expect(html).toContain(`<title>${route.title}</title>`);
      expect(html).toContain(
        `<meta name="description" content="${route.description}" />`,
      );
      expect(html.match(/name="description"/g)).toHaveLength(1);
      expect(html).toContain('<meta name="robots" content="index, follow" />');
      expect(html).toContain(
        `<link rel="canonical" href="https://market.example${route.path === "/" ? "/" : route.path}" />`,
      );
      expect(html.match(/rel="canonical"/g)).toHaveLength(1);
      expect(html.match(/rel="alternate"/g)).toHaveLength(4);
      for (const hreflang of ['"ru"', '"kk"', '"en"', '"x-default"']) {
        expect(html).toContain(`hreflang=${hreflang}`);
      }
      expect(html).toContain(
        '<meta property="og:image" content="https://market.example/og-banner.png" />',
      );
      expect(html).toContain(
        '<meta name="twitter:card" content="summary_large_image" />',
      );
      expect(html).toContain('rel="icon"');
      expect(html).toContain('<div id="root"></div>');
      // The homepage is the only page with structured data.
      expect(html.includes("application/ld+json")).toBe(route.path === "/");
    }
    expect(titles.size).toBe(PUBLIC_ROUTES.length);
    const home = pages[0] ?? "";
    expect(home).toContain('"Organization"');
    expect(home).toContain('"WebSite"');
    for (const forbidden of ["telephone", "email", "address", "aggregateRating"]) {
      expect(home).not.toContain(forbidden);
    }
  });

  it("marks the prerendered public page noindex under the kill switch", () => {
    const homeRoute = PUBLIC_ROUTES.find((route) => route.path === "/");
    if (!homeRoute) throw new Error("missing home route metadata");
    const html = renderPublicPageHtml(shell, {
      route: homeRoute,
      siteUrl: SITE,
      noindexAll: true,
    });
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain('property="og:');
    expect(html).not.toContain("application/ld+json");
    expect(html).toContain('<meta name="description"');
  });

  it("builds a noindex app shell without public-only tags", () => {
    const app = renderNoindexShellHtml(shell);
    expect(app).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(app).toContain(`<title>${SITE_NAME}</title>`);
    expect(app).not.toContain('rel="canonical"');
    expect(app).not.toContain('property="og:');
    expect(app).not.toContain('name="twitter:');
    expect(app).not.toContain("application/ld+json");
    expect(app).toContain('rel="icon"');
  });

  it("uses the Russian message catalogue as the single source of build copy", () => {
    expect(ru.seo.siteName).toBe(SITE_NAME);
    for (const route of PUBLIC_ROUTES) {
      const copy =
        route.path === "/"
          ? ru.seo.home
          : route.path === "/about"
            ? ru.seo.about
            : ru.seo.forSuppliers;
      expect(copy.title).toBe(route.title);
      expect(copy.description).toBe(route.description);
    }
  });
});

describe("SEO-01 — document head manager", () => {
  it("writes canonical, Open Graph, Twitter and JSON-LD on public pages", () => {
    const home = resolveSeo({ pathname: "/", locale: "ru", messages: ru, siteUrl: SITE });
    applyDocumentSeo(home);

    expect(document.title).toBe(ru.seo.home.title);
    expect(document.documentElement.lang).toBe("ru");
    expect(
      document.head.querySelector<HTMLMetaElement>('meta[name="description"]')?.content,
    ).toBe(ru.seo.home.description);
    expect(
      document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content,
    ).toBe("index, follow");
    expect(
      document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href,
    ).toBe("https://market.example/");
    expect(
      document.head.querySelector<HTMLMetaElement>('meta[property="og:url"]')?.content,
    ).toBe("https://market.example/");
    expect(
      document.head.querySelector<HTMLMetaElement>('meta[property="og:image"]')?.content,
    ).toBe("https://market.example/og-banner.png");
    expect(
      document.head.querySelectorAll('link[rel="alternate"][hreflang]'),
    ).toHaveLength(4);
    expect(document.getElementById("seo-json-ld")).not.toBeNull();
  });

  it("replaces build-time head tags instead of duplicating them after hydration", () => {
    // A prerendered public page already contains canonical, hreflang and, on
    // the home page, JSON-LD from the build (no runtime id).
    document.head.innerHTML = [
      '<link rel="canonical" href="https://market.example/" />',
      '<link rel="alternate" hreflang="ru" href="https://market.example/" />',
      '<meta property="og:url" content="https://market.example/" />',
      '<script type="application/ld+json">{"@context":"https://schema.org"}</script>',
    ].join("");
    applyDocumentSeo(
      resolveSeo({ pathname: "/about", locale: "ru", messages: ru, siteUrl: SITE }),
    );
    expect(
      document.head.querySelectorAll('script[type="application/ld+json"]'),
    ).toHaveLength(0);
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    expect(
      document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href,
    ).toBe("https://market.example/about");
    expect(
      document.head.querySelectorAll('link[rel="alternate"][hreflang]'),
    ).toHaveLength(4);

    applyDocumentSeo(
      resolveSeo({ pathname: "/", locale: "ru", messages: ru, siteUrl: SITE }),
    );
    expect(
      document.head.querySelectorAll('script[type="application/ld+json"]'),
    ).toHaveLength(1);
  });

  it("clears public-only tags when moving to a private route and restores them after", () => {
    applyDocumentSeo(
      resolveSeo({ pathname: "/", locale: "ru", messages: ru, siteUrl: SITE }),
    );
    applyDocumentSeo(
      resolveSeo({ pathname: "/catalog", locale: "ru", messages: ru, siteUrl: SITE }),
    );

    expect(
      document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content,
    ).toBe("noindex, nofollow");
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.head.querySelector('link[rel="alternate"]')).toBeNull();
    expect(document.head.querySelector('meta[property="og:url"]')).toBeNull();
    expect(document.head.querySelector('meta[name="twitter:card"]')).toBeNull();
    expect(document.getElementById("seo-json-ld")).toBeNull();

    applyDocumentSeo(
      resolveSeo({ pathname: "/about", locale: "kk", messages: kk, siteUrl: SITE }),
    );
    expect(document.documentElement.lang).toBe("kk");
    expect(document.title).toBe(kk.seo.about.title);
    expect(
      document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href,
    ).toBe("https://market.example/about");
    // Structured data belongs to the home page only.
    expect(document.getElementById("seo-json-ld")).toBeNull();
  });

  it("keeps the kill switch noindex even on a public route", () => {
    applyDocumentSeo(
      resolveSeo({
        pathname: "/",
        locale: "ru",
        messages: ru,
        siteUrl: SITE,
        noindex: true,
      }),
    );
    expect(
      document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content,
    ).toBe("noindex, nofollow");
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.getElementById("seo-json-ld")).toBeNull();
  });
});
