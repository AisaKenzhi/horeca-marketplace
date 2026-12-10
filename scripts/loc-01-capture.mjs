/*
 * LOC-01 — evidence capture for the runtime language switch and the Kazakh UI.
 *
 * Client-only demo build on a loopback preview, synthetic personas. Records:
 *  - 1440px: public landing in RU and KK, buyer catalog and procurement in KK,
 *    supplier orders in KK;
 *  - 390px: public landing (locale switch in the demo bar) and buyer catalog
 *    in KK (locale switch in the workspace header);
 *  - raw semantics as text: <html lang>, role labels, nav labels, status
 *    labels, pack units and the switcher value, so the PR shows exactly what
 *    rendered without a pixel diff.
 *
 * Nothing is registered, ordered, paid or sent; the demo repository is
 * in-memory and every value is synthetic.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.LOC_01_BASE ?? "http://127.0.0.1:4173";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.argv[2] ?? path.join(ROOT, "docs/design/screenshots/loc-01");

fs.mkdirSync(OUT, { recursive: true });

const results = { base: BASE, startedAt: new Date().toISOString(), screens: {} };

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
        await page.waitForTimeout(150);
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
  await page.waitForTimeout(200);
}

async function setPublicLocale(page, locale) {
  await page.locator(".public-demo-bar .locale-switcher select").selectOption(locale);
  await page.waitForTimeout(200);
}

async function setWorkspaceLocale(page, locale) {
  await page.locator(".workspace-header .locale-switcher select").selectOption(locale);
  await page.waitForTimeout(200);
}

async function semantics(page) {
  return {
    htmlLang: await page.locator("html").getAttribute("lang"),
    roleLabel: await page
      .locator(".role-label")
      .first()
      .textContent()
      .catch(() => null),
    navLabels: await page.locator(".sidenav .sideitem span").allTextContents(),
    switcher: await page
      .locator(".locale-switcher select")
      .first()
      .inputValue()
      .catch(() => null),
    statusPills: await page.locator(".pill").allTextContents(),
    packBadges: (await page.locator(".pack-badge").allTextContents()).slice(0, 6),
  };
}

const consoleErrors = [];
const pageErrors = [];

const browser = await chromium.launch();
try {
  // Desktop 1440.
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  desktop.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  desktop.on("pageerror", (e) => pageErrors.push(String(e)));

  // Public landing RU vs KK.
  await desktop.goto(`${BASE}/`, { waitUntil: "networkidle" });
  results.screens.landingRu = {
    htmlLang: await desktop.locator("html").getAttribute("lang"),
    loginLink: await desktop.locator(".public-links a[href='/account']").textContent(),
  };
  await desktop.screenshot({ path: path.join(OUT, "1440-landing-ru.png") });

  await setPublicLocale(desktop, "kk");
  results.screens.landingKk = {
    htmlLang: await desktop.locator("html").getAttribute("lang"),
    loginLink: await desktop.locator(".public-links a[href='/account']").textContent(),
    footer: await desktop.locator(".public-footer").innerText(),
  };
  await desktop.screenshot({ path: path.join(OUT, "1440-landing-kk.png") });

  // Buyer catalog + basket + a submitted request in KK, so the status pills
  // (agreement / fulfillment / payment) render in Kazakh, not Russian.
  await go(desktop, "/catalog");
  results.screens.buyerCatalogKk = await semantics(desktop);
  await desktop.screenshot({ path: path.join(OUT, "1440-buyer-catalog-kk.png") });

  await go(desktop, "/basket");
  results.screens.buyerBasketKk = await semantics(desktop);
  await desktop.screenshot({ path: path.join(OUT, "1440-buyer-basket-kk.png") });

  await desktop.getByRole("button", { name: /Сатып алуды тексеру/ }).click();
  await desktop.waitForTimeout(500);
  const consent = desktop.getByRole("checkbox");
  if (await consent.isVisible().catch(() => false)) {
    if (!(await consent.isChecked().catch(() => false))) await consent.check();
  }
  await desktop.getByRole("button", { name: /Жіберу \(демо\)/ }).click();
  await desktop.waitForURL(/\/procurement\//, { timeout: 10_000 });
  await desktop.waitForTimeout(400);
  results.screens.buyerProcurementDetailKk = await semantics(desktop);
  await desktop.screenshot({ path: path.join(OUT, "1440-buyer-procurement-kk.png") });

  // Supplier orders in KK (the submitted request is now one own suborder).
  await switchPersona(desktop, /supplier\//);
  await go(desktop, "/supplier/orders");
  results.screens.supplierOrdersKk = await semantics(desktop);
  await desktop.screenshot({ path: path.join(OUT, "1440-supplier-orders-kk.png") });
  await desktop.close();

  // Mobile 390.
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  mobile.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  mobile.on("pageerror", (e) => pageErrors.push(String(e)));

  await mobile.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await setPublicLocale(mobile, "kk");
  results.screens.mobileLandingKk = {
    htmlLang: await mobile.locator("html").getAttribute("lang"),
    loginLink: await mobile.locator(".public-links a[href='/account']").textContent(),
    switcher: await mobile
      .locator(".public-demo-bar .locale-switcher select")
      .inputValue(),
  };
  await mobile.screenshot({ path: path.join(OUT, "390-landing-kk.png") });

  await go(mobile, "/catalog");
  results.screens.mobileCatalogKk = {
    ...(await semantics(mobile)),
    headerSwitcher: await mobile
      .locator(".workspace-header .locale-switcher select")
      .inputValue(),
  };
  await mobile.screenshot({ path: path.join(OUT, "390-buyer-catalog-kk.png") });
  await mobile.close();
} finally {
  await browser.close();
}

results.consoleErrors = consoleErrors;
results.pageErrors = pageErrors;
fs.writeFileSync(path.join(OUT, "results.json"), `${JSON.stringify(results, null, 2)}\n`);
console.log(JSON.stringify(results, null, 2));
