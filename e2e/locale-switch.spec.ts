import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations } from "./helpers/a11y";

/**
 * LOC-01: runtime language switch.
 *
 * The demo locale is a local choice (persisted in browser storage); it is not a
 * server-side locale and it does not change any permission. These tests prove
 * that switching to Kazakh or English actually re-renders the public chrome and
 * the workspace surfaces, that the choice survives a reload, and that the
 * document language follows it for assistive tech. Local synthetic data only.
 */

type Locale = "ru" | "kk" | "en";

/** The control is a flag trigger that opens a listbox of native language names. */
async function switchLocale(
  page: Page,
  scope: ".public-links" | ".workspace-header",
  locale: Locale,
): Promise<void> {
  await page.locator(`${scope} .locale-switcher .locale-trigger`).click();
  await page.locator(`${scope} .locale-switcher [data-locale="${locale}"]`).click();
}

async function switchPublicLocale(page: Page, locale: Locale): Promise<void> {
  await switchLocale(page, ".public-links", locale);
}

async function switchWorkspaceLocale(page: Page, locale: Locale): Promise<void> {
  await switchLocale(page, ".workspace-header", locale);
}

/** Switch to a demo persona by matching its visible option text. */
async function switchPersona(page: Page, match: RegExp): Promise<void> {
  const select = page.locator(
    ".workspace-header > .persona-switcher:not(.locale-switcher) select",
  );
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
  throw new Error(`Demo persona not found for ${match}`);
}

test("public pages switch to Kazakh, persist, and set the document language", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Войти" })).toBeVisible();

  await switchPublicLocale(page, "kk");

  await expect(page.locator("html")).toHaveAttribute("lang", "kk");
  await expect(page.getByRole("link", { name: "Кіру" })).toBeVisible();
  await expect(
    page.locator(".public-footer").getByRole("link", { name: "Жоба туралы" }),
  ).toBeVisible();

  // The choice is a local preference and must survive a reload.
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "kk");
  await expect(
    page.locator(".public-links .locale-switcher .locale-trigger"),
  ).toContainText("Қазақша");
  await expect(page.getByRole("link", { name: "Кіру" })).toBeVisible();
});

test("public pages and the workspace switch to English, persist, and update SEO", async ({
  page,
}) => {
  await page.goto("/");
  await switchPublicLocale(page, "en");

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(
    page.locator(".public-footer").getByRole("link", { name: "About" }),
  ).toBeVisible();
  await expect(page).toHaveTitle(/procurement for businesses/i);
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveCount(1);
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute(
    "content",
    "en_US",
  );

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.locator(".public-links .locale-switcher .locale-trigger"),
  ).toContainText("English");

  // The open menu keeps every language name readable, including on mobile
  // where the trigger itself collapses to the flag.
  await page.locator(".public-links .locale-switcher .locale-trigger").click();
  for (const name of ["Русский", "Қазақша", "English"]) {
    await expect(page.getByRole("option", { name })).toBeVisible();
  }
  await page.keyboard.press("Escape");

  await page.goto("/catalog");
  await expect(page.locator(".role-label")).toHaveText("BUYER WORKSPACE");
  await expect(page.locator("a:visible", { hasText: "Basket" }).first()).toBeVisible();

  // Held-group reasons come from the English catalogue, not Russian domain text.
  await page.goto("/basket");
  await expect(
    page.getByText(/does not confirm a sufficient quantity/).first(),
  ).toBeVisible();

  // Switching back in-place restores Russian without a reload.
  await switchWorkspaceLocale(page, "ru");
  await expect(page.locator(".role-label")).toHaveText("КАБИНЕТ ПОКУПАТЕЛЯ");
});

test("Russian-only account path is marked lang=ru while the demo stays Kazakh", async ({
  page,
}) => {
  await page.goto("/");
  await switchPublicLocale(page, "kk");
  await expect(page.locator("html")).toHaveAttribute("lang", "kk");

  await page.getByRole("link", { name: "Кіру" }).click();
  await expect(page).toHaveURL(/\/account/);

  // The account path is out of the LOC-01 slice and renders Russian; its
  // subtree must not inherit the Kazakh document language.
  await expect(page.locator(".account-lang-scope")).toHaveAttribute("lang", "ru");
  await expect(page.locator("html")).toHaveAttribute("lang", "kk");
  await expect(
    page
      .getByRole("heading", {
        name: /Подключите тестовый Supabase|Вход в Aspazo|Вход в аккаунт/,
      })
      .first(),
  ).toBeVisible();
});

test("buyer workspace renders Kazakh navigation, role label and availability", async ({
  page,
}) => {
  await page.goto("/");
  await switchPublicLocale(page, "kk");

  // Reload keeps the stored locale; the buyer is the default demo persona.
  await page.goto("/catalog");

  await expect(page.locator(".role-label")).toHaveText("САТЫП АЛУШЫ КАБИНЕТІ");
  await expect(page.locator("a:visible", { hasText: "Себет" }).first()).toBeVisible();
  // "Қолжетімділік" is the Kazakh header for the availability column.
  await expect(page.getByText("Қолжетімділік", { exact: false }).first()).toBeVisible();

  // A status label on the procurement screen must follow Kazakh too.
  await page.goto("/procurement");
  await expect(page.locator(".role-label")).toHaveText("САТЫП АЛУШЫ КАБИНЕТІ");

  // Switching back in-place restores Russian without a reload.
  await switchWorkspaceLocale(page, "ru");
  await expect(page.locator(".role-label")).toHaveText("КАБИНЕТ ПОКУПАТЕЛЯ");
  await expect(page.locator("a:visible", { hasText: "Корзина" }).first()).toBeVisible();
});

test("supplier workspace switches persona and shows Kazakh supplier chrome", async ({
  page,
}) => {
  await page.goto("/");
  await switchPublicLocale(page, "kk");
  await page.goto("/supplier");

  // The default buyer cannot act as a supplier, so switch persona in the shell.
  await switchPersona(page, /Альфа/);

  await expect(page.locator(".role-label")).toHaveText("ЖЕТКІЗУШІ КАБИНЕТІ");
  await expect(page.getByRole("link", { name: "Менің каталогым" })).toBeVisible();
});

test("platform gate keeps its honest boundary in Kazakh", async ({ page }) => {
  await page.goto("/");
  await switchPublicLocale(page, "kk");
  await page.goto("/admin");

  const gateHeading = page.getByRole("heading", { name: "Платформа панелі" });
  if (await gateHeading.isVisible().catch(() => false)) {
    await expect(gateHeading).toBeVisible();
    // The demo gate and the local-Supabase account gate share the same honest
    // Kazakh claim: access is granted only through a trusted server role.
    await expect(page.getByText(/сенімді серверлік/).first()).toBeVisible();
  } else {
    // Mock-Supabase build: the workspace renders instead of the gate, but the
    // admin chrome must still be Kazakh.
    await expect(page.getByRole("link", { name: "Шолу" })).toBeVisible();
  }
});

test("axe WCAG 2.1 A/AA stays clean in Kazakh on the landing and catalog", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await switchPublicLocale(page, "kk");
  await expectNoA11yViolations(page, "landing (kk)");

  await page.goto("/catalog");
  await expectNoA11yViolations(page, "catalog (kk)");
});
