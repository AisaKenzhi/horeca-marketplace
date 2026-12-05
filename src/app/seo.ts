/**
 * SEO-01 — per-route document metadata (SPA runtime).
 *
 * The static shell carries a base title/description and the build writes
 * `robots.txt`/`sitemap.xml` (see `seoStatic.ts`). This module keeps the live
 * document honest per route and locale:
 *
 * - public pages (`/`, `/about`, `/for-suppliers`) are indexable, get a unique
 *   title/description, an absolute canonical, Open Graph/Twitter tags,
 *   `hreflang` alternates and JSON-LD on `/`;
 * - every session-bound or service route is `noindex, nofollow`, with no
 *   canonical and no structured data;
 * - `VITE_NOINDEX=true` overrides everything (staging/preview kill switch).
 *
 * `resolveSeo` is pure so the route matrix is unit-testable; `applyDocumentSeo`
 * is the only function that touches the DOM.
 */
import type { Locale, Messages } from "@/app/i18n";
import {
  DEFAULT_SITE_URL,
  normalizeSiteUrl,
  absoluteUrl,
  PUBLIC_ROUTES,
} from "@/app/seoStatic";

export interface SeoDescriptor {
  /** Crawlable public page with canonical/OG/structured data. */
  readonly indexable: boolean;
  readonly title: string;
  readonly description: string;
  readonly canonical: string | null;
  readonly locale: Locale;
  readonly htmlLang: string;
  readonly ogLocale: string;
  readonly siteName: string;
  readonly imageUrl: string;
  /** JSON-LD `@graph` string on the home page only. */
  readonly jsonLd: string | null;
  /** Static `robots.txt` companion for the kill-switch build. */
  readonly noindexAll: boolean;
}

const PUBLIC_PATHS: readonly string[] = PUBLIC_ROUTES.map((route) => route.path);

/** `/about/` and `/about` are the same page; `/` stays `/`. */
export function normalizePath(pathname: string): string {
  if (pathname === "" || pathname === "/") return "/";
  const [path] = pathname.split("?");
  const withoutTrailing = (path ?? pathname).replace(/\/+$/, "");
  return withoutTrailing === "" ? "/" : withoutTrailing;
}

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.includes(normalizePath(pathname));
}

function envSiteUrl(): string {
  return normalizeSiteUrl(import.meta.env.VITE_SITE_URL);
}

function envNoindex(): boolean {
  return import.meta.env.VITE_NOINDEX === "true";
}

function copyForRoute(
  path: string,
  messages: Messages,
): { title: string; description: string } {
  if (path === "/about") return messages.seo.about;
  if (path === "/for-suppliers") return messages.seo.forSuppliers;
  return messages.seo.home;
}

/**
 * JSON-LD for the home page: an Organization (the site owner, no invented
 * contacts, logos, ratings or addresses) and the WebSite itself.
 */
function buildJsonLd(siteUrl: string, messages: Messages, locale: Locale): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: messages.seo.siteName,
        url: absoluteUrl(siteUrl, "/"),
      },
      {
        "@type": "WebSite",
        name: messages.seo.siteName,
        url: absoluteUrl(siteUrl, "/"),
        inLanguage: locale,
      },
    ],
  });
}

export function resolveSeo(input: {
  pathname: string;
  locale: Locale;
  messages: Messages;
  /** Defaults to VITE_SITE_URL (or the honest local default). */
  siteUrl?: string;
  /** Defaults to VITE_NOINDEX === "true". */
  noindex?: boolean;
}): SeoDescriptor {
  const path = normalizePath(input.pathname);
  const siteUrl = normalizeSiteUrl(input.siteUrl ?? envSiteUrl());
  const noindexAll = input.noindex ?? envNoindex();
  const indexable = !noindexAll && isPublicPath(path);
  const copy = copyForRoute(path, input.messages);
  const locale = input.locale;
  return {
    indexable,
    title: copy.title,
    description: copy.description,
    canonical: indexable ? absoluteUrl(siteUrl, path) : null,
    locale,
    htmlLang: locale,
    ogLocale: locale === "kk" ? "kk_KZ" : "ru_RU",
    siteName: input.messages.seo.siteName,
    imageUrl: absoluteUrl(siteUrl, "/og-banner.svg"),
    jsonLd:
      indexable && path === "/" ? buildJsonLd(siteUrl, input.messages, locale) : null,
    noindexAll,
  };
}

const JSON_LD_ID = "seo-json-ld";

function upsertMeta(attr: "name" | "property", key: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attr, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

function removeMeta(attr: "name" | "property", key: string): void {
  document.head.querySelector(`meta[${attr}="${key}"]`)?.remove();
}

function upsertLink(rel: string, href: string, hreflang?: string): void {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let element = document.head.querySelector<HTMLLinkElement>(selector);
  if (!element) {
    element = document.createElement("link");
    element.setAttribute("rel", rel);
    if (hreflang) element.setAttribute("hreflang", hreflang);
    document.head.appendChild(element);
  }
  element.setAttribute("href", href);
}

/** Removes tags this manager owns; called before every apply so routes never leak. */
function clearManagedLinks(): void {
  for (const selector of ['link[rel="canonical"]', 'link[rel="alternate"][hreflang]']) {
    for (const element of Array.from(document.head.querySelectorAll(selector))) {
      element.remove();
    }
  }
  document.getElementById(JSON_LD_ID)?.remove();
}

export function applyDocumentSeo(descriptor: SeoDescriptor): void {
  document.documentElement.lang = descriptor.htmlLang;
  document.title = descriptor.title;

  clearManagedLinks();

  upsertMeta("name", "description", descriptor.description);
  upsertMeta(
    "name",
    "robots",
    descriptor.indexable ? "index, follow" : "noindex, nofollow",
  );

  if (descriptor.indexable && descriptor.canonical) {
    upsertLink("canonical", descriptor.canonical);
    for (const hreflang of ["ru", "kk", "x-default"]) {
      upsertLink("alternate", descriptor.canonical, hreflang);
    }

    upsertMeta("property", "og:site_name", descriptor.siteName);
    upsertMeta("property", "og:type", "website");
    upsertMeta("property", "og:title", descriptor.title);
    upsertMeta("property", "og:description", descriptor.description);
    upsertMeta("property", "og:url", descriptor.canonical);
    upsertMeta("property", "og:locale", descriptor.ogLocale);
    upsertMeta("property", "og:image", descriptor.imageUrl);

    upsertMeta("name", "twitter:card", "summary_large_image");
    upsertMeta("name", "twitter:title", descriptor.title);
    upsertMeta("name", "twitter:description", descriptor.description);
    upsertMeta("name", "twitter:image", descriptor.imageUrl);

    if (descriptor.jsonLd) {
      const script = document.createElement("script");
      script.type = "application/ld+json";
      script.id = JSON_LD_ID;
      script.textContent = descriptor.jsonLd;
      document.head.appendChild(script);
    }
  } else {
    for (const key of [
      "og:site_name",
      "og:type",
      "og:title",
      "og:description",
      "og:url",
      "og:locale",
      "og:image",
    ]) {
      removeMeta("property", key);
    }
    for (const key of [
      "twitter:card",
      "twitter:title",
      "twitter:description",
      "twitter:image",
    ]) {
      removeMeta("name", key);
    }
  }
}

export { DEFAULT_SITE_URL };
