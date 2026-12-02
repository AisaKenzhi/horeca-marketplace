import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Client-side navigation for the demo shell.
 *
 * Public pages have a guest header (brand + sign-in/catalog actions) and keep
 * the informational links in the footer; workspace pages have the sidebar or
 * the collapsed mobile menu. Navigate through the app so the in-memory demo
 * state survives, and open the collapsed workspace menu only when hidden.
 */
async function clickIfVisible(locator: Locator): Promise<boolean> {
  const count = await locator.count();
  for (let index = 0; index < count; index += 1) {
    const item = locator.nth(index);
    if (await item.isVisible()) {
      await item.click();
      return true;
    }
  }
  return false;
}

async function openWorkspaceNav(page: Page): Promise<void> {
  // Wait for the workspace shell: right after a route change the previous
  // public header can still be mounted for a frame.
  await expect(page.locator(".workspace-header")).toBeVisible();
  const nav = page.locator("nav#primary-nav");
  if (await nav.isVisible()) return;
  await clickIfVisible(page.locator(".workspace-menu"));
  await expect(nav).toBeVisible();
}

export async function navTo(page: Page, name: string): Promise<void> {
  const guestHeader = page.locator(".public-header");
  const isGuestPage = (await guestHeader.count()) > 0 && (await guestHeader.isVisible());

  if (isGuestPage) {
    const guestNav = page.locator("nav#primary-nav");
    if (await clickIfVisible(guestNav.getByRole("link", { name, exact: false }))) {
      return;
    }
    // Footer/hero links are the mobile path to informational pages.
    if (
      await clickIfVisible(
        page
          .locator(".public-main, .public-footer")
          .getByRole("link", { name, exact: false }),
      )
    ) {
      return;
    }
    // Any workspace-only target first enters the demo through the catalog.
    await page.getByRole("link", { name: "Начать закупку" }).first().click();
    await expect(page.locator(".workspace-header")).toBeVisible();
  }

  await openWorkspaceNav(page);
  await page
    .locator("nav#primary-nav")
    .getByRole("link", { name, exact: false })
    .first()
    .click();
}
