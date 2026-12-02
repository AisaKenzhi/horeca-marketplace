/*
 * DESIGN-ACCEPT-01 — short UI flow recording (buyer happy path).
 *
 * Landing → catalog → offer detail → basket → review → submit → procurement.
 * Demo build only: the repository is in-memory and every value is synthetic.
 */
import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "http://127.0.0.1:4173";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Raw Playwright video (gitignored). Convert to the committed mp4 with:
// ffmpeg -i <raw>/page@*.webm -vf scale=1024:-2 -c:v libx264 -crf 30 \
//   -preset slow -movflags +faststart docs/design/screenshots/acceptance/ui-flow-buyer.mp4
const OUT = process.argv[2] || path.join(ROOT, "test-results/acceptance-video");

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    recordVideo: { dir: OUT, size: { width: 1280, height: 800 } },
    reducedMotion: "reduce",
    locale: "ru-RU",
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/`);
  await page.waitForTimeout(2200);

  await page
    .getByRole("link", { name: /Перейти в каталог/ })
    .first()
    .click();
  await page.waitForTimeout(2400);

  await page.locator(".catalog-row h3 a").first().click();
  await page.waitForTimeout(2600);

  await page
    .locator("nav#primary-nav")
    .getByRole("link", { name: "Корзина" })
    .first()
    .click();
  await page.waitForTimeout(2400);

  await page.getByRole("button", { name: "Проверить закупку" }).click();
  await page.waitForTimeout(2600);

  await page
    .getByRole("checkbox", {
      name: "Я проверил товары, количество и условия по группам",
    })
    .check();
  await page.waitForTimeout(1800);

  await page.getByRole("button", { name: "Отправить (демо)" }).click();
  await page.waitForURL(/\/procurement\//);
  await page.waitForTimeout(2600);

  await page.evaluate(() => window.scrollTo({ top: 420, behavior: "smooth" }));
  await page.waitForTimeout(1800);

  await context.close();
  await browser.close();
  console.log("recording written to", OUT);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
