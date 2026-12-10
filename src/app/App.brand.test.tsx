// @vitest-environment jsdom
import { cleanup, render, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { AppProvider } from "@/app/store";
import { App } from "./App";

function renderAt(path: string): void {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppProvider>
        <App />
      </AppProvider>
    </MemoryRouter>,
  );
}

afterEach(() => cleanup());

describe("brand — UI-POLISH-01 sidebar tagline", () => {
  it("omits the tagline in the narrow workspace sidebar instead of clipping it", () => {
    // Regression: <Brand /> in the 218px sidebar clipped "ЗАКУПКИ ДЛЯ ВАШЕГО
    // ДЕЛА" mid-word. The sidebar brand must be compact; the clipped element
    // must not be rendered at all.
    renderAt("/catalog");

    const sidebar = document.getElementById("workspace-sidebar");
    expect(sidebar).not.toBeNull();
    expect(
      within(sidebar as HTMLElement).getByText("aspazo", { exact: false }),
    ).toBeTruthy();
    expect(sidebar?.querySelector(".brand-mark svg")).not.toBeNull();
    expect(sidebar?.querySelector(".brand-tagline")).toBeNull();
  });

  it("keeps the full tagline in the public header", () => {
    renderAt("/");

    const tagline = document.querySelector(".public-header .brand-tagline");
    expect(tagline).not.toBeNull();
    expect(tagline?.textContent).toContain("для кухни");
    expect(document.querySelector(".public-header .brand-mark svg")).not.toBeNull();
  });
});
