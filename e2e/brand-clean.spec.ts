import { expect, test, type Page } from "@playwright/test";

/**
 * BRAND-CLEAN-01: every rendered surface a role can reach must be free of
 * "demo", "prototype" and "beta" wording in user-visible text. This runs on
 * the opt-in review build, where all personas and operator tools are visible,
 * so it covers the role-specific screens as well as the public pages.
 */
const FORBIDDEN =
  /(^|[^a-zа-яё0-9])(demo|prototype|beta|демо|прототип|бета)([^a-zа-яё0-9]|$)/i;

/**
 * BRAND-CLEAN-02: no residual concept / synthetic / fictional / future-product
 * / local-environment disclaimers on any rendered surface (ru + kk).
 */
const DISCLAIMER =
  /концепт|синтетическ|вымышленн|будущего продукта|локальная среда|не реальные организации|тұжырымдама|синтетикалық|ойдан шығарылған|болашақ өнім|жергілікті орта/i;

const PUBLIC_PATHS = [
  "/",
  "/about",
  "/for-suppliers",
  "/catalog",
  "/catalog/off-alpha-flour",
  "/basket",
  "/procurement",
  "/lists",
  "/documents",
  "/notifications",
  "/settings",
  "/team",
];

const SUPPLIER_PATHS = [
  "/supplier",
  "/supplier/orders",
  "/supplier/catalog",
  "/supplier/catalog/off-alpha-flour",
  "/supplier/import",
  "/supplier/conditions",
  "/supplier/profile",
];

const PLATFORM_PATHS = [
  "/admin",
  "/admin/gates",
  "/admin/organizations",
  "/admin/requests",
  "/admin/health",
  "/operator",
  "/operator/audit",
];

async function switchPersona(page: Page, match: RegExp): Promise<void> {
  const select = page.getByLabel("Выбор роли");
  await expect(select).toBeVisible();
  const options = select.locator("option");
  const count = await options.count();
  for (let i = 0; i < count; i += 1) {
    const text = await options.nth(i).textContent();
    if (text && match.test(text)) {
      const value = await options.nth(i).getAttribute("value");
      if (value) {
        await select.selectOption(value);
        await expect(select).toHaveValue(value);
        return;
      }
    }
  }
  throw new Error(`persona not found: ${match}`);
}

async function clientNavigate(page: Page, path: string): Promise<void> {
  await page.evaluate((nextPath) => {
    const current = (window.history.state ?? {}) as { idx?: number };
    const idx = (current.idx ?? 0) + 1;
    window.history.pushState({ ...current, idx }, "", nextPath);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, path);
  await page.waitForTimeout(120);
}

async function switchLocale(page: Page, locale: string): Promise<void> {
  const switcher = page.locator(".locale-switcher");
  await switcher.locator(".locale-trigger").click();
  await switcher.locator(`[data-locale="${locale}"]`).click();
  await expect(switcher.locator(".locale-trigger")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
}

async function expectClean(page: Page, path: string): Promise<void> {
  await clientNavigate(page, path);
  await expect(page.locator("main#main")).toBeVisible();
  const text = await page.locator("body").innerText();
  expect(FORBIDDEN.test(text), `forbidden wording on ${path}`).toBe(false);
  expect(DISCLAIMER.test(text), `residual disclaimer on ${path}`).toBe(false);
}

test("public and buyer surfaces carry no demo/prototype/beta wording", async ({
  page,
}) => {
  await page.goto("/");
  await switchPersona(page, /Айдос — владелец кафе/);
  for (const path of PUBLIC_PATHS) {
    await expectClean(page, path);
  }
  await switchLocale(page, "kk");
  for (const path of PUBLIC_PATHS) {
    await expectClean(page, path);
  }
});

test("supplier surfaces carry no demo/prototype/beta wording", async ({ page }) => {
  await page.goto("/");
  await switchPersona(page, /Альфа — оператор каталога/);
  for (const path of SUPPLIER_PATHS) {
    await expectClean(page, path);
  }
  await switchLocale(page, "kk");
  for (const path of SUPPLIER_PATHS) {
    await expectClean(page, path);
  }
});

test("platform surfaces carry no demo/prototype/beta wording", async ({ page }) => {
  await page.goto("/");
  await switchPersona(page, /Модератор платформы/);
  for (const path of PLATFORM_PATHS) {
    await expectClean(page, path);
  }
  await switchLocale(page, "kk");
  for (const path of PLATFORM_PATHS) {
    await expectClean(page, path);
  }
});
