import { expect, type Page } from "@playwright/test";

/**
 * DESIGN-ACCEPT-01 reflow gate: the design spec (§8) lists 320, 390, 430,
 * 768, 1024 and 1440 px plus a 200% zoom pass. A 1280px window at 200% zoom
 * is equivalent to a 640 CSS-px layout, so the same overflow rule is applied
 * at 640. Local data tables may own a named scroll container, but the page
 * itself must never scroll horizontally.
 */
export const SPEC_WIDTHS = [320, 390, 430, 768, 1024, 1440] as const;
export const ZOOM_EQUIV_WIDTH = 640;
export const REFLOW_WIDTHS = [...SPEC_WIDTHS, ZOOM_EQUIV_WIDTH] as const;

export async function expectNoHorizontalOverflow(
  page: Page,
  screen: string,
): Promise<void> {
  const { documentWidth, viewportWidth } = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
  }));
  expect(
    documentWidth,
    `horizontal overflow on ${screen}: document ${documentWidth}px, viewport ${viewportWidth}px`,
  ).toBeLessThanOrEqual(viewportWidth);
}

/**
 * Measures one settled screen at every spec width (and the 200% zoom
 * equivalent), then restores the desktop viewport so the caller can keep
 * clicking at a comfortable size.
 */
export async function expectNoHorizontalOverflowAtSpecWidths(
  page: Page,
  screen: string,
): Promise<void> {
  for (const width of REFLOW_WIDTHS) {
    await page.setViewportSize({ width, height: width < 768 ? 800 : 900 });
    await expectNoHorizontalOverflow(page, `${screen} @${width}px`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}
