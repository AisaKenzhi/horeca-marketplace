// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AppProvider, useApp } from "@/app/store";
import { LocaleSwitcher } from "./LocaleSwitcher";

function Probe(): ReactNode {
  const { config, messages } = useApp();
  return (
    <p data-testid="probe">
      {config.locale}:{messages.nav.basket}
    </p>
  );
}

function renderSwitcher(): void {
  render(
    <AppProvider>
      <LocaleSwitcher />
      <Probe />
    </AppProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.lang = "";
});

afterEach(() => cleanup());

describe("LocaleSwitcher — LOC-02 flag language switch", () => {
  it("shows the current language with a flag and opens all three options", async () => {
    const user = userEvent.setup();
    renderSwitcher();

    const trigger = screen.getByRole("button", { name: /Язык интерфейса/ });
    expect(trigger).toHaveTextContent("Русский");

    await user.click(trigger);

    const listbox = screen.getByRole("listbox", { name: /Язык интерфейса/ });
    expect(listbox).toBeInTheDocument();
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Русский",
      "Қазақша",
      "English",
    ]);
  });

  it("switches the whole catalogue to Kazakh and sets the document language", async () => {
    const user = userEvent.setup();
    renderSwitcher();

    expect(screen.getByTestId("probe")).toHaveTextContent("ru:Корзина");

    await user.click(screen.getByRole("button", { name: /Язык интерфейса/ }));
    await user.click(screen.getByRole("option", { name: "Қазақша" }));

    expect(screen.getByTestId("probe")).toHaveTextContent("kk:Себет");
    expect(document.documentElement.lang).toBe("kk");
    expect(window.localStorage.getItem("horeca.locale")).toBe("kk");
  });

  it("switches to English without a reload", async () => {
    const user = userEvent.setup();
    renderSwitcher();

    await user.click(screen.getByRole("button", { name: /Язык интерфейса/ }));
    await user.click(screen.getByRole("option", { name: "English" }));

    expect(screen.getByTestId("probe")).toHaveTextContent("en:Basket");
    expect(document.documentElement.lang).toBe("en");
    expect(window.localStorage.getItem("horeca.locale")).toBe("en");
  });

  it("persists the choice locally and re-applies it on the next load", async () => {
    const user = userEvent.setup();
    renderSwitcher();
    await user.click(screen.getByRole("button", { name: /Язык интерфейса/ }));
    await user.click(screen.getByRole("option", { name: "English" }));

    cleanup();
    renderSwitcher();
    expect(screen.getByTestId("probe")).toHaveTextContent("en:Basket");
    expect(screen.getByRole("button", { name: /Interface language/ })).toHaveTextContent(
      "English",
    );
  });

  it("is keyboard-operable: arrows move focus, Escape closes and restores it", async () => {
    const user = userEvent.setup();
    renderSwitcher();
    const trigger = screen.getByRole("button", { name: /Язык интерфейса/ });

    trigger.focus();
    await user.keyboard("{Enter}");
    const options = screen.getAllByRole("option");
    // Focus starts on the active language.
    expect(options[0]).toHaveFocus();

    await user.keyboard("{ArrowDown}");
    expect(options[1]).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByTestId("probe")).toHaveTextContent("kk:Себет");

    await user.click(trigger);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
