/*
 * UI-POLISH-01 — evidence capture for the three review defects.
 *
 * Client-only demo build on a loopback preview, synthetic personas. Records:
 *  - 1440px: buyer catalog (pack badge + sidebar brand), supplier overview
 *    sidebar, operator (admin) sidebar;
 *  - 390px: buyer catalog card pack badge and the mobile bottom bar with the
 *    basket SVG icon;
 *  - visible text of the pack badges and the sidebar brand markup, as text,
 *    so the PR shows exactly what changed without pixel comparison.
 *
 * Nothing is registered, ordered, paid or sent; the demo repository is
 * in-memory and every value is synthetic.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.UI_POLISH_BASE ?? "http://127.0.0.1:4173";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.argv[2] ?? path.join(ROOT, "docs/design/screenshots/ui-polish-01");

fs.mkdirSync(OUT, { recursive: true });

const results = { base: BASE, startedAt: new Date().toISOString(), semantics: {} };

async function switchPersona(page, match) {
  const select = page.getByLabel("Выбор демонстрационной роли");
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
  await page.waitForTimeout(150);
}

async function packBadges(page) {
  return page.locator(".pack-badge").allTextContents();
}

async function sidebarBrand(page) {
  const sidebar = page.locator("#workspace-sidebar");
  return {
    hasTagline: (await sidebar.locator(".brand-tagline").count()) > 0,
    brandText: (await sidebar.locator(".brand").textContent())?.trim() ?? "",
    sidebarOverflow: await sidebar.evaluate((el) => el.scrollWidth - el.clientWidth),
  };
}

const consoleErrors = [];
const pageErrors = [];

const browser = await chromium.launch();
try {
  // Desktop 1440: buyer catalog (badge + compact sidebar brand).
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  desktop.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  desktop.on("pageerror", (e) => pageErrors.push(String(e)));
  await desktop.goto(`${BASE}/catalog`, { waitUntil: "networkidle" });
  await desktop.waitForTimeout(300);
  results.semantics.buyerPackBadges1440 = await packBadges(desktop);
  results.semantics.buyerSidebar1440 = await sidebarBrand(desktop);
  await desktop.screenshot({ path: path.join(OUT, "1440-buyer-catalog.png") });
  await desktop
    .locator("#workspace-sidebar .brand")
    .screenshot({ path: path.join(OUT, "1440-sidebar-brand-buyer.png") });

  // Desktop 1440: supplier and operator (admin) sidebars.
  await switchPersona(desktop, /supplier\/owner/);
  await go(desktop, "/supplier");
  await desktop.waitForTimeout(300);
  results.semantics.supplierSidebar1440 = await sidebarBrand(desktop);
  await desktop.screenshot({ path: path.join(OUT, "1440-supplier-overview.png") });

  await switchPersona(desktop, /platform\//);
  await go(desktop, "/operator");
  await desktop.waitForTimeout(300);
  results.semantics.operatorSidebar1440 = await sidebarBrand(desktop);
  await desktop.screenshot({ path: path.join(OUT, "1440-operator.png") });
  await desktop.close();

  // Mobile 390: buyer catalog badge + bottom bar basket icon.
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  mobile.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  mobile.on("pageerror", (e) => pageErrors.push(String(e)));
  await mobile.goto(`${BASE}/catalog`, { waitUntil: "networkidle" });
  await mobile.waitForTimeout(300);
  results.semantics.buyerPackBadges390 = (await packBadges(mobile)).slice(0, 4);
  results.semantics.basketIcon = await mobile
    .locator(".bottom-nav a[href='/basket'] svg")
    .evaluate((el) => ({
      ariaHidden: el.getAttribute("aria-hidden"),
      viewBox: el.getAttribute("viewBox"),
    }));
  results.semantics.basketLinkText = await mobile
    .locator(".bottom-nav a[href='/basket']")
    .textContent();
  await mobile.screenshot({ path: path.join(OUT, "390-buyer-catalog.png") });
  await mobile
    .locator(".bottom-nav")
    .screenshot({ path: path.join(OUT, "390-bottom-nav.png") });
  await mobile.close();
} finally {
  await browser.close();
}

results.consoleErrors = consoleErrors;
results.pageErrors = pageErrors;
fs.writeFileSync(path.join(OUT, "results.json"), `${JSON.stringify(results, null, 2)}\n`);
console.log(JSON.stringify(results, null, 2));
