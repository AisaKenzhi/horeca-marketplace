// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProvider } from "@/app/store";
import { buildInitialState, Repository } from "@/data/repository";
import type { BasketLine, SupplierOffer, SupplierProfile } from "@/domain/entities";
import { asOfferId } from "@/domain/ids";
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

  it("steps the field by the order step with the arrow keys", async () => {
    const user = userEvent.setup();
    renderDetail(offerAlphaFlour);

    const quantity = screen.getByLabelText(/Количество/);
    expect(quantity).toHaveValue("2");
    // Fresh basket: the next orderable increments are 4 and 6, never 3.
    await user.type(quantity, "{ArrowUp}");
    expect(quantity).toHaveValue("4");
    await user.type(quantity, "{ArrowUp}");
    expect(quantity).toHaveValue("6");
    await user.type(quantity, "{ArrowDown}");
    expect(quantity).toHaveValue("4");
    // The spinner never goes below the smallest valid increment.
    await user.type(quantity, "{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(quantity).toHaveValue("2");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("steps a repair base by the order step too", async () => {
    const user = userEvent.setup();
    const existing = makeBasketLine("line-arrow-repair", offerAlphaFlour, 7);
    renderDetail(offerAlphaFlour, [existing]);

    // Seven is off the step of two; the repair increment is one, and the
    // arrows keep the combined line on the step lattice (7+3=10).
    const quantity = screen.getByLabelText(/Количество/);
    expect(quantity).toHaveValue("1");
    await user.type(quantity, "{ArrowUp}");
    expect(quantity).toHaveValue("3");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.type(quantity, "{ArrowDown}");
    expect(quantity).toHaveValue("1");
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
    expect(screen.getByLabelText(/Количество/)).toHaveValue("2");
    await user.click(screen.getByRole("button", { name: /В корзину/ }));

    const basket = repo.getBasketForOrg({
      membership: buyerOwner,
      nowIso: "2026-12-01T09:00:00.000Z",
    });
    expect(basket.lines[0]?.quantity).toBe(8);
  });

  it("accepts a valid single-unit increment above the MOQ", async () => {
    const user = userEvent.setup();
    // MOQ 5 / step 1: five units are already in the basket, so the smallest
    // valid increment is one — the MOQ must not be re-applied to the increment.
    const beef: SupplierOffer = {
      ...offerAlphaFlour,
      id: asOfferId("offer-beef"),
      packaging: {
        ...offerAlphaFlour.packaging,
        moq: 5,
        orderStep: 1,
      },
    };
    const existing = makeBasketLine("line-detail-beef", beef, 5);
    const repo = renderDetail(beef, [existing]);

    expect(screen.getByLabelText(/Количество/)).toHaveValue("1");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /В корзину/ })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: /В корзину/ }));
    const basket = repo.getBasketForOrg({
      membership: buyerOwner,
      nowIso: "2026-12-01T09:00:00.000Z",
    });
    expect(basket.lines[0]?.quantity).toBe(6);
  });

  it("accepts a repair increment that rounds an off-step line up", async () => {
    const user = userEvent.setup();
    // Seven bags are already off the step-of-two rule (e.g. from an older
    // quantity edit): one unit repairs the line to eight and must not be
    // rejected as "below MOQ" on its own.
    const existing = makeBasketLine("line-detail-offstep", offerAlphaFlour, 7);
    const repo = renderDetail(offerAlphaFlour, [existing]);

    expect(screen.getByLabelText(/Количество/)).toHaveValue("1");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /В корзину/ })).toBeEnabled();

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

  it("explains a below-MOQ quantity in Kazakh when the locale is kk", async () => {
    localStorage.setItem("horeca.locale", "kk");
    try {
      const user = userEvent.setup();
      renderDetail(offerAlphaFlour);

      const quantity = screen.getByLabelText(/Саны/);
      await user.clear(quantity);
      await user.type(quantity, "1");

      // MOQ is 2: the typed line is below it, so the repair text must be Kazakh.
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Позиция бойынша ең аз тапсырыс: 2.",
      );
      expect(screen.getByRole("button", { name: /Себетке/ })).toBeDisabled();
    } finally {
      localStorage.removeItem("horeca.locale");
    }
  });
});
