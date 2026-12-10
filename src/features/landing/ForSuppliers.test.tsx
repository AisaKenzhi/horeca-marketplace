// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { defaultLocale, getMessages } from "@/app/i18n";
import { AppProvider } from "@/app/store";
import { ForSuppliers } from "./ForSuppliers";

afterEach(() => cleanup());

describe("public supplier page (Product Ready layout)", () => {
  it("shows the supplier hero with a role-intent registration CTA", () => {
    const m = getMessages(defaultLocale()).forSuppliers;
    render(
      <AppProvider>
        <MemoryRouter>
          <ForSuppliers />
        </MemoryRouter>
      </AppProvider>,
    );

    // The hero states the supplier value; the primary CTA is registration
    // with the UI-only supplier intent.
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: new RegExp(`${escapeRe(m.heroTitle)}${escapeRe(m.heroTitleAccent)}`),
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: new RegExp(m.ctaRegister) })).toHaveAttribute(
      "href",
      "/account?intent=supplier&mode=sign_up",
    );
    // The secondary CTA opens the supplier workspace, honest for guests.
    expect(screen.getByRole("link", { name: new RegExp(m.ctaCabinet) })).toHaveAttribute(
      "href",
      "/supplier",
    );
  });

  it("keeps the honest steps and limits: registration is not moderation", () => {
    const m = getMessages(defaultLocale()).forSuppliers;
    render(
      <AppProvider>
        <MemoryRouter>
          <ForSuppliers />
        </MemoryRouter>
      </AppProvider>,
    );

    const steps = screen.getByRole("region", { name: m.stepsTitle });
    const stepItems = steps.querySelectorAll("ol.steps > li");
    expect(stepItems).toHaveLength(m.steps.length);
    for (const step of m.steps) {
      expect(within(steps).getByText(step)).toBeInTheDocument();
    }
    expect(screen.getByText(/Регистрация не означает одобрения/)).toBeInTheDocument();
  });
});

function escapeRe(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
