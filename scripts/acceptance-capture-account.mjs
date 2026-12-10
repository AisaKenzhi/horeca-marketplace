/*
 * DESIGN-ACCEPT-01 — account-path admin capture (local mocked Supabase build).
 *
 * Mirrors capture-demo.cjs for the fourth surface: admin overview and
 * read-only sections, provider review detail with disabled actions and exact
 * reasons, plus overflow measurements at design-spec widths.
 *
 * All rows are synthetic and every REST/auth call is mocked on the local
 * preview origin. No hosted database, account or external service is touched.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "http://127.0.0.1:4173";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.argv[2] || path.join(ROOT, "docs/design/screenshots/acceptance");
const WIDTHS = [320, 390, 430, 768, 1024, 1440];
const ZOOM_EQUIV_WIDTH = 640;
const SPOT_320 = new Set(["admin-overview", "admin-catalog", "admin-gates"]);

const now = "2026-11-15T09:00:00.000Z";
const ORG = "00000000-0000-4000-8000-000000000402";
const PENDING = "00000000-0000-4000-8000-000000000403";
const OFFER = "00000000-0000-4000-8000-000000000404";
const REQ = "00000000-0000-4000-8000-000000000405";
const LINE = "00000000-0000-4000-8000-000000000406";

fs.mkdirSync(OUT, { recursive: true });

const rows = {
  organizations: [
    {
      id: ORG,
      name: "Кафе «Синтетика» (демо)",
      organization_type: "buyer",
      created_by: ORG,
      created_at: now,
    },
    {
      id: PENDING,
      name: "Поставщик «Гамма» (демо)",
      organization_type: "supplier",
      created_by: ORG,
      created_at: now,
    },
  ],
  organization_memberships: [
    { organization_id: ORG, role: "buyer" },
    { organization_id: PENDING, role: "owner" },
  ],
  buyer_locations: [],
  supplier_profiles: [
    {
      organization_id: PENDING,
      display_name: "Поставщик «Гамма» (демо)",
      verification_status: "pending",
      created_at: now,
    },
  ],
  catalog_offers: [
    {
      id: OFFER,
      supplier_organization_id: PENDING,
      product_id: null,
      supplier_sku: "DEMO-SKU-77",
      title: "Рис круглый (демо)",
      category: "Бакалея",
      sell_unit_label: "мешок 5 кг",
      units_per_sell_unit: 1,
      pack_amount: 5,
      pack_base_unit: "kg",
      price_amount: 420000,
      currency: "KZT",
      moq: 1,
      order_step: 1,
      availability: "in_stock",
      price_valid_until: null,
      is_published: false,
      price_observed_at: now,
      availability_observed_at: now,
      version: 3,
      created_at: now,
      updated_at: now,
    },
  ],
  buyer_procurement_lists: [],
  buyer_procurement_list_items: [],
  buyer_draft_carts: [],
  buyer_draft_cart_items: [],
  buyer_procurement_requests: [
    {
      id: REQ,
      organization_id: ORG,
      draft_cart_id: null,
      buyer_location_id: null,
      buyer_location_name: "Синтетическая точка",
      buyer_location_address: "ул. Демо, 1",
      buyer_location_delivery_zone: null,
      seller_type: "supplier",
      request_status: "submitted",
      source_list_name: null,
      submitted_by: ORG,
      submitted_at: now,
    },
  ],
  buyer_procurement_request_lines: [
    {
      id: LINE,
      organization_id: ORG,
      request_id: REQ,
      catalog_offer_id: OFFER,
      quantity: 2,
      title: "Рис круглый (демо)",
      sell_unit_label: "мешок 5 кг",
      units_per_sell_unit: 1,
      pack_amount: 5,
      pack_base_unit: "kg",
      price_amount: 420000,
      currency: "KZT",
      availability: "in_stock",
      catalog_offer_version: 3,
      price_observed_at: now,
      availability_observed_at: now,
      created_at: now,
    },
  ],
};

const results = {
  base: BASE,
  startedAt: new Date().toISOString(),
  shots: [],
  overflow: [],
  semantics: {},
  consoleErrors: [],
  pageErrors: [],
};

async function mock(page) {
  await page.route(`${BASE}/auth/v1/**`, (route) =>
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ message: "Missing authorization header" }),
    }),
  );
  await page.route(`${BASE}/rest/v1/**`, async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    let body = [];
    if (pathname.includes("/rpc/")) {
      if (pathname.endsWith("/is_platform_moderator")) body = true;
      else if (pathname.endsWith("/list_pending_supplier_profiles"))
        body = [
          {
            organization_id: PENDING,
            display_name: "Поставщик «Гамма» (демо)",
            verification_status: "pending",
            created_at: now,
          },
        ];
      else if (pathname.endsWith("/decide_supplier_verification"))
        body = "00000000-0000-4000-8000-000000000499";
    } else if (request.method() === "GET") {
      const table = pathname.split("/").at(-1) ?? "";
      body = rows[table] ?? [];
    }
    const count = Array.isArray(body) ? body.length : 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: {
        "content-range": `0-${Math.max(0, count - 1)}/${count}`,
        "x-supabase-api-version": "2024-01-01",
      },
      body: JSON.stringify(body),
    });
  });
}

async function measure(page) {
  return page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
  }));
}

async function shot(page, name, width, height) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(120);
  const file = path.join(OUT, `${name}-${width}.png`);
  await page.screenshot({ path: file, fullPage: false });
  results.shots.push({ name, width, height, file: path.basename(file) });
}

async function captureScreen(page, name) {
  for (const width of [...WIDTHS, ZOOM_EQUIV_WIDTH]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(80);
    const m = await measure(page);
    results.overflow.push({
      name,
      width,
      documentWidth: m.documentWidth,
      viewportWidth: m.viewportWidth,
      ok: m.documentWidth <= m.viewportWidth,
    });
  }
  await shot(page, name, 1440, 900);
  await shot(page, name, 390, 844);
  if (SPOT_320.has(name)) await shot(page, name, 320, 568);
}

function marker(text, re) {
  const m = text.match(re);
  return m ? m[0].slice(0, 180) : null;
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
    locale: "ru-RU",
  });
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") results.consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => results.pageErrors.push(String(err)));
  await mock(page);

  await page.goto(`${BASE}/`);
  await page.waitForTimeout(400);
  const select = page.getByLabel("Выбор демонстрационной роли");
  const options = select.locator("option");
  for (let i = 0; i < (await options.count()); i += 1) {
    const text = await options.nth(i).textContent();
    if (text && /Модератор платформы/.test(text)) {
      const value = await options.nth(i).getAttribute("value");
      if (value) await select.selectOption(value);
      break;
    }
  }
  await page.waitForTimeout(400);

  const go = async (next) => {
    await page.evaluate((p) => {
      const current = window.history.state ?? {};
      const idx = (current.idx ?? 0) + 1;
      window.history.pushState({ ...current, idx }, "", p);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }, next);
    await page.waitForTimeout(700);
  };

  await go("/admin");
  await captureScreen(page, "admin-overview");
  const overview = await page.locator("body").innerText();
  results.semantics.overview = {
    heading: marker(overview, /Платформа под контролем/),
    queue: marker(overview, /Очередь проверки поставщиков[^\n]*/),
    pendingIdentity: marker(overview, /Поставщик «Гамма» \(демо\)/),
  };

  await go("/admin/organizations");
  await captureScreen(page, "admin-organizations");
  const organizations = await page.locator("body").innerText();
  results.semantics.organizations = {
    syntheticName: marker(organizations, /Кафе «Синтетика» \(демо\)/),
    readOnly: marker(organizations, /(Нет экрана этой записи|Только чтение)/),
  };

  await go("/admin/catalog");
  await captureScreen(page, "admin-catalog");
  const catalog = await page.locator("body").innerText();
  results.semantics.catalog = {
    unit: marker(catalog, /мешок 5 кг/),
    stale: marker(catalog, /(Цена устарела|Устарела)/),
    disabledReason: marker(catalog, /(Запросить исправление|не подключ[^.]{0,60})/),
  };

  await go("/admin/requests");
  await captureScreen(page, "admin-requests");
  const requests = await page.locator("body").innerText();
  results.semantics.requests = {
    location: marker(requests, /Синтетическая точка/),
    disabledSummary: marker(requests, /Сводка не подключена/),
  };

  await go("/admin/cases");
  await captureScreen(page, "admin-cases");
  const cases = await page.locator("body").innerText();
  results.semantics.cases = {
    emptyState: marker(cases, /хранилище кейсов не подключено[^.]{0,60}/i),
  };

  await go("/admin/gates");
  await captureScreen(page, "admin-gates");
  const gates = await page.locator("body").innerText();
  results.semantics.gates = {
    payments: marker(gates, /Платежи[^\n]{0,60}/),
    readOnly: marker(gates, /(Допуски|не подключ)[^.]{0,80}/i),
  };

  await go(`/admin/moderation/${PENDING}`);
  await captureScreen(page, "admin-moderation");
  const moderation = await page.locator("body").innerText();
  results.semantics.moderation = {
    heading: marker(moderation, /Проверка · Поставщик «Гамма» \(демо\)/),
    limitation: marker(moderation, /не юридическая верификация[^.]{0,60}/i),
    requestMoreReason: marker(moderation, /Запросить сведения[^.]{0,120}/),
  };

  results.finishedAt = new Date().toISOString();
  results.consoleErrors = [...new Set(results.consoleErrors)];
  results.pageErrors = [...new Set(results.pageErrors)];
  fs.writeFileSync(
    path.join(OUT, "results-account.json"),
    JSON.stringify(results, null, 2),
  );
  await browser.close();

  const failed = results.overflow.filter((o) => !o.ok);
  console.log(`shots: ${results.shots.length}`);
  console.log(`overflow failures: ${failed.length}`);
  if (failed.length) console.log(JSON.stringify(failed, null, 2));
  console.log(`console errors: ${results.consoleErrors.length}`);
  console.log(`page errors: ${results.pageErrors.length}`);
  console.log(JSON.stringify(results.semantics, null, 2));
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
