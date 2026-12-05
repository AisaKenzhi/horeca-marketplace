// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { AppProvider } from "@/app/store";
import { BuyerMobileNav } from "./BuyerMobileNav";

function renderNav(): void {
  render(
    <MemoryRouter>
      <AppProvider>
        <BuyerMobileNav />
      </AppProvider>
    </MemoryRouter>,
  );
}

async function openSheet(user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> {
  const more = screen.getByRole("button", { name: "Ещё" });
  await user.click(more);
  return more;
}

afterEach(() => cleanup());

describe("BuyerMobileNav — keyboard-modality of the «Ещё» sheet", () => {
  it("moves focus into the sheet after it mounts, not before", async () => {
    const user = userEvent.setup();
    renderNav();

    await openSheet(user);

    // The link only exists after the open render, so focusing it in the click
    // handler used to focus nothing and leave focus on the trigger.
    expect(screen.getByRole("link", { name: "Списки закупок" })).toHaveFocus();
  });

  it("traps Tab inside the dialog and wraps in both directions", async () => {
    const user = userEvent.setup();
    renderNav();
    await openSheet(user);

    const close = screen.getByRole("button", { name: "Закрыть" });
    const last = screen.getByRole("link", { name: "Организация" });

    last.focus();
    await user.tab();
    expect(close).toHaveFocus();

    await user.tab({ shift: true });
    expect(last).toHaveFocus();
  });

  it("closes on Escape from anywhere on the document and restores focus", async () => {
    const user = userEvent.setup();
    renderNav();
    const more = await openSheet(user);

    // Focus deliberately outside the sheet: a handler bound to the sheet only
    // would never see this key press.
    more.focus();
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(more).toHaveFocus();
  });

  it("returns focus to the trigger when closed with the close button", async () => {
    const user = userEvent.setup();
    renderNav();
    const more = await openSheet(user);

    await user.click(screen.getByRole("button", { name: "Закрыть" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(more).toHaveFocus();
  });
});

describe("BuyerMobileNav — basket icon (UI-POLISH-01)", () => {
  it("renders the basket link with an SVG icon, not the 🗑 emoji", () => {
    // Regression: the 🗑 emoji rendered as tofu on some Linux systems and as
    // a bin on macOS/mobile. The decorative mark must come from the shared
    // icon set, and the visible label still carries the meaning.
    renderNav();

    const basket = screen.getByRole("link", { name: "Корзина" });
    expect(basket.querySelector("svg")).not.toBeNull();
    expect(basket.textContent).not.toContain("🗑");
    // The icon is decorative: no accessible name is added on top of the label.
    expect(basket.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
