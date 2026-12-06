/*
 * SEO-01 — evidence capture for the public, indexable pages.
 *
 * The change is in <head>, not in layout, so this script records both:
 *  - screenshots of the three public pages at 1440px and 390px, so the visual
 *    result can be compared with the Product Ready prototype;
 *  - the rendered document metadata (title, description, robots, canonical,
 *    og:locale, html lang) so the PR shows the actual indexable state instead
 *    of only a pixel diff.
 *
 * It runs against the local loopback preview build. Nothing is registered,
 * ordered, paid or sent; every value is synthetic.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.SEO_01_BASE ?? "http://127.0.0.1:4173";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.argv[2] ?? path.join(ROOT, "docs/design/screenshots/seo-01");

fs.mkdirSync(OUT, { recursive: true });

const PUBLIC_PAGES = [
  { path: "/", slug: "landing" },
  { path: "/about", slug: "about" },
  { path: "/for-suppliers", slug: "for-suppliers" },
];

const results = { base: BASE, startedAt: new Date().toISOString(), screens: {} };

async function metadata(page) {
  return {
    htmlLang: await page.locator("html").getAttribute("lang"),
    title: await page.title(),
    description: await page
      .locator('meta[name="description"]')
      .first()
      .getAttribute("content")
      .catch(() => null),
    robots: await page
      .locator('meta[name="robots"]')
      .first()
      .getAttribute("content")
      .catch(() => null),
    canonical: await page
      .locator('link[rel="canonical"]')
      .first()
      .getAttribute("href")
      .catch(() => null),
    ogLocale: await page
      .locator('meta[property="og:locale"]')
      .first()
      .getAttribute("content")
      .catch(() => null),
    jsonLd: (await page.locator('script[type="application/ld+json"]').count()) > 0,
  };
}

const consoleErrors = [];
const pageErrors = [];

const browser = await chromium.launch();
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: width === 1440 ? 900 : 844 },
    });
    const page = await context.newPage();
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(`${width}px: ${m.text()}`);
    });
    page.on("pageerror", (e) => pageErrors.push(`${width}px: ${String(e)}`));

    for (const item of PUBLIC_PAGES) {
      await page.goto(`${BASE}${item.path}`, { waitUntil: "networkidle" });
      results.screens[`${width}-${item.slug}`] = await metadata(page);
      await page.screenshot({
        path: path.join(OUT, `${item.slug}-${width}.png`),
        fullPage: true,
      });
    }
    await context.close();
  }
} finally {
  await browser.close();
}

// Raw responses (no JavaScript), as a link-preview scraper or crawler sees them.
function rawHead(html) {
  return {
    title: html.match(/<title>([^<]*)<\/title>/)?.[1] ?? null,
    robots: html.match(/<meta name="robots" content="([^"]+)"/)?.[1] ?? null,
    canonical: html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? null,
    ogImage: html.match(/<meta property="og:image" content="([^"]+)"/)?.[1] ?? null,
    jsonLd: html.includes("application/ld+json"),
  };
}

results.rawRoutes = {};
for (const path of ["/", "/about", "/for-suppliers", "/catalog"]) {
  const response = await fetch(`${BASE}${path}`);
  results.rawRoutes[path] = {
    status: response.status,
    ...rawHead(await response.text()),
  };
}

// The build artifact that search engines actually fetch.
results.artifacts = {
  robotsTxt: await fetch(`${BASE}/robots.txt`).then((r) => r.text()),
  sitemapXml: await fetch(`${BASE}/sitemap.xml`).then((r) => r.text()),
};

results.consoleErrors = consoleErrors;
results.pageErrors = pageErrors;
fs.writeFileSync(path.join(OUT, "results.json"), `${JSON.stringify(results, null, 2)}\n`);
console.log(JSON.stringify(results, null, 2));
