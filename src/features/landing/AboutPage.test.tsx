// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { defaultLocale, getMessages } from "@/app/i18n";
import { AppProvider } from "@/app/store";
import { AboutPage } from "./AboutPage";

afterEach(() => cleanup());

describe("about disclosure page (Product Ready layout)", () => {
  it("holds the full honest statement away from the working screens", () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <AboutPage />
        </MemoryRouter>
      </AppProvider>,
    );
    const m = getMessages(defaultLocale()).about;

    // The hero states the product purpose without claiming a live marketplace.
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: new RegExp(`${escapeRe(m.title)}\\s*${escapeRe(m.titleAccent)}`),
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(m.lead)).toBeInTheDocument();

    // Every honest answer is present in the FAQ, disclosed on demand.
    for (const item of m.faq) {
      const faq = screen.getByText(item.q).closest("details");
      expect(faq).not.toBeNull();
      expect(within(faq!).getByText(item.a)).toBeInTheDocument();
    }
    // The legal-agreement stub blocks a real signup rather than faking it.
    expect(
      screen.getByText(/их отсутствие блокирует реальную регистрацию/),
    ).toBeInTheDocument();
  });
});

function escapeRe(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
