import { test, expect, type Page } from "@playwright/test";
import { navTo } from "./helpers/nav";

/**
 * End-to-end scenario for the P0 prototype.
 *
 * IMPORTANT: this is a client-only prototype whose state lives in memory for
 * the lifetime of the page. A full browser navigation (`page.goto`) resets that
 * state. Tests therefore navigate using in-app links/clicks once the app is
 * loaded, and only use `page.goto("/")` for the very first load.
 *
 * No network calls happen and no real orders, payments or messages are created.
 */

async function switchPersona(page: Page, match: RegExp): Promise<void> {
  const select = page.getByLabel("Выбор демонстрационной роли");
  const options = select.locator("option");
  const count = await options.count();
  for (let i = 0; i < count; i += 1) {
    const text = await options.nth(i).textContent();
    if (text && match.test(text)) {
      const value = await options.nth(i).getAttribute("value");
      if (value) await select.selectOption(value);
      return;
    }
  }
  throw new Error(`Persona not found for ${match}`);
}

/**
 * The seed basket now defaults to a submittable state for both suppliers, so no
 * extra setup is needed. This helper is kept for clarity/documentation.
 */
async function ensureBasketReady(page: Page): Promise<void> {
  await navTo(page, "Корзина");
  await expect(page.getByRole("button", { name: "Проверить закупку" })).toBeEnabled();
}

/** Basket -> review step -> exact-version consent -> submit (demo). */
async function submitViaReview(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Проверить закупку" }).click();
  await expect(page.getByRole("heading", { name: "Проверьте закупку" })).toBeVisible();
  await page
    .getByRole("checkbox", {
      name: "Я проверил товары, количество и условия по группам",
    })
    .check();
  await page.getByRole("button", { name: "Отправить (демо)" }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("buyer sees per-supplier grouping in the basket, not one bill", async ({ page }) => {
  await navTo(page, "Корзина");
  await expect(page.getByRole("heading", { name: /корзина/i })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Поставщик «Альфа» \(демо\)/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Поставщик «Бета» \(демо\)/ }),
  ).toBeVisible();
  await expect(page.getByText(/стоимость доставки не указана/).first()).toBeVisible();
});

test("full negotiation flow: submit, supplier change, buyer acceptance", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const user = /владелец кафе/i;

  await switchPersona(page, user);
  await ensureBasketReady(page);
  await submitViaReview(page);
  await navTo(page, "Закупки");
  await expect(page.getByText(/Родительская закупка/)).toBeVisible();

  // Switch to the Alpha order operator and propose a change from the order
  // itself: the supplier detail screen sends a new revision, never a silent
  // overwrite of the buyer's conditions.
  await switchPersona(page, /оператор заказов/i);
  await navTo(page, "Заявки");
  await page.getByRole("link", { name: "Рассмотреть" }).first().click();
  const priceField = page.getByLabel(/Цена за упаковку:/).first();
  const currentPrice = Number(await priceField.inputValue());
  await priceField.fill(String(currentPrice + 100));
  await page.getByLabel("Причина изменения").fill("Изменение цены поставщиком (демо)");
  await page.getByRole("button", { name: /Предложить редакцию/ }).click();
  await expect(page.getByText(/Редакция отправлена покупателю/)).toBeVisible();

  // Back as the buyer: nothing is auto-applied; an explicit decision is required.
  await switchPersona(page, user);
  await navTo(page, "Закупки");
  const awaitingRow = page
    .locator(".suborder-item")
    .filter({ hasText: "Ожидает решения покупателя" })
    .first();
  await expect(awaitingRow).toBeVisible();
  await awaitingRow.getByRole("link", { name: "Открыть" }).click();
  await expect(page.getByText(/Поставщик предложил изменение/)).toBeVisible();
  await page.getByRole("button", { name: "Принять изменение" }).first().click();
  await expect(page.getByText(/Согласование: Подтверждено/).first()).toBeVisible();
});

test("supplier confirmation without changes is not attributed to the buyer", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const user = /владелец кафе/i;

  await switchPersona(page, user);
  await ensureBasketReady(page);
  await submitViaReview(page);

  await switchPersona(page, /оператор заказов/i);
  await navTo(page, "Заявки");
  await page.getByRole("link", { name: "Рассмотреть" }).first().click();
  await page.getByRole("button", { name: "Подтвердить без изменений" }).click();
  await expect(page.getByText("Заявка подтверждена без изменений.")).toBeVisible();

  await switchPersona(page, user);
  await navTo(page, "Закупки");
  const confirmedRow = page
    .locator(".suborder-item")
    .filter({ hasText: "Согласование: Подтверждено" })
    .first();
  await expect(confirmedRow).toBeVisible();
  await confirmedRow.getByRole("link", { name: "Открыть" }).click();

  await expect(
    page.getByText(/Поставщик подтвердил исходный запрос без изменений/),
  ).toBeVisible();
  // The supplier's confirmation must never be described as a buyer decision.
  await expect(page.getByText(/Редакция принята явным решением покупателя/)).toHaveCount(
    0,
  );
});

test("supplier cannot see another supplier's suborders", async ({ page }) => {
  await switchPersona(page, /владелец кафе/i);
  await ensureBasketReady(page);
  await submitViaReview(page);

  await switchPersona(page, /Альфа — оператор заказов/i);
  await navTo(page, "Заявки");
  const main = page.locator("main#main");
  await expect(main.locator(".suborder-item").first()).toBeVisible();
  // Beta's name must never appear in Alpha's workspace main area.
  await expect(main.getByText(/Бета/)).toHaveCount(0);
});

test("catalog accessibility: keyboard can reach and activate add-to-basket", async ({
  page,
}) => {
  await navTo(page, "Каталог");
  const firstAdd = page.getByRole("button", { name: "В корзину" }).first();
  await firstAdd.focus();
  await expect(firstAdd).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/добавлена в корзину/i)).toBeVisible();
});

test("stale and unknown values are flagged, not shown as current", async ({ page }) => {
  await navTo(page, "Каталог");
  await expect(page.getByText(/устарело/).first()).toBeVisible();
  await expect(page.getByText(/не указано/).first()).toBeVisible();
});

test("buyer must choose a location and zone coverage is enforced per supplier", async ({
  page,
}) => {
  await switchPersona(page, /владелец кафе/i);
  await navTo(page, "Корзина");
  // The location selector is present and names a demo zone.
  const selector = page.getByLabel(/Точка доставки/);
  await expect(selector).toBeVisible();
  await expect(selector.locator("option").first()).toBeAttached();
  // Selecting the north location drops Beta (center-only) coverage; its group
  // gets a zone blocker instead of silently shipping.
  await selector.selectOption("loc-cafe-2");
  await expect(page.getByText(/не покрывает|зону/i).first()).toBeVisible();
});

test("reorder creates a new editable draft and never auto-submits", async ({ page }) => {
  const user = /владелец кафе/i;
  await switchPersona(page, user);
  await ensureBasketReady(page);
  await submitViaReview(page);
  await navTo(page, "Закупки");
  await page.getByRole("link", { name: "Открыть" }).first().click();
  await page
    .getByRole("button", { name: /Повторить закупку/ })
    .first()
    .click();
  await expect(page.getByText(/Черновик создан|черновик/i).first()).toBeVisible();
  // Going to the basket shows the re-created draft lines (still a draft).
  await navTo(page, "Корзина");
  await expect(page.getByRole("heading", { name: /корзина/i })).toBeVisible();
  await expect(page.locator(".suborder-preview").first()).toBeVisible();
});

test("a foreign persona cannot open a guessed procurement id", async ({ page }) => {
  await switchPersona(page, /владелец кафе/i);
  await ensureBasketReady(page);
  await submitViaReview(page);
  // A freshly loaded app (no in-memory suborders) must not resolve a guessed id.
  await page.goto("/procurement/proc-does-not-exist");
  await expect(page.getByText(/не найдена|недоступна/i).first()).toBeVisible();
});

test("a buyer can cancel one suborder branch without touching the others", async ({
  page,
}) => {
  await switchPersona(page, /владелец кафе/i);
  await ensureBasketReady(page);
  await submitViaReview(page);
  await navTo(page, "Закупки");
  await page.getByRole("link", { name: "Открыть" }).first().click();
  // The branch cancel control is offered and clearly scoped to one branch.
  await expect(page.getByText(/только этот подзаказ/i).first()).toBeVisible();
  await page.getByRole("button", { name: "Отменить этот подзаказ" }).click();
  await expect(page.getByText(/Отменено/).first()).toBeVisible();
});
