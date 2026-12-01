// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProvider } from "@/app/store";
import { buildInitialState, Repository } from "@/data/repository";
import type { Basket, BasketLine } from "@/domain/entities";
import { asBasketLineId } from "@/domain/ids";
import {
  buyerOwner,
  demoLocation,
  demoOrg,
  makeBasket,
  makeBasketLine,
  offerAlphaFlour,
  supplierAlpha,
} from "../../../tests/fixtures";
import { BasketReview } from "./BasketReview";

/** Six sell units meet Alpha's demo minimum (6 x 3 200 >= 15 000). */
const line = makeBasketLine("line-review-1", offerAlphaFlour, 6);

function makeRepo(lines: readonly BasketLine[]): Repository {
  const basket: Basket = {
    ...makeBasket(lines),
    locationId: demoLocation.id,
  };
  return new Repository(
    buildInitialState({
      organizations: [demoOrg],
      buyerLocations: [demoLocation],
      memberships: [buyerOwner],
      suppliers: [supplierAlpha],
      products: [],
      offers: [offerAlphaFlour],
      buyerLists: [],
      baskets: [basket],
      notifications: [],
    }),
  );
}

function renderReview(repo: Repository): ReturnType<typeof render> {
  return render(
    <MemoryRouter>
      <Routes>
        <Route
          path="/"
          element={
            <AppProvider repository={repo}>
              <BasketReview />
            </AppProvider>
          }
        />
        <Route path="/procurement/:id" element={<p>procurement page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => cleanup());

describe("BasketReview — BUY-SCREENS-01 exact-version consent", () => {
  it("keeps submit disabled until the buyer consents to the reviewed version", async () => {
    const user = userEvent.setup();
    const repo = makeRepo([line]);
    renderReview(repo);

    const submit = screen.getByRole("button", { name: "Отправить (демо)" });
    expect(submit).toBeDisabled();

    await user.click(
      screen.getByRole("checkbox", {
        name: "Я проверил товары, количество и условия по группам",
      }),
    );
    expect(submit).toBeEnabled();
  });

  it("creates the procurement only after consent and navigates to its page", async () => {
    const user = userEvent.setup();
    const repo = makeRepo([line]);
    renderReview(repo);

    await user.click(
      screen.getByRole("checkbox", {
        name: "Я проверил товары, количество и условия по группам",
      }),
    );
    // Honest copy stays visible before the submit fires.
    expect(
      screen.getByText(/Никаких списаний, резервов и реальных заявок/),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Отправить (демо)" }));

    const parent = repo.getState().parents;
    expect(parent).toHaveLength(1);
    // Ready lines left the basket; the parent is the demo request, not a bill.
    expect(repo.getState().baskets[0]?.lines).toHaveLength(0);
    expect(screen.getByText("procurement page")).toBeVisible();
  });

  it("voids consent when the reviewed conditions change after it was given", async () => {
    const user = userEvent.setup();
    const repo = makeRepo([line]);
    renderReview(repo);

    const consent = screen.getByRole("checkbox", {
      name: "Я проверил товары, количество и условия по группам",
    });
    await user.click(consent);

    // The basket changes after consent: the reviewed version changed, so the
    // consent no longer matches and must be repeated before submit.
    act(() => {
      repo.setBasketLineQuantity(
        { membership: buyerOwner, nowIso: "2026-12-01T09:00:00.000Z" },
        asBasketLineId("line-review-1"),
        8,
      );
    });

    expect(screen.getByText(/Условия изменились после вашей проверки/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Отправить (демо)" })).toBeDisabled();
  });

  it("shows an honest empty state when there is nothing to review", () => {
    renderReview(makeRepo([]));
    expect(screen.getByRole("link", { name: "Открыть каталог" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Отправить (демо)" }),
    ).not.toBeInTheDocument();
  });
});
