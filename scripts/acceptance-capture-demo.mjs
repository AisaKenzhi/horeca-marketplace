/*
 * DESIGN-ACCEPT-01 — demo-path acceptance capture.
 *
 * Walks the client-only demo build (in-memory seed, synthetic personas) and
 * records:
 *  - curated desktop (1440x900) and mobile (390x844) screenshots,
 *  - a 320x568 spot-check set for the narrowest reflow width,
 *  - horizontal-overflow measurements at 320/390/430/768/1024/1440 plus
 *    640 (1280px window at 200% zoom),
 *  - visible semantic markers (demo labels, units, freshness, blocked
 *    reasons, revision) as text, not screenshots,
 *  - console/page errors.
 *
 * Nothing is registered, ordered, paid or sent: the demo repository is
 * in-memory and every value is synthetic.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "http://127.0.0.1:4173";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.argv[2] || path.join(ROOT, "docs/design/screenshots/acceptance");
const WIDTHS = [320, 390, 430, 768, 1024, 1440];
const ZOOM_EQUIV_WIDTH = 640; // 1280px window at 200% zoom ≈ 640 CSS px
const SPOT_320 = new Set([
  "landing",
  "catalog",
  "basket",
  "basket-review",
  "procurement-detail",
  "revision-proposal",
  "supplier-orders",
  "operator-queue",
  "admin-gate",
]);

fs.mkdirSync(OUT, { recursive: true });

const results = {
  base: BASE,
  startedAt: new Date().toISOString(),
  shots: [],
  overflow: [],
  semantics: {},
  consoleErrors: [],
  pageErrors: [],
};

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

/** Client-side navigation keeps the in-memory demo state intact. */
async function go(page, nextPath) {
  await page.evaluate((p) => {
    const current = window.history.state ?? {};
    const idx = (current.idx ?? 0) + 1;
    window.history.pushState({ ...current, idx }, "", p);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, nextPath);
  await page.waitForTimeout(120);
}

async function measure(page) {
  return page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
  }));
}

async function bodyText(page) {
  return (await page.locator("body").innerText()).replace(/\s+/g, " ").trim();
}

/** Muted but visible snapshot at every spec width; PNG files stay small. */
async function shot(page, name, width, height) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(120);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(60);
  const file = path.join(OUT, `${name}-${width}.png`);
  await page.screenshot({ path: file, fullPage: false });
  results.shots.push({ name, width, height, file: path.basename(file) });
}

async function recordOverflow(page, name) {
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
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** Curated viewport screenshots at 1440 + 390, plus 320 for the spot set. */
async function captureScreen(page, name) {
  await recordOverflow(page, name);
  await shot(page, name, 1440, 900);
  await shot(page, name, 390, 844);
  if (SPOT_320.has(name)) await shot(page, name, 320, 568);
}

function marker(text, re) {
  const m = text.match(re);
  return m ? m[0].slice(0, 160) : null;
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

  // --- public surface -------------------------------------------------------
  await page.goto(`${BASE}/`);
  await page.waitForTimeout(250);
  await captureScreen(page, "landing");
  const landing = await bodyText(page);
  results.semantics.landing = {
    demoMarker: marker(landing, /(демо|ДЕМО)[^.]{0,40}/),
    heroCta: marker(landing, /Перейти в каталог/),
  };

  await page.goto(`${BASE}/for-suppliers`);
  await page.waitForTimeout(250);
  await captureScreen(page, "for-suppliers");
  const forSuppliers = await bodyText(page);
  results.semantics.forSuppliers = {
    registrationNotPublication: marker(
      forSuppliers,
      /(заявк[аи][^.]{0,120}модерац[^.]{0,80})/i,
    ),
  };

  // --- buyer surface --------------------------------------------------------
  await page.goto(`${BASE}/catalog`);
  await page.waitForTimeout(300);
  await captureScreen(page, "catalog");
  const catalog = await bodyText(page);
  results.semantics.catalog = {
    unitLabel: marker(catalog, /мешок 5 кг/),
    freshness: marker(catalog, /(Цена[^.]{0,60}обновлен[^.]{0,40})/i),
    demoIdentity: marker(catalog, /\(демо\)/),
  };

  await page.locator(".catalog-row h3 a").first().click();
  await page.waitForTimeout(250);
  const offerPath = new URL(page.url()).pathname;
  await captureScreen(page, "offer-detail");
  const detail = await bodyText(page);
  results.semantics.offerDetail = {
    path: offerPath,
    unitPrice: marker(detail, /Цена за[^.]{0,40}/),
    moq: marker(detail, /Минимум[^.]{0,40}/),
    availability: marker(detail, /Наличие[^.]{0,60}/),
    supplierIdentity: marker(detail, /Поставщик[^.]{0,60}/),
  };

  await go(page, "/basket");
  await captureScreen(page, "basket");
  const basket = await bodyText(page);
  results.semantics.basket = {
    groups: (basket.match(/Ожидает|готов/gi) || []).slice(0, 4),
    blockedHeading: marker(basket, /Проблемы, мешающие отправке/),
    blockedReason: marker(basket, /Доступность «мало[^.]{0,140}/i),
  };

  await page.getByRole("button", { name: "Проверить закупку" }).click();
  await page.waitForTimeout(250);
  await captureScreen(page, "basket-review");
  const review = await bodyText(page);
  results.semantics.basketReview = {
    blockedReason: marker(review, /Доступность «мало[^.]{0,140}/i),
    revision: marker(review, /Подтверждённая версия[^.]{0,40}/),
    consent: marker(review, /Я проверил товары, количество и условия по группам/),
    totals: marker(review, /Итого[^.]{0,80}/),
  };

  await page
    .getByRole("checkbox", {
      name: "Я проверил товары, количество и условия по группам",
    })
    .check();
  await page.getByRole("button", { name: "Отправить (демо)" }).click();
  await page.waitForURL(/\/procurement\//, { timeout: 10_000 });
  await page.waitForTimeout(300);
  const procurementPath = new URL(page.url()).pathname;
  await captureScreen(page, "procurement-detail");
  const procurement = await bodyText(page);
  results.semantics.procurementDetail = {
    path: procurementPath,
    parentHeading: marker(procurement, /Родительская закупка/),
    suborder: marker(procurement, /Ожидает ответа поставщика/),
    demoIdentity: marker(procurement, /\(демо\)/),
  };

  await go(page, "/procurement");
  await captureScreen(page, "procurement-list");

  await go(page, "/lists");
  await captureScreen(page, "lists");
  const lists = await bodyText(page);
  results.semantics.lists = {
    demoList: marker(lists, /Демо-закупка на неделю/),
    repeatAction: marker(lists, /Повторить закупку/),
  };

  await go(page, "/settings");
  await captureScreen(page, "settings");
  const settings = await bodyText(page);
  results.semantics.settings = {
    org: marker(settings, /Организация[^.]{0,60}/),
    locations: marker(settings, /точк[^.]{0,60}/i),
  };

  await go(page, "/team");
  await captureScreen(page, "team");
  const team = await bodyText(page);
  results.semantics.team = {
    roles: (team.match(/владелец|закупщик|приёмщик|наблюдатель/gi) || []).slice(0, 4),
    lastOwner: marker(team, /последн[^.]{0,60}/i),
  };

  await go(page, "/documents");
  await captureScreen(page, "documents");
  await go(page, "/notifications");
  await captureScreen(page, "notifications");

  // --- supplier surface: order operator proposes a new revision ------------
  await switchPersona(page, /Альфа — оператор заказов/);
  await go(page, "/supplier/orders");
  await captureScreen(page, "supplier-orders");
  const supplierOrders = await bodyText(page);
  results.semantics.supplierOrders = {
    ownSuborder: marker(supplierOrders, /Ожидает|Новая|Принят/),
  };

  const reviewLink = page.getByRole("link", { name: /Рассмотреть|Открыть/ }).first();
  if (!(await reviewLink.isVisible())) {
    throw new Error("supplier order review link is missing after submit");
  }
  await reviewLink.click();
  await page.waitForTimeout(250);
  await captureScreen(page, "supplier-order-detail");
  const orderDetail = await bodyText(page);
  results.semantics.supplierOrderDetail = {
    headline: marker(orderDetail, /Альфа[^·]{0,40}·[^.]{0,40}/),
    states: (orderDetail.match(/готов|отгружен|получен/gi) || []).slice(0, 3),
  };

  // A supplier change is a new revision, never a silent overwrite.
  const priceField = page.getByLabel(/Цена за упаковку:/).first();
  const currentPrice = Number(await priceField.inputValue());
  await priceField.fill(String(currentPrice + 100));
  await page.getByLabel("Причина изменения").fill("Изменение цены поставщиком (демо)");
  await page.getByRole("button", { name: /Предложить редакцию/ }).click();
  await page.waitForTimeout(300);
  await captureScreen(page, "supplier-revision-sent");
  const revisionSent = await bodyText(page);
  results.semantics.supplierRevisionSent = {
    confirmation: marker(revisionSent, /Редакция отправлена покупателю/),
  };

  // The buyer decides on the exact revision; nothing is auto-applied.
  await switchPersona(page, /Айдос — владелец кафе/);
  await go(page, "/procurement");
  const awaitingRow = page
    .locator(".suborder-item")
    .filter({ hasText: "Ожидает решения покупателя" })
    .first();
  await awaitingRow.getByRole("link", { name: "Открыть" }).click();
  await page.waitForTimeout(300);
  await captureScreen(page, "revision-proposal");
  const proposal = await bodyText(page);
  results.semantics.revisionProposal = {
    heading: marker(proposal, /Поставщик предложил изменение/),
    currentRevision: marker(proposal, /Текущая редакция[^.]{0,40}/),
    proposedRevision: marker(proposal, /Предложено · редакция[^.]{0,40}/),
    acceptAction: marker(proposal, /Принять изменение/),
  };
  await page.getByRole("button", { name: "Принять изменение" }).first().click();
  await page.waitForTimeout(300);
  await captureScreen(page, "revision-accepted");
  const accepted = await bodyText(page);
  results.semantics.revisionAccepted = {
    state: marker(accepted, /Согласование: Подтверждено[^.]{0,40}/),
  };

  // --- supplier surface: catalog operator ---------------------------------
  await switchPersona(page, /Альфа — оператор каталога/);
  await go(page, "/supplier");
  await captureScreen(page, "supplier-overview");
  const supplierOverview = await bodyText(page);
  results.semantics.supplierOverview = {
    ownBranch: marker(supplierOverview, /Альфа[^.]{0,40}/),
    demoIdentity: marker(supplierOverview, /\(демо\)/),
  };

  await go(page, "/supplier/catalog");
  await captureScreen(page, "supplier-catalog");
  const supplierCatalog = await bodyText(page);
  results.semantics.supplierCatalog = {
    unit: marker(supplierCatalog, /мешок 5 кг/),
    freshness: marker(supplierCatalog, /(Цена[^.]{0,60}обновлен[^.]{0,40})/i),
  };

  const editLink = page.getByRole("link", { name: "Изменить" }).first();
  if (await editLink.isVisible()) {
    await editLink.click();
    await page.waitForTimeout(250);
    await captureScreen(page, "supplier-offer-edit");
  }

  await go(page, "/supplier/import");
  await captureScreen(page, "supplier-import");
  const supplierImport = await bodyText(page);
  results.semantics.supplierImport = {
    csvRules: marker(supplierImport, /CSV[^.]{0,80}/),
    disabledOrHint: marker(supplierImport, /(не публикует|черновик|проверк)[^.]{0,80}/i),
  };

  await go(page, "/supplier/conditions");
  await captureScreen(page, "supplier-conditions");
  const conditions = await bodyText(page);
  results.semantics.supplierConditions = {
    minimum: marker(conditions, /минимальн[^.]{0,60}/i),
    zones: marker(conditions, /зон[^.]{0,60}/i),
  };

  await go(page, "/supplier/profile");
  await captureScreen(page, "supplier-profile");
  const profile = await bodyText(page);
  results.semantics.supplierProfile = {
    verification: marker(profile, /(проверк|модерац|статус)[^.]{0,80}/i),
    demoIdentity: marker(profile, /\(демо\)/),
  };

  // --- platform surface (demo queue + honest admin gate) --------------------
  await switchPersona(page, /Модератор платформы/);
  await go(page, "/operator");
  await captureScreen(page, "operator-queue");
  const operator = await bodyText(page);
  results.semantics.operatorQueue = {
    moderation: marker(operator, /(модерац|очеред)[^.]{0,80}/i),
    demoIdentity: marker(operator, /\(демо\)/),
  };

  await go(page, "/operator/audit");
  await captureScreen(page, "operator-audit");
  const audit = await bodyText(page);
  results.semantics.operatorAudit = {
    journal: marker(audit, /Журнал[^.]{0,80}/),
  };

  await go(page, "/admin");
  await captureScreen(page, "admin-gate");
  const adminGate = await bodyText(page);
  results.semantics.adminGate = {
    honestGate: marker(adminGate, /только с локальным Supabase-контуром[^.]{0,80}/),
  };

  results.finishedAt = new Date().toISOString();
  results.consoleErrors = [...new Set(results.consoleErrors)];
  results.pageErrors = [...new Set(results.pageErrors)];
  fs.writeFileSync(path.join(OUT, "results-demo.json"), JSON.stringify(results, null, 2));
  await browser.close();

  const failed = results.overflow.filter((o) => !o.ok);
  console.log(`shots: ${results.shots.length}`);
  console.log(`overflow failures: ${failed.length}`);
  if (failed.length) console.log(JSON.stringify(failed, null, 2));
  console.log(`console errors: ${results.consoleErrors.length}`);
  console.log(JSON.stringify(results.consoleErrors.slice(0, 5), null, 2));
  console.log(`page errors: ${results.pageErrors.length}`);
  console.log(JSON.stringify(results.semantics, null, 2));
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
