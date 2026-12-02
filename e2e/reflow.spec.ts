import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalOverflowAtSpecWidths } from "./helpers/reflow";

/**
 * DESIGN-ACCEPT-01 reflow gate for the local demo path.
 *
 * Walks the public, buyer, supplier and platform (operator queue + honest
 * admin gate) surfaces through a real in-memory scenario and asserts that no
 * screen scrolls horizontally at design-spec widths 320/390/430/768/1024/1440
 * and at the 200% zoom equivalent (640). The 320px basket check is the
 * regression for the native-select overflow found during acceptance: a long
 * option label used to widen the delivery card to 344px.
 *
 * Synthetic demo data only; nothing is sent or persisted.
 */

async function switchPersona(page: Page, match: RegExp): Promise<void> {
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
  throw new Error(`Demo persona not found for ${match}`);
}

/** Client-side navigation keeps the in-memory demo state intact. */
async function clientNavigate(page: Page, path: string): Promise<void> {
  await page.evaluate((nextPath) => {
    const current = (window.history.state ?? {}) as { idx?: number };
    const idx = (current.idx ?? 0) + 1;
    window.history.pushState({ ...current, idx }, "", nextPath);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, path);
  await page.waitForTimeout(120);
}

test("demo surfaces stay inside every design-spec width", async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "Widths are parametrized per screen; the mobile project would repeat the same measurements.",
  );
  // The walk covers four surfaces and measures every screen at seven widths.
  test.setTimeout(240_000);

  // Public surface.
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expectNoHorizontalOverflowAtSpecWidths(page, "landing");

  await page.goto("/for-suppliers");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expectNoHorizontalOverflowAtSpecWidths(page, "for-suppliers");

  await page.goto("/catalog");
  await expect(page.locator(".catalog-row").first()).toBeVisible();
  await expectNoHorizontalOverflowAtSpecWidths(page, "buyer catalog");

  // Buyer surface: detail, basket, review, submitted procurement, lists,
  // settings, team, documents and notifications.
  await page.locator(".catalog-row h3 a").first().click();
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expectNoHorizontalOverflowAtSpecWidths(page, "offer detail");

  await clientNavigate(page, "/basket");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expectNoHorizontalOverflowAtSpecWidths(page, "basket");

  await page.getByRole("button", { name: "Проверить закупку" }).click();
  await expect(page.getByText(/Я проверил товары, количество и условия/)).toBeVisible();
  await expectNoHorizontalOverflowAtSpecWidths(page, "basket review");

  await page
    .getByRole("checkbox", {
      name: "Я проверил товары, количество и условия по группам",
    })
    .check();
  await page.getByRole("button", { name: "Отправить (демо)" }).click();
  await page.waitForURL(/\/procurement\//);
  await expect(page.getByText(/Родительская закупка/)).toBeVisible();
  await expectNoHorizontalOverflowAtSpecWidths(page, "procurement detail");

  for (const [path, screen] of [
    ["/procurement", "procurement list"],
    ["/lists", "saved lists"],
    ["/settings", "organization settings"],
    ["/team", "organization team"],
    ["/documents", "documents"],
    ["/notifications", "notifications"],
  ] as const) {
    await clientNavigate(page, path);
    await expect(page.locator("main h1, main .page-header h1").first()).toBeVisible();
    await expectNoHorizontalOverflowAtSpecWidths(page, screen);
  }

  // Supplier surface (own branch only; the earlier submit created one suborder).
  await switchPersona(page, /Альфа — оператор каталога/);
  await clientNavigate(page, "/supplier");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expectNoHorizontalOverflowAtSpecWidths(page, "supplier overview");

  await clientNavigate(page, "/supplier/orders");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expectNoHorizontalOverflowAtSpecWidths(page, "supplier orders");

  const reviewLink = page.getByRole("link", { name: /Рассмотреть|Открыть/ }).first();
  if (await reviewLink.isVisible()) {
    await reviewLink.click();
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expectNoHorizontalOverflowAtSpecWidths(page, "supplier order detail");
  }

  await clientNavigate(page, "/supplier/catalog");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expectNoHorizontalOverflowAtSpecWidths(page, "supplier catalog");

  const editLink = page.getByRole("link", { name: "Изменить" }).first();
  if (await editLink.isVisible()) {
    await editLink.click();
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expectNoHorizontalOverflowAtSpecWidths(page, "supplier offer edit");
    await clientNavigate(page, "/supplier");
  }

  for (const [path, screen] of [
    ["/supplier/import", "supplier import"],
    ["/supplier/conditions", "supplier conditions"],
    ["/supplier/profile", "supplier profile"],
  ] as const) {
    await clientNavigate(page, path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expectNoHorizontalOverflowAtSpecWidths(page, screen);
  }

  // Platform surface: demo operator queue, immutable journal and the honest
  // no-local-Supabase admin gate.
  await switchPersona(page, /Модератор платформы/);
  await clientNavigate(page, "/operator");
  await expect(
    page.getByRole("heading", { name: /Кабинет оператора \(демо\)/ }),
  ).toBeVisible();
  await expectNoHorizontalOverflowAtSpecWidths(page, "operator queue");

  await clientNavigate(page, "/operator/audit");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expectNoHorizontalOverflowAtSpecWidths(page, "operator audit");

  await clientNavigate(page, "/admin");
  // Demo build renders the honest no-local-contour gate; the mocked Supabase
  // build renders the admin shell (with a safe data error when REST is not
  // mocked). Both are the real fourth surface, so the gate only asserts a
  // rendered heading plus the width matrix.
  await expect(page.locator("main h1").first()).toBeVisible();
  await expectNoHorizontalOverflowAtSpecWidths(page, "admin surface");
});
