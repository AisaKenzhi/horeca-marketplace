import { test, expect, type Page } from "@playwright/test";
import { navTo } from "./helpers/nav";
import AxeBuilder from "@axe-core/playwright";

/**
 * Automated accessibility regression gate.
 *
 * This runs axe-core (WCAG 2.1 A/AA rule tags) against every screen a persona
 * can reach in the P0 prototype, in both desktop and mobile projects. It proves
 * the local implementation carries no *automatically detectable* violations —
 * it does not replace a manual screen-reader / keyboard pass, and it says
 * nothing about visual design quality.
 *
 * No network calls happen; the app is client-only and the scan is hermetic.
 */

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/** Switch to a demo persona by matching its visible option text. */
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

/** Assert the current screen has no detectable WCAG 2.1 A/AA violation. */
async function expectNoA11yViolations(page: Page, screen: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  // Surface a readable summary when it fails.
  const summary = violations
    .map(
      (v) =>
        `[${v.impact}] ${v.id}: ${v.help} @ ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
    )
    .join("\n");
  expect(violations, `a11y violations on ${screen}:\n${summary}`).toEqual([]);
}

// A full axe pass over every reachable screen is CPU-heavy; on a loaded local
// runner it can exceed the shared 30s default. Keep the gate, give it room.
test.setTimeout(180_000);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("accessibility: every reachable screen is free of detectable WCAG 2.1 A/AA violations", async ({
  page,
}) => {
  // Buyer screens. "/" is the public landing; scan it explicitly first,
  // then enter the catalog through the primary nav like a user would.
  await expectNoA11yViolations(page, "landing");

  // Public supplier landing is a reachable guest screen too.
  await page.goto("/for-suppliers");
  await expectNoA11yViolations(page, "for suppliers");
  await page.goto("/");

  await navTo(page, "Каталог");
  await expectNoA11yViolations(page, "catalog");

  // Product detail (BUY-SCREENS-01): independent price/availability badges.
  await page.locator(".catalog-row h3 a").first().click();
  await expectNoA11yViolations(page, "offer detail");
  await navTo(page, "Корзина");
  await expectNoA11yViolations(page, "basket");

  // Review step with exact-version consent before the request is created.
  await page.getByRole("button", { name: "Проверить закупку" }).click();
  await expectNoA11yViolations(page, "basket review");
  await page
    .getByRole("checkbox", {
      name: "Я проверил товары, количество и условия по группам",
    })
    .check();
  await page.getByRole("button", { name: "Отправить (демо)" }).click();
  await page.waitForURL(/\/procurement\//);
  await expectNoA11yViolations(page, "procurement confirmation");

  await navTo(page, "Закупки");
  await expectNoA11yViolations(page, "procurement list");

  await navTo(page, "Списки");
  await expectNoA11yViolations(page, "saved lists");

  await navTo(page, "Документы");
  await expectNoA11yViolations(page, "documents");

  await navTo(page, "Уведомления");
  await expectNoA11yViolations(page, "notifications");

  await navTo(page, "Организация");
  await expectNoA11yViolations(page, "organization settings");
  await page.getByRole("link", { name: "Команда и доступ" }).click();
  await expectNoA11yViolations(page, "organization team");
  await page.getByRole("link", { name: "Организация и точки" }).click();

  // Mobile project only: the buyer bottom bar's "more" sheet must also pass.
  const moreButton = page.getByRole("button", { name: "Ещё" });
  if (await moreButton.isVisible()) {
    await moreButton.click();
    await expectNoA11yViolations(page, "buyer more sheet");
    await page.getByRole("button", { name: "Закрыть" }).click();
  }

  // Platform operator screens.
  await switchPersona(page, /Модератор платформы/);
  await page.waitForTimeout(200);
  await expectNoA11yViolations(page, "operator cockpit");

  await navTo(page, "Журнал");
  await expectNoA11yViolations(page, "audit journal");

  // Supplier screens (supplier-side persona, DESIGN-SUPPLIER-01 shell).
  await switchPersona(page, /Альфа — оператор каталога/);
  await page.waitForTimeout(200);
  await navTo(page, "Обзор");
  await expectNoA11yViolations(page, "supplier overview");

  // The earlier submit gave this supplier one own suborder.
  await navTo(page, "Заявки");
  await expectNoA11yViolations(page, "supplier orders");
  const reviewLink = page.getByRole("link", { name: "Рассмотреть" }).first();
  if (await reviewLink.isVisible()) {
    await reviewLink.click();
    await expectNoA11yViolations(page, "supplier order detail");
  }

  await navTo(page, "Мой каталог");
  await expectNoA11yViolations(page, "supplier catalog");
  await page.getByRole("link", { name: "Изменить" }).first().click();
  await expectNoA11yViolations(page, "supplier offer edit");

  await navTo(page, "Импорт");
  await expectNoA11yViolations(page, "supplier import");

  await navTo(page, "Условия и зоны");
  await expectNoA11yViolations(page, "supplier conditions");

  await navTo(page, "Профиль");
  await expectNoA11yViolations(page, "supplier profile");

  // Mobile project only: the supplier bottom bar's "more" sheet must pass too.
  const supplierMore = page.getByRole("button", { name: "Ещё" });
  if (await supplierMore.isVisible()) {
    await supplierMore.click();
    await expectNoA11yViolations(page, "supplier more sheet");
    await page.getByRole("button", { name: "Закрыть" }).click();
  }
});
