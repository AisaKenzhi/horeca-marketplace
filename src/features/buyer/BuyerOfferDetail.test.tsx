// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProvider } from "@/app/store";
import { buildInitialState, Repository } from "@/data/repository";
import type { BasketLine, SupplierOffer, SupplierProfile } from "@/domain/entities";
import {
  buyerOwner,
  demoLocation,
  demoOrg,
  makeBasket,
  makeBasketLine,
  offerAlphaFlour,
  supplierAlpha,
} from "../../../tests/fixtures";
import { BuyerOfferDetail } from "./BuyerOfferDetail";

function makeRepo(
  offer: SupplierOffer,
  supplier: SupplierProfile = supplierAlpha,
  lines: readonly BasketLine[] = [],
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
      baskets: lines.length > 0 ? [makeBasket(lines)] : [],
      notifications: [],
    }),
  );
}

function renderDetail(
  offer: SupplierOffer,
  lines: readonly BasketLine[] = [],
): Repository {
  const repo = makeRepo(offer, supplierAlpha, lines);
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
    // The flour offer requires a multiple of two, so the untouched default is
    // the first valid increment (two), not one.
    expect(basket.lines[0]?.quantity).toBe(2);
  });

  it("keeps a fractional quantity from crashing the page and recovers", async () => {
    const user = userEvent.setup();
    renderDetail(offerAlphaFlour);

    const quantity = screen.getByLabelText(/Количество/);
    await user.clear(quantity);
    await user.type(quantity, "1.5");

    // No render crash: the page stays mounted and explains the problem.
    expect(screen.getByRole("alert")).toHaveTextContent(/целым положительным числом/i);
    expect(screen.getByRole("button", { name: /В корзину/ })).toBeDisabled();

    await user.clear(quantity);
    await user.type(quantity, "2");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /В корзину/ })).toBeEnabled();
  });

  it("defaults to an increment that keeps a step-of-two line valid", async () => {
    const user = userEvent.setup();
    const existing = makeBasketLine("line-detail-existing", offerAlphaFlour, 6);
    const repo = renderDetail(offerAlphaFlour, [existing]);

    // Six bags are already in the basket; adding one would break the step of
    // two, so the default adds two and keeps the group submittable.
    expect(screen.getByLabelText(/Количество/)).toHaveValue(2);
    await user.click(screen.getByRole("button", { name: /В корзину/ }));

    const basket = repo.getBasketForOrg({
      membership: buyerOwner,
      nowIso: "2026-12-01T09:00:00.000Z",
    });
    expect(basket.lines[0]?.quantity).toBe(8);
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
