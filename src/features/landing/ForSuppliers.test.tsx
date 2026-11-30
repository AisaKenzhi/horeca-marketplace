// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { defaultLocale, getMessages } from "@/app/i18n";
import { ForSuppliers } from "./ForSuppliers";

afterEach(() => cleanup());

describe("public supplier page", () => {
  it("shows honest value, steps and limits with a role-intent CTA", () => {
    const m = getMessages(defaultLocale()).forSuppliers;
    render(
      <MemoryRouter>
        <ForSuppliers />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { level: 1, name: m.title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: m.cta })).toHaveAttribute(
      "href",
      "/account?intent=supplier",
    );
    const steps = screen.getByRole("region", { name: m.stepsTitle });
    const items = within(steps).getAllByRole("listitem");
    expect(items).toHaveLength(m.steps.length);
    for (const step of m.steps) {
      expect(within(steps).getByText(step)).toBeInTheDocument();
    }
    const limits = screen.getByRole("region", { name: m.limitsTitle });
    expect(
      within(limits).getByText(/Регистрация не означает одобрения/),
    ).toBeInTheDocument();
  });
});
