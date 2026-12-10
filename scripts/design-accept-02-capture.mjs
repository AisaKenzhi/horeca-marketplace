/*
 * DESIGN-ACCEPT-02 — acceptance evidence for screens added or changed after
 * DESIGN-ACCEPT-01 and LOC-01.
 *
 * Runs against the LOCAL mocked-Supabase build (`npm run e2e:ci` build) on a
 * loopback preview. Every auth/REST call is mocked in the browser; nothing is
 * hosted, registered, ordered, paid or sent, and every value is synthetic.
 *
 * Records:
 *  - 1440/390 (+320 spot) for `/admin/cases` and `/admin/health`;
 *  - the account privacy panel and the close-account confirmation state at
 *    1440/390 (logged-in local mock session);
 *  - buyer notifications at 1440/390 in RU and 390 in KK (LOC-01 check);
 *  - post-UI-POLISH-01 surfaces: catalog cards RU/KK, the compact sidebar
 *    brand and the mobile buyer bottom bar;
 *  - overflow measurements at the design-spec widths plus the 200% zoom
 *    equivalent (640 CSS px), and raw semantics as text.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.DESIGN_ACCEPT_BASE ?? "http://127.0.0.1:4173";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT =
  process.argv[2] ?? path.join(ROOT, "docs/design/screenshots/design-accept-02");
const WIDTHS = [320, 390, 430, 768, 1024, 1440];
const ZOOM_EQUIV_WIDTH = 640;
const SPOT_320 = new Set(["admin-cases", "admin-health", "buyer-catalog"]);

const now = "2026-12-05T09:00:00.000Z";
const USER_ID = "00000000-0000-4000-8000-000000000021";
const ORG = "00000000-0000-4000-8000-000000000031";
const LOCATION = "00000000-0000-4000-8000-000000000041";
const SUPPLIER_ORG = "00000000-0000-4000-8000-000000000081";
const OFFER = "00000000-0000-4000-8000-000000000051";

const user = {
  id: USER_ID,
  aud: "authenticated",
  role: "authenticated",
  email: "acceptance.buyer@example.test",
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: {},
  identities: [],
  email_confirmed_at: now,
};

const rows = {
  organizations: [
    {
      id: ORG,
      name: "Кафе «Синтетика» (демо)",
      organization_type: "buyer",
      created_by: USER_ID,
      created_at: now,
      archived_at: null,
    },
  ],
  organization_memberships: [{ organization_id: ORG, role: "buyer" }],
  buyer_locations: [
    {
      id: LOCATION,
      organization_id: ORG,
      name: "Синтетическая точка",
      address: "ул. Демо, 1",
      delivery_zone: null,
      created_at: now,
    },
  ],
  supplier_profiles: [
    {
      organization_id: SUPPLIER_ORG,
      display_name: "Поставщик «Гамма» (демо)",
      verification_status: "approved",
      created_at: now,
    },
  ],
  catalog_offers: [
    {
      id: OFFER,
      supplier_organization_id: SUPPLIER_ORG,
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
      is_published: true,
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
  buyer_procurement_requests: [],
  buyer_procurement_request_lines: [],
};

fs.mkdirSync(OUT, { recursive: true });

const results = {
  base: BASE,
  startedAt: new Date().toISOString(),
  build: "local mocked Supabase (VITE_SUPABASE_URL=http://127.0.0.1:4173)",
  shots: [],
  overflow: [],
  semantics: {},
  consoleErrors: [],
  pageErrors: [],
};

function fulfill(route, body, status = 200) {
  const count = Array.isArray(body) ? body.length : 1;
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: {
      "content-range": `0-${Math.max(0, count - 1)}/${count}`,
      "x-supabase-api-version": "2024-01-01",
    },
    body: JSON.stringify(body),
  });
}

async function mockSupabase(page) {
  await page.route(`${BASE}/auth/v1/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "POST" && url.pathname.endsWith("/token")) {
      await fulfill(route, {
        access_token: "mock-access-token",
        token_type: "bearer",
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: "mock-refresh-token",
        user,
      });
      return;
    }
    if (request.method() === "GET" && url.pathname.endsWith("/user")) {
      await fulfill(route, user);
      return;
    }
    if (request.method() === "POST" && url.pathname.endsWith("/logout")) {
      await route.fulfill({ status: 204, body: "" });
      return;
    }
    await fulfill(route, { message: "Missing authorization header" }, 401);
  });

  await page.route(`${BASE}/rest/v1/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const table = url.pathname.split("/").at(-1) ?? "";
    if (url.pathname.includes("/rpc/")) {
      if (url.pathname.endsWith("/is_platform_moderator")) {
        await fulfill(route, true);
        return;
      }
      if (
        url.pathname.endsWith("/my_privacy_status") ||
        url.pathname.endsWith("/list_my_notifications") ||
        url.pathname.endsWith("/list_organization_members") ||
        url.pathname.endsWith("/list_pending_supplier_profiles") ||
        url.pathname.endsWith("/list_buyer_supplier_suborder_workflows")
      ) {
        await fulfill(route, []);
        return;
      }
      if (url.pathname.endsWith("/my_notification_unread_count")) {
        await fulfill(route, 0);
        return;
      }
      await fulfill(route, []);
      return;
    }
    if (request.method() === "GET") {
      await fulfill(route, rows[table] ?? []);
      return;
    }
    await fulfill(route, []);
  });

  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== BASE && !route.request().url().startsWith("data:")) {
      await route.abort();
      return;
    }
    await route.fallback();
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
  await page.waitForTimeout(150);
  const file = path.join(OUT, `${name}-${width}.png`);
  await page.screenshot({ path: file, fullPage: false });
  results.shots.push({ name, width, height, file: path.basename(file) });
}

async function elementShot(page, locator, name, width) {
  await page.setViewportSize({ width, height: 900 });
  await page.waitForTimeout(150);
  await locator.scrollIntoViewIfNeeded();
  const file = path.join(OUT, `${name}-${width}.png`);
  await locator.screenshot({ path: file });
  results.shots.push({ name, width, file: path.basename(file) });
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

async function go(page, next, wait = 500) {
  await page.evaluate((p) => {
    const current = window.history.state ?? {};
    const idx = (current.idx ?? 0) + 1;
    window.history.pushState({ ...current, idx }, "", p);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, next);
  await page.waitForTimeout(wait);
}

async function setWorkspaceLocale(page, locale) {
  await page.locator(".workspace-header .locale-switcher select").selectOption(locale);
  await page.waitForTimeout(200);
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
  await mockSupabase(page);

  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });

  // --- Buyer surfaces (default demo persona is the buyer owner). ----------
  await go(page, "/catalog", 800);
  await captureScreen(page, "buyer-catalog");
  const catalogRu = await page.locator("body").innerText();
  results.semantics.buyerCatalogRu = {
    heading: marker(catalogRu, /Всё для вашей кухни[^\n]*/),
    packagingUnit: marker(catalogRu, /мешок 5 кг/),
    noLatinUnit: /(^|\s)\d+\s*kg(\s|$)/u.test(catalogRu) ? false : true,
  };

  const brand = page.locator("aside.sidebar .brand");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(150);
  const brandBox = await brand.boundingBox();
  const tagline = page.locator("aside.sidebar .brand-tagline");
  results.semantics.sidebarBrand = {
    visible: await brand.isVisible(),
    sidebarWidth: brandBox ? Math.round(brandBox.width) : null,
    compactTaglineHidden: (await tagline.count()) === 0,
    name: (await page.locator("aside.sidebar .brand-name").innerText()).trim(),
  };
  await elementShot(page, brand, "buyer-sidebar-brand", 1440);

  await setWorkspaceLocale(page, "kk");
  await captureScreen(page, "buyer-catalog-kk");
  await elementShot(page, page.locator(".bottom-nav"), "buyer-mobile-nav-kk", 390);
  const mobileNav = page.locator(".bottom-nav");
  results.semantics.mobileNav = {
    visible: await mobileNav.isVisible(),
    labels: (await mobileNav.locator("a").allTextContents()).map((t) => t.trim()),
    svgIcon: (await mobileNav.locator("svg").count()) > 0,
  };
  await setWorkspaceLocale(page, "ru");

  await go(page, "/notifications", 700);
  await captureScreen(page, "buyer-notifications");
  const notificationsRu = await page.locator("body").innerText();
  results.semantics.notificationsRu = {
    heading: marker(notificationsRu, /Уведомления[^\n]*/),
    emptyState: marker(notificationsRu, /(Пока нет уведомлений|Нет уведомлений|Демо-)/),
  };
  await setWorkspaceLocale(page, "kk");
  await shot(page, "buyer-notifications-kk", 390, 844);
  results.semantics.notificationsKk = {
    heading: marker(await page.locator("body").innerText(), /Хабарламалар[^\n]*/),
  };
  await setWorkspaceLocale(page, "ru");

  // --- Platform admin (server role mocked, synthetic rows only). ----------
  await go(page, "/admin/health", 1200);
  await captureScreen(page, "admin-health");
  const health = await page.locator("body").innerText();
  results.semantics.adminHealth = {
    heading: marker(health, /Наблюдаемость[^\n]*|Состояние контура[^\n]*/),
    overall: marker(
      health,
      /(доступен|деградац|недоступ|неизвестн|unknown|degraded)[^\n]*/i,
    ),
    honestBoundary: marker(
      health,
      /(Внешний мониторинг|не health-эндпоинт|не доказательство)[^\n]*/,
    ),
  };

  await go(page, "/admin/cases", 1200);
  await captureScreen(page, "admin-cases");
  const cases = await page.locator("body").innerText();
  results.semantics.adminCases = {
    heading: marker(cases, /Обращения[^\n]*/),
    emptyOrList: marker(cases, /(хранилище кейсов не подключено|Открыть обращение)/i),
  };

  // --- Account privacy / close account (local mock session). -------------
  await page.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Пароль").fill("test-password-123");
  await page.getByRole("button", { name: "Войти" }).last().click();
  await page.getByRole("heading", { name: "Рабочее пространство" }).waitFor();
  await page.waitForTimeout(600);

  const privacy = page.locator("#workspace-privacy");
  await privacy.waitFor();
  await elementShot(page, privacy, "account-privacy", 1440);
  await elementShot(page, privacy, "account-privacy", 390);

  const closeButton = page
    .locator("#workspace-privacy")
    .getByRole("button", { name: "Закрыть аккаунт" });
  const disabledBefore = await closeButton.isDisabled();
  // Both the typed confirmation and a real reason are required; nothing is
  // submitted, the shot only shows the guard state.
  await page.locator("#privacy-closure-reason").fill("Синтетическая проверка");
  await page.locator("#privacy-closure-confirm").fill("ЗАКРЫТЬ");
  await page.waitForTimeout(150);
  const disabledAfter = await closeButton.isDisabled();
  await elementShot(page, privacy, "account-close-confirm", 1440);
  const privacyText = await privacy.innerText();
  results.semantics.accountPrivacy = {
    heading: marker(privacyText, /Данные и конфиденциальность[^\n]*/),
    noticeVersion: marker(privacyText, /Версия уведомления: [^\n]*/),
    closureTitle: marker(privacyText, /Закрытие аккаунта[^\n]*/),
    closeDisabledBeforeConfirmation: disabledBefore,
    closeDisabledAfterConfirmation: disabledAfter,
  };

  results.finishedAt = new Date().toISOString();
  results.consoleErrors = [...new Set(results.consoleErrors)];
  results.pageErrors = [...new Set(results.pageErrors)];
  fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify(results, null, 2));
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
