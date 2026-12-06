/*
 * Regenerates `public/og-banner.png` from `public/og-banner.svg`.
 *
 * X Cards and most link previews do not render SVG, so the public pages point
 * at a raster banner. The SVG stays the editable source; run this script after
 * changing it:
 *
 *   node scripts/generate-og-banner.mjs
 *
 * This is a maintainer tool, not part of the app build.
 */
import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.join(ROOT, "public/og-banner.svg");
const OUTPUT = path.join(ROOT, "public/og-banner.png");

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  await page.goto(`file://${SOURCE}`, { waitUntil: "load" });
  await page.screenshot({ path: OUTPUT });
} finally {
  await browser.close();
}
console.log(`Wrote ${OUTPUT}`);
