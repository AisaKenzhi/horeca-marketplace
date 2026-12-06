// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { defaultLocale, getMessages } from "@/app/i18n";
import { AppProvider } from "@/app/store";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { Landing } from "./Landing";

const m = getMessages(defaultLocale()).landing;

function renderLanding(): void {
  render(
    <AppProvider>
      <MemoryRouter>
        <Landing />
      </MemoryRouter>
    </AppProvider>,
  );
}

afterEach(() => {
  cleanup();
});

describe("public buyer landing", () => {
  it("introduces the prototype and links into the demo catalog and how it works", () => {
    renderLanding();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: `${m.heroTitle}${m.heroTitleAccent}`,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: m.ctaCatalog })).toHaveAttribute(
      "href",
      "/catalog",
    );
    expect(screen.getByRole("link", { name: m.ctaHowItWorks })).toHaveAttribute(
      "href",
      "/about",
    );
  });

  it("explains the value points and its three demo steps", () => {
    renderLanding();

    for (const item of m.highlights) {
      expect(screen.getByText(item.title)).toBeInTheDocument();
      expect(screen.getByText(item.body)).toBeInTheDocument();
    }

    const steps = screen.getByRole("region", { name: m.stepsTitle });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(m.steps.length);
    expect(m.steps).toHaveLength(3);
  });

  it("shows only synthetic demo categories", () => {
    renderLanding();

    const categories = screen.getByRole("region", { name: m.categoriesTitle });
    for (const name of m.categoryNames) {
      expect(within(categories).getByText(name)).toBeInTheDocument();
    }
    expect(m.categoryNames).toEqual([
      "Бакалея",
      "Кофе и напитки",
      "Масла и соусы",
      "Для зала",
    ]);
  });

  it("keeps the working screen clean and links the full disclosure from /about", () => {
    renderLanding();

    expect(screen.queryByText(/Данные вымышленные/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: m.ctaHowItWorks })).toHaveAttribute(
      "href",
      "/about",
    );
  });

  it("offers a corner login for clients and suppliers without granting rights", async () => {
    const { default: userEvent } = await import("@testing-library/user-event");
    const user = userEvent.setup();
    renderLanding();

    const login = screen.getByRole("button", { name: m.authLabel });
    expect(login).toHaveAttribute("aria-expanded", "false");
    await user.click(login);
    expect(login).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: m.loginClient })).toHaveAttribute(
      "href",
      "/account?intent=buyer",
    );
    expect(screen.getByRole("link", { name: m.loginSupplier })).toHaveAttribute(
      "href",
      "/account?intent=supplier",
    );
  });

  it("re-renders in English when the language changes without a reload", async () => {
    const user = userEvent.setup();
    const en = getMessages("en").landing;
    render(
      <AppProvider>
        <MemoryRouter>
          <LocaleSwitcher />
          <Landing />
        </MemoryRouter>
      </AppProvider>,
    );

    await user.click(screen.getByRole("button", { name: /Язык интерфейса/ }));
    await user.click(screen.getByRole("option", { name: "English" }));

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: `${en.heroTitle}${en.heroTitleAccent}`,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(en.heroNote)).toBeInTheDocument();
    expect(screen.getByText(en.categoriesEyebrow)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: en.ctaCatalog })).toBeInTheDocument();
  });
});
