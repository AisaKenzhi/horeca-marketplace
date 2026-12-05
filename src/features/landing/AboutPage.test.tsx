// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { defaultLocale, getMessages } from "@/app/i18n";
import { AboutPage } from "./AboutPage";

afterEach(() => cleanup());

describe("about disclosure page (Product Ready layout)", () => {
  it("holds the full honest statement away from the working screens", () => {
    render(
      <MemoryRouter>
        <AboutPage />
      </MemoryRouter>,
    );
    const m = getMessages(defaultLocale()).about;

    // The hero states that this is an interface example, not a live venue.
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: new RegExp(`${escapeRe(m.title)}\\s*${escapeRe(m.titleAccent)}`),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/пример интерфейса, а не действующая площадка/),
    ).toBeInTheDocument();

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
