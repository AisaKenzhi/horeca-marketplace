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
