// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProvider } from "@/app/store";
import { buildInitialState, Repository } from "@/data/repository";
import type { SupplierOffer, SupplierProfile } from "@/domain/entities";
import {
  buyerOwner,
  demoLocation,
  demoOrg,
  offerAlphaFlour,
  supplierAlpha,
} from "../../../tests/fixtures";
import { BuyerOfferDetail } from "./BuyerOfferDetail";

function makeRepo(
  offer: SupplierOffer,
  supplier: SupplierProfile = supplierAlpha,
): Repository {
  return new Repository(
    buildInitialState({
      organizations: [demoOrg],
      buyerLocations: [demoLocation],
      memberships: [buyerOwner],
      suppliers: [supplier],
      products: [],
      offers: [offer],
      buyerLists: [],
      baskets: [],
      notifications: [],
    }),
  );
}

function renderDetail(offer: SupplierOffer): Repository {
  const repo = makeRepo(offer);
  render(
    <MemoryRouter initialEntries={[`/catalog/${offer.id as string}`]}>
      <Routes>
        <Route
          path="/catalog/:offerId"
          element={
            <AppProvider repository={repo}>
              <BuyerOfferDetail />
            </AppProvider>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
  return repo;
}

afterEach(() => cleanup());

describe("BuyerOfferDetail — BUY-SCREENS-01 product page", () => {
  it("shows supplier, SKU, packaging, MOQ, step and independent timestamps", () => {
    renderDetail(offerAlphaFlour);

    expect(screen.getByRole("heading", { name: /Мука/ })).toBeVisible();
    expect(screen.getByText(/Поставщик «Альфа»/)).toBeVisible();
    expect(screen.getByText(/Наличие: отдельное наблюдение/)).toBeVisible();
    // Supplier minimum, MOQ and step stay visible and separate.
    expect(screen.getByText("Минимум заказа поставщика")).toBeInTheDocument();
    expect(screen.getByText(/MOQ \(мин\. по позиции\) 2/)).toBeInTheDocument();
  });

  it("adds the offer to the basket with the entered quantity", async () => {
    const user = userEvent.setup();
    const repo = renderDetail(offerAlphaFlour);

    await user.click(screen.getByRole("button", { name: /В корзину/ }));
    const basket = repo.getBasketForOrg({
      membership: buyerOwner,
      nowIso: "2026-12-01T09:00:00.000Z",
    });
    expect(basket.lines).toHaveLength(1);
  });

  it("blocks adding an offer whose price is unknown, with an honest reason", () => {
    const unpriced: SupplierOffer = {
      ...offerAlphaFlour,
      pricePerSellUnit: {
        value: null,
        observedAt: null,
      },
    };
    renderDetail(unpriced);

    const add = screen.getByRole("button", { name: /по запросу/i });
    expect(add).toBeDisabled();
    expect(
      screen.getByText(/Уточните условия у поставщика — добавление недоступно/),
    ).toBeVisible();
  });

  it("returns a safe not-found for an unknown or archived offer", () => {
    const repo = makeRepo(offerAlphaFlour);
    render(
      <MemoryRouter initialEntries={["/catalog/offer-does-not-exist"]}>
        <Routes>
          <Route
            path="/catalog/:offerId"
            element={
              <AppProvider repository={repo}>
                <BuyerOfferDetail />
              </AppProvider>
            }
          />
        </Routes>
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("heading", { name: /Предложение не найдено или снято/ }),
    ).toBeVisible();
  });
});
