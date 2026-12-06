import { expect, test, type Page } from "@playwright/test";

/**
 * SEO-01 — public pages are indexable with unique metadata, session-bound
 * pages stay out of the index, and the built artifact ships robots/sitemap/
 * favicon/manifest. Runs against the local preview build (no VITE_SITE_URL),
 * so canonical URLs use the honest local default origin.
 */
const SITE = "http://localhost:4173";

const PUBLIC_PAGES = [
  { path: "/", title: /закупки для заведений/ },
  { path: "/about", title: /Как устроены закупки/ },
  { path: "/for-suppliers", title: /Поставщикам HoReCa/ },
] as const;

const PRIVATE_PAGES = [
  "/catalog",
  "/basket",
  "/procurement",
  "/supplier",
  "/operator",
  "/admin",
  "/account",
] as const;

async function metaContent(
  page: Page,
  attr: "name" | "property",
  key: string,
): Promise<string | null> {
  return page.locator(`meta[${attr}="${key}"]`).first().getAttribute("content");
}

test("public pages are indexable with unique title, description and canonical", async ({
  page,
}) => {
  const titles = new Set<string>();
  for (const item of PUBLIC_PAGES) {
    await page.goto(item.path);
    await expect(page).toHaveTitle(item.title);
    titles.add(await page.title());

    const description = await metaContent(page, "name", "description");
    expect(description?.length ?? 0).toBeGreaterThan(20);
    expect(await metaContent(page, "name", "robots")).toBe("index, follow");

    const canonical = await page
      .locator('link[rel="canonical"]')
      .first()
      .getAttribute("href");
    expect(canonical).toBe(`${SITE}${item.path === "/" ? "/" : item.path}`);

    expect(await metaContent(page, "property", "og:title")).toBe(await page.title());
    expect(await metaContent(page, "property", "og:url")).toBe(canonical);
    expect(await metaContent(page, "property", "og:locale")).toBe("ru_RU");
    expect(await metaContent(page, "property", "og:image")).toBe(`${SITE}/og-banner.png`);
    expect(await metaContent(page, "name", "twitter:card")).toBe("summary_large_image");
    await expect(page.locator('link[rel="alternate"][hreflang="ru"]')).toHaveCount(1);
    await expect(page.locator('link[rel="alternate"][hreflang="kk"]')).toHaveCount(1);
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(
      1,
    );
  }
  // Every public page has its own title.
  expect(titles.size).toBe(PUBLIC_PAGES.length);
});

test("JSON-LD Organization + WebSite is only on the home page", async ({ page }) => {
  await page.goto("/");
  const script = page.locator('script[type="application/ld+json"]');
  await expect(script).toHaveCount(1);
  const json = (await script.first().textContent()) ?? "";
  expect(json).toContain('"Organization"');
  expect(json).toContain('"WebSite"');
  for (const claim of ["telephone", "email", "address", "aggregateRating"]) {
    expect(json).not.toContain(claim);
  }

  for (const path of ["/about", "/for-suppliers", "/catalog"]) {
    await page.goto(path);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
  }
});

test("session-bound pages are noindex, nofollow with no canonical or OG", async ({
  page,
}) => {
  for (const path of PRIVATE_PAGES) {
    await page.goto(path);
    await expect(page.locator("main").first()).toBeVisible();
    expect(await metaContent(page, "name", "robots"), path).toBe("noindex, nofollow");
    await expect(page.locator('link[rel="canonical"]'), path).toHaveCount(0);
    await expect(page.locator('meta[property="og:url"]'), path).toHaveCount(0);
    await expect(page.locator('meta[name="twitter:card"]'), path).toHaveCount(0);
    await expect(page.locator('script[type="application/ld+json"]'), path).toHaveCount(0);
  }
});

test("Kazakh locale drives lang, title and og:locale", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("horeca.locale", "kk"));
  await page.goto("/");
  await expect(page).toHaveTitle(/мекемелер үшін сатып алу/);
  await expect(page.locator("html")).toHaveAttribute("lang", "kk");
  expect(await metaContent(page, "property", "og:locale")).toBe("kk_KZ");
});

test("the built artifact ships robots.txt, sitemap.xml, public shells and manifest", async ({
  request,
}) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  const robotsText = await robots.text();
  expect(robotsText).toContain("Allow: /");
  // Exclusion is per-response noindex; a Disallow would hide that directive.
  expect(robotsText).not.toContain("Disallow:");
  expect(robotsText).toContain(`Sitemap: ${SITE}/sitemap.xml`);

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const sitemapXml = await sitemap.text();
  for (const loc of ["/", "/about", "/for-suppliers"]) {
    expect(sitemapXml).toContain(`<loc>${SITE}${loc}</loc>`);
  }
  expect(sitemapXml).not.toContain(`<loc>${SITE}/catalog</loc>`);

  for (const asset of ["/favicon.svg", "/site.webmanifest", "/og-banner.png"]) {
    const response = await request.get(asset);
    expect(response.status(), asset).toBe(200);
    expect((await response.body()).byteLength).toBeGreaterThan(0);
  }

  // Raw requests to the public routes (no JavaScript) return the page's own
  // prerendered head. `vite preview` maps them like the documented hosts.
  const about = await request.get("/about");
  expect(about.status()).toBe(200);
  const aboutHtml = await about.text();
  expect(aboutHtml).toContain("<title>Как устроены закупки — HoReCa Marketplace</title>");
  expect(aboutHtml).toContain(`<link rel="canonical" href="${SITE}/about" />`);
  expect(aboutHtml).toContain(`<meta property="og:url" content="${SITE}/about" />`);
  expect(aboutHtml).not.toContain("application/ld+json");

  const suppliers = await request.get("/for-suppliers");
  expect(suppliers.status()).toBe(200);
  const suppliersHtml = await suppliers.text();
  expect(suppliersHtml).toContain(
    "<title>Поставщикам HoReCa — HoReCa Marketplace</title>",
  );
  expect(suppliersHtml).toContain(
    `<link rel="canonical" href="${SITE}/for-suppliers" />`,
  );

  const home = await request.get("/");
  expect(home.status()).toBe(200);
  const homeHtml = await home.text();
  expect(homeHtml).toContain(`<link rel="canonical" href="${SITE}/" />`);
  expect(homeHtml).toContain("application/ld+json");

  // A private deep link gets the static noindex shell on the first response.
  const catalog = await request.get("/catalog");
  expect(catalog.status()).toBe(200);
  const catalogHtml = await catalog.text();
  expect(catalogHtml).toContain('<meta name="robots" content="noindex, nofollow" />');
  expect(catalogHtml).not.toContain('rel="canonical"');
  expect(catalogHtml).not.toContain('property="og:');
  expect(catalogHtml).not.toContain("application/ld+json");

  // The SPA fallback is a static noindex shell with no public-only tags.
  const app = await request.get("/app.html");
  expect(app.status()).toBe(200);
  const appHtml = await app.text();
  expect(appHtml).toContain('<meta name="robots" content="noindex, nofollow" />');
  expect(appHtml).not.toContain('rel="canonical"');
  expect(appHtml).not.toContain('property="og:');

  // The static home shell carries indexable metadata and no global noindex.
  const shell = await (await request.get("/")).text();
  expect(shell).toContain('rel="icon"');
  expect(shell).toContain("site.webmanifest");
  expect(shell).toContain('property="og:title"');
  expect(shell).toContain(`<link rel="canonical" href="${SITE}/" />`);
  expect(shell).toContain('<meta name="robots" content="index, follow" />');
  expect(shell).not.toContain("noindex");
});
