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

describe("LocaleSwitcher — LOC-01 runtime language switch", () => {
  it("starts in Russian and switches the whole catalogue to Kazakh", async () => {
    const user = userEvent.setup();
    renderSwitcher();

    expect(screen.getByTestId("probe")).toHaveTextContent("ru:Корзина");

    await user.selectOptions(screen.getByLabelText("Язык интерфейса"), "kk");

    expect(screen.getByTestId("probe")).toHaveTextContent("kk:Себет");
    // The document language follows the choice for assistive tech.
    expect(document.documentElement.lang).toBe("kk");
  });

  it("persists the choice locally and re-applies it on the next load", async () => {
    const user = userEvent.setup();
    renderSwitcher();
    await user.selectOptions(screen.getByLabelText("Язык интерфейса"), "kk");
    expect(window.localStorage.getItem("horeca.locale")).toBe("kk");

    cleanup();
    renderSwitcher();
    expect(screen.getByTestId("probe")).toHaveTextContent("kk:Себет");
    expect(document.documentElement.lang).toBe("kk");
  });

  it("switches back to Russian without a reload", async () => {
    const user = userEvent.setup();
    renderSwitcher();

    const select = screen.getByRole("combobox");
    await user.selectOptions(select, "kk");
    await user.selectOptions(select, "ru");

    expect(screen.getByTestId("probe")).toHaveTextContent("ru:Корзина");
    expect(document.documentElement.lang).toBe("ru");
  });
});
