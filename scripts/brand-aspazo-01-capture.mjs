/*
 * BRAND-ASPAZO-01 — evidence capture for the Aspazo rebrand.
 *
 * Records the screens whose visible brand or copy changed (public landing,
 * about, supplier entry, buyer workspace shell + catalog, supplier overview /
 * profile, admin gate) at 1440px and 390px, plus the rendered robots
 * directive for the public pages and the private app shell. Runs against the
 * local loopback preview build (start `npm run preview` first, with
 * VITE_ENABLE_DEMO_TOOLS=true so the persona switcher is available).
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BRAND_ASPAZO_01_BASE ?? "http://127.0.0.1:4173";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.argv[2] ?? path.join(ROOT, "docs/design/screenshots/brand-aspazo-01");

fs.mkdirSync(OUT, { recursive: true });

const PUBLIC = [
  { path: "/", slug: "landing" },
  { path: "/about", slug: "about" },
  { path: "/for-suppliers", slug: "for-suppliers" },
];

const ROLES = [
  {
    persona: /Айдос — владелец кафе/,
    screens: [
      { path: "/catalog", slug: "catalog" },
      { path: "/settings", slug: "settings" },
    ],
  },
  {
    persona: /Альфа — оператор каталога/,
    screens: [
      { path: "/supplier", slug: "supplier-overview" },
      { path: "/supplier/profile", slug: "supplier-profile" },
    ],
  },
  {
    persona: /Модератор платформы/,
    screens: [{ path: "/admin", slug: "admin-gate" }],
  },
];

const results = { base: BASE, startedAt: new Date().toISOString(), screens: {} };
const consoleErrors = [];
const pageErrors = [];

async function metadata(page) {
  return page.evaluate(() => {
    const attr = (selector, name) =>
      document.querySelector(selector)?.getAttribute(name) ?? null;
    return {
      htmlLang: document.documentElement.getAttribute("lang"),
      title: document.title,
      robots: attr('meta[name="robots"]', "content"),
      canonical: attr('link[rel="canonical"]', "href"),
      favicon: attr('link[rel="icon"]', "href"),
    };
  });
}

async function switchPersona(page, match) {
  const select = page.getByLabel("Выбор роли");
  const options = select.locator("option");
  await options.first().waitFor({ state: "attached" });
  const count = await options.count();
  for (let i = 0; i < count; i += 1) {
    const text = await options.nth(i).textContent();
    if (text && match.test(text)) {
      const value = await options.nth(i).getAttribute("value");
      await select.selectOption(value ?? "");
      return;
    }
  }
  throw new Error(`persona not found: ${match}`);
}

async function clientNavigate(page, nextPath) {
  await page.evaluate((next) => {
    const current = window.history.state ?? {};
    const idx = (current.idx ?? 0) + 1;
    window.history.pushState({ ...current, idx }, "", next);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, nextPath);
  await page.waitForTimeout(150);
}

const browser = await chromium.launch();
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: width === 1440 ? 900 : 844 },
    });
    const page = await context.newPage();
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(`${width}px: ${message.text()}`);
    });
    page.on("pageerror", (error) => pageErrors.push(`${width}px: ${String(error)}`));

    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    for (const item of PUBLIC) {
      await page.goto(`${BASE}${item.path}`, { waitUntil: "networkidle" });
      results.screens[`${width}-${item.slug}`] = await metadata(page);
      await page.screenshot({
        path: path.join(OUT, `${item.slug}-${width}.png`),
        fullPage: true,
      });
    }

    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    for (const role of ROLES) {
      await switchPersona(page, role.persona);
      for (const item of role.screens) {
        await clientNavigate(page, item.path);
        results.screens[`${width}-${item.slug}`] = await metadata(page);
        await page.screenshot({
          path: path.join(OUT, `${item.slug}-${width}.png`),
          fullPage: true,
        });
      }
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    }

    await context.close();
  }
} finally {
  await browser.close();
}

// Raw responses without JavaScript: what a crawler or link scraper sees.
results.rawRoutes = {};
for (const route of ["/", "/about", "/for-suppliers", "/catalog"]) {
  const response = await fetch(`${BASE}${route}`);
  const html = await response.text();
  results.rawRoutes[route] = {
    status: response.status,
    robots: html.match(/<meta name="robots" content="([^"]+)"/)?.[1] ?? null,
    canonical: html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? null,
    title: html.match(/<title>([^<]+)<\/title>/)?.[1] ?? null,
  };
}

results.consoleErrors = consoleErrors;
results.pageErrors = pageErrors;
fs.writeFileSync(path.join(OUT, "results.json"), `${JSON.stringify(results, null, 2)}\n`);
console.log(JSON.stringify(results, null, 2));
