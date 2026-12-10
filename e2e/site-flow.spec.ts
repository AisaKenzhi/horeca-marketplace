import { expect, test } from "@playwright/test";

test("public supplier page is reachable and keeps honest boundaries", async ({
  page,
}) => {
  await page.goto("/for-suppliers");
  await expect(
    page.getByRole("heading", { level: 1, name: "Понятный процесс." }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Стать поставщиком" })).toHaveAttribute(
    "href",
    /\/account\?intent=supplier&mode=sign_up/,
  );
  await expect(page.getByText(/Регистрация не означает одобрения/)).toBeVisible();
  await expect(
    page.getByText(/Оплата, счета, возвраты и реальная доставка/),
  ).toBeVisible();

  const { documentWidth, viewportWidth } = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
  }));
  expect(documentWidth).toBeLessThanOrEqual(viewportWidth);
});

test("guest navigation exposes supplier entry and how-it-works", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Основная навигация" });
  // Mobile keeps the brand and the two actions; the informational links live
  // in the header on desktop and in the footer on mobile.
  await expect(nav.getByRole("link", { name: "Войти" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Начать закупку" })).toBeVisible();
  const footer = page.locator(".public-footer");
  await expect(footer.getByRole("link", { name: "Поставщикам" })).toBeVisible();
  await expect(footer.getByRole("link", { name: "О проекте" })).toBeVisible();
  await footer.getByRole("link", { name: "Поставщикам" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Понятный процесс." }),
  ).toBeVisible();

  await page.goto("/");
  await page.locator(".public-footer").getByRole("link", { name: "О проекте" }).click();
  await expect(
    page.getByRole("heading", { name: "Закупки — рабочий процесс." }),
  ).toBeVisible();
});
