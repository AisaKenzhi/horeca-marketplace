// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { defaultLocale, getMessages } from "@/app/i18n";
import { Landing } from "./Landing";

const m = getMessages(defaultLocale()).landing;

function renderLanding(): void {
  render(
    <MemoryRouter>
      <Landing />
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
});

describe("public buyer landing", () => {
  it("introduces the prototype and links into the demo catalog and account", () => {
    renderLanding();

    expect(
      screen.getByRole("heading", { level: 1, name: m.heroTitle }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: m.ctaCatalog })).toHaveAttribute(
      "href",
      "/catalog",
    );
    expect(screen.getByRole("link", { name: m.ctaAccount })).toHaveAttribute(
      "href",
      "/account",
    );
  });

  it("explains what the prototype solves and its four demo steps", () => {
    renderLanding();

    const solves = screen.getByRole("region", { name: m.solvesTitle });
    for (const item of m.solves) {
      expect(
        within(solves).getByRole("heading", { name: item.title }),
      ).toBeInTheDocument();
    }

    const steps = screen.getByRole("region", { name: m.stepsTitle });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(m.steps.length);
  });

  it("shows only synthetic demo categories", () => {
    renderLanding();

    const categories = screen.getByRole("region", { name: m.categoriesTitle });
    for (const name of m.categoryNames) {
      expect(within(categories).getByText(name)).toBeInTheDocument();
    }
    expect(m.categoryNames).toEqual(["Бакалея", "Масла", "Консервация", "Мясо"]);
  });

  it("states the honest boundaries: local testing, synthetic data, no real orders", () => {
    renderLanding();

    const limits = screen.getByRole("region", { name: m.limitsTitle });
    for (const limit of m.limits) {
      expect(within(limits).getByText(limit)).toBeInTheDocument();
    }
    expect(
      within(limits).getByText(
        /реальные заказы, платежи, доставки и уведомления не создаются/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/Данные вымышленные/)).toBeInTheDocument();
  });
});
