// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { MESSAGES } from "@/app/i18n";
import { applyDocumentSeo, isPublicPath, normalizePath, resolveSeo } from "./seo";
import {
  absoluteUrl,
  normalizeSiteUrl,
  renderIndexHtml,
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
  it("allows the public pages and disallows every private route", () => {
    const robots = renderRobotsTxt({ siteUrl: SITE });
    expect(robots).toContain("User-agent: *");
    expect(robots).toContain("Allow: /");
    for (const route of [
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
    ]) {
      expect(robots).toContain(`Disallow: ${route}`);
    }
    expect(robots).toContain("Sitemap: https://market.example/sitemap.xml");
  });

  it("turns robots.txt into a full block under the kill switch", () => {
    const robots = renderRobotsTxt({ siteUrl: SITE, noindexAll: true });
    expect(robots).toContain("Disallow: /");
    expect(robots).not.toContain("Allow: /");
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

  it("stamps the static shell with noindex only under the kill switch", () => {
    const shell =
      '<!doctype html><html lang="ru"><head><meta charset="UTF-8" /></head><body></body></html>';
    expect(renderIndexHtml(shell, false)).not.toContain('name="robots"');
    const blocked = renderIndexHtml(shell, true);
    expect(blocked).toContain('<meta name="robots" content="noindex, nofollow" />');
    // Re-running the transform does not stack copies.
    expect(renderIndexHtml(blocked, true).match(/name="robots"/g)).toHaveLength(1);
    // Turning it back off removes the managed tag.
    expect(renderIndexHtml(blocked, false)).not.toContain('name="robots"');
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
    ).toBe("https://market.example/og-banner.svg");
    expect(
      document.head.querySelectorAll('link[rel="alternate"][hreflang]'),
    ).toHaveLength(3);
    expect(document.getElementById("seo-json-ld")).not.toBeNull();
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
