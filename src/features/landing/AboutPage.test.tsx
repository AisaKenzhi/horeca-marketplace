// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { defaultLocale, getMessages } from "@/app/i18n";
import { AboutPage } from "./AboutPage";

afterEach(() => cleanup());

describe("about disclosure page", () => {
  it("holds the full honest statement away from the working screens", () => {
    render(
      <MemoryRouter>
        <AboutPage />
      </MemoryRouter>,
    );
    const m = getMessages(defaultLocale()).about;
    const page = screen.getByRole("region", { name: m.title });
    expect(
      within(page).getByText(
        /реальные заказы, платежи, доставки и уведомления не создаются/,
      ),
    ).toBeInTheDocument();
    expect(
      within(page).getByText(
        /Организации, товары, цены, точки доставки и поставщики вымышлены/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: m.back })).toHaveAttribute("href", "/");
  });
});
