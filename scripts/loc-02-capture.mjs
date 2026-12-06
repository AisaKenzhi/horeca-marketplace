/*
 * LOC-02 — evidence capture for the trilingual UI and the flag switcher.
 *
 * Client-only demo build on a loopback preview, synthetic personas. Records:
 *  - 1440px: public landing in RU / KK / EN, the open flag menu, about and
 *    supplier pages in English, buyer catalog, supplier overview and the admin
 *    gate in English;
 *  - 390px: public landing in English, the open flag menu, buyer catalog;
 *  - raw semantics as text: <html lang>, title, og:locale, hreflang count,
 *    role/nav labels and the switcher label, so the PR shows exact rendering.
 *
 * Nothing is registered, ordered, paid or sent; the demo repository is
 * in-memory and every value is synthetic.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.LOC_02_BASE ?? "http://127.0.0.1:4173";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.argv[2] ?? path.join(ROOT, "docs/design/screenshots/loc-02");

fs.mkdirSync(OUT, { recursive: true });

const results = { base: BASE, startedAt: new Date().toISOString(), screens: {} };
const consoleErrors = [];
const pageErrors = [];

async function switchLocale(page, scope, locale) {
  const switcher = page.locator(`${scope} .locale-switcher`);
  await switcher.locator(".locale-trigger").click();
  await page.waitForTimeout(120);
  await switcher.locator(`[data-locale="${locale}"]`).click();
  await page.waitForTimeout(250);
}

async function switchPersona(page, match) {
  const select = page
    .locator(".workspace-header > .persona-switcher:not(.locale-switcher) select")
    .first();
  const options = select.locator("option");
  const count = await options.count();
  for (let i = 0; i < count; i += 1) {
    const text = await options.nth(i).textContent();
    if (text && match.test(text)) {
      const value = await options.nth(i).getAttribute("value");
      if (value) {
        await select.selectOption(value);
        await page.waitForTimeout(200);
        return;
      }
    }
  }
  throw new Error(`demo persona not found: ${match}`);
}

async function go(page, nextPath) {
  await page.evaluate((p) => {
    const current = window.history.state ?? {};
    const idx = (current.idx ?? 0) + 1;
    window.history.pushState({ ...current, idx }, "", p);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, nextPath);
  await page.waitForTimeout(250);
}

async function semantics(page, scope) {
  return {
    htmlLang: await page.locator("html").getAttribute("lang"),
    title: await page.title(),
    ogLocale: await page
      .locator('meta[property="og:locale"]')
      .getAttribute("content")
      .catch(() => null),
    hreflangCount: await page.locator('link[rel="alternate"][hreflang]').count(),
    switcher: await page
      .locator(`${scope} .locale-switcher .locale-trigger`)
      .innerText()
      .catch(() => null),
    roleLabel: await page
      .locator(".role-label")
      .first()
      .textContent()
      .catch(() => null),
    navLabels: await page.locator(".sidenav .sideitem span").allTextContents(),
  };
}

async function shoot(page, name) {
  await page.screenshot({ path: path.join(OUT, name), fullPage: false });
}

const browser = await chromium.launch();
try {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  desktop.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  desktop.on("pageerror", (e) => pageErrors.push(String(e)));

  await desktop.goto(`${BASE}/`, { waitUntil: "networkidle" });
  results.screens.landingRu = await semantics(desktop, ".public-links");
  await shoot(desktop, "1440-landing-ru.png");

  await switchLocale(desktop, ".public-links", "kk");
  results.screens.landingKk = {
    ...(await semantics(desktop, ".public-links")),
    footer: await desktop.locator(".public-footer").innerText(),
  };
  await shoot(desktop, "1440-landing-kk.png");

  await switchLocale(desktop, ".public-links", "en");
  results.screens.landingEn = {
    ...(await semantics(desktop, ".public-links")),
    loginLink: await desktop.locator(".public-links a[href='/account']").textContent(),
    footer: await desktop.locator(".public-footer").innerText(),
  };
  await shoot(desktop, "1440-landing-en.png");

  // The flag menu itself, open on the active English option.
  await desktop.locator(".public-links .locale-switcher .locale-trigger").click();
  await desktop.waitForTimeout(150);
  await shoot(desktop, "1440-locale-menu-en.png");
  await desktop.keyboard.press("Escape");

  await go(desktop, "/about");
  results.screens.aboutEn = await semantics(desktop, ".public-links");
  await shoot(desktop, "1440-about-en.png");

  await go(desktop, "/for-suppliers");
  results.screens.forSuppliersEn = await semantics(desktop, ".public-links");
  await shoot(desktop, "1440-for-suppliers-en.png");

  await go(desktop, "/catalog");
  results.screens.buyerCatalogEn = await semantics(desktop, ".workspace-header");
  await shoot(desktop, "1440-buyer-catalog-en.png");

  // Held-group reasons must come from the English catalogue, not the domain.
  await go(desktop, "/basket");
  results.screens.buyerBasketEn = {
    ...(await semantics(desktop, ".workspace-header")),
    blockers: await desktop.locator(".blockers li").allTextContents(),
  };
  await shoot(desktop, "1440-buyer-basket-en.png");

  await switchPersona(desktop, /Альфа — оператор каталога/);
  await go(desktop, "/supplier");
  results.screens.supplierOverviewEn = await semantics(desktop, ".workspace-header");
  await shoot(desktop, "1440-supplier-overview-en.png");

  await switchPersona(desktop, /Модератор платформы/);
  await go(desktop, "/admin");
  results.screens.adminGateEn = await semantics(desktop, ".workspace-header");
  await shoot(desktop, "1440-admin-en.png");
  await desktop.close();

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  mobile.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  mobile.on("pageerror", (e) => pageErrors.push(String(e)));

  await mobile.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await switchLocale(mobile, ".public-links", "en");
  results.screens.mobileLandingEn = await semantics(mobile, ".public-links");
  await shoot(mobile, "390-landing-en.png");

  await mobile.locator(".public-links .locale-switcher .locale-trigger").click();
  await mobile.waitForTimeout(150);
  await shoot(mobile, "390-locale-menu-en.png");
  await mobile.keyboard.press("Escape");

  await go(mobile, "/catalog");
  results.screens.mobileCatalogEn = await semantics(mobile, ".workspace-header");
  await shoot(mobile, "390-buyer-catalog-en.png");
  await mobile.close();
} finally {
  await browser.close();
}

results.consoleErrors = consoleErrors;
results.pageErrors = pageErrors;
fs.writeFileSync(path.join(OUT, "results.json"), `${JSON.stringify(results, null, 2)}\n`);
console.log(JSON.stringify(results, null, 2));
