// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { AppProvider } from "@/app/store";
import { buildInitialState, Repository } from "@/data/repository";
import {
  buyerOwner,
  demoLocation,
  demoOrg,
  supplierAlpha,
} from "../../../tests/fixtures";
import { DocumentsPage } from "./DocumentsPage";
import { BuyerMobileNav } from "./BuyerMobileNav";

function makeTestRepo(): Repository {
  return new Repository(
    buildInitialState({
      organizations: [demoOrg],
      buyerLocations: [demoLocation],
      memberships: [buyerOwner],
      suppliers: [supplierAlpha],
      products: [],
      offers: [],
      buyerLists: [],
      baskets: [],
      notifications: [],
    }),
  );
}

afterEach(() => cleanup());

describe("DocumentsPage — BUY-SCREENS-01 honest empty surface", () => {
  it("states that no documents or real files exist in the local prototype", () => {
    const repo = makeTestRepo();
    render(
      <MemoryRouter>
        <AppProvider repository={repo}>
          <DocumentsPage />
        </AppProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Документы", level: 1 })).toBeVisible();
    expect(
      screen.getByText(/счета, накладные и реальные файлы не создаются/),
    ).toBeVisible();
    expect(screen.getByText(/не показывать «Скачать»/)).toBeVisible();
    expect(screen.getByRole("link", { name: "К закупкам" })).toHaveAttribute(
      "href",
      "/procurement",
    );
    // Buyers arrive from the organization tabs; keep the way back visible.
    expect(screen.getByRole("link", { name: "Организация и точки" })).toHaveAttribute(
      "href",
      "/settings",
    );
    expect(screen.getByRole("link", { name: "Команда и доступ" })).toHaveAttribute(
      "href",
      "/team",
    );
  });
});

describe("BuyerMobileNav — BUY-SCREENS-01 mobile bar + more sheet", () => {
  it("keeps list, documents and notifications in the 'more' sheet", async () => {
    const user = userEvent.setup();
    const repo = makeTestRepo();
    render(
      <MemoryRouter>
        <AppProvider repository={repo}>
          <BuyerMobileNav />
        </AppProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Ещё" }));
    const sheet = screen.getByRole("dialog", { name: "Остальные разделы" });
    expect(sheet).toBeVisible();
    expect(within(sheet).getByRole("link", { name: "Документы" })).toHaveAttribute(
      "href",
      "/documents",
    );
    expect(
      within(sheet).getByRole("link", { name: "Списки закупок" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Закрыть" }));
    expect(
      screen.queryByRole("dialog", { name: "Остальные разделы" }),
    ).not.toBeInTheDocument();
  });
});
