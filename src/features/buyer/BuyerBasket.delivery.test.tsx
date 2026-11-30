// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { AppProvider } from "@/app/store";
import { buildInitialState, Repository } from "@/data/repository";
import type { Basket, BasketLine, SupplierProfile } from "@/domain/entities";
import {
  buyerOwner,
  demoLocation,
  demoOrg,
  makeBasket,
  makeBasketLine,
  offerAlphaFlour,
  supplierAlpha,
} from "../../../tests/fixtures";
import { BuyerBasket } from "./BuyerBasket";

/** Six sell units meet Alpha's demo minimum (6 x 3 200 >= 15 000). */
const line = makeBasketLine("line-delivery-1", offerAlphaFlour, 6);

function makeRepo(
  supplier: SupplierProfile,
  lines: readonly BasketLine[],
  locationId: string = demoLocation.id,
): Repository {
  const basket: Basket = {
    ...makeBasket(lines),
    locationId: locationId as Basket["locationId"],
  };
  return new Repository(
    buildInitialState({
      organizations: [demoOrg],
      buyerLocations: [demoLocation],
      memberships: [buyerOwner],
      suppliers: [supplier],
      products: [],
      offers: [offerAlphaFlour],
      buyerLists: [],
      baskets: [basket],
      notifications: [],
    }),
  );
}

function renderBasket(repo: Repository): void {
  render(
    <MemoryRouter>
      <AppProvider repository={repo}>
        <BuyerBasket />
      </AppProvider>
    </MemoryRouter>,
  );
}

afterEach(() => cleanup());

describe("BuyerBasket delivery boundary — FUL-01 local slice", () => {
  it("blocks submit with an explicit reason when the supplier declares no zone", () => {
    const supplier: SupplierProfile = {
      ...supplierAlpha,
      deliveryZones: [],
      deliveryFee: null,
      freeDeliveryThreshold: null,
    };

    renderBasket(makeRepo(supplier, [line]));

    expect(
      screen.getByText(/не указана поставщиком — доставка не обещана/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Зона доставки не подтверждена поставщиком — нужно уточнить/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Зона доставки не подтверждена — такие группы остаются в корзине/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Отправить (демо)" })).toBeDisabled();
    // The old silent "покрытие зоны: подтверждено" promise must not come back.
    expect(screen.queryByText(/покрытие зоны: подтверждено/)).not.toBeInTheDocument();
  });

  it("allows a ready group with a matching declared zone, still as a declaration", () => {
    renderBasket(makeRepo(supplierAlpha, [line]));

    expect(screen.getByText(/совпадает с заявленной зоной/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Отправить (демо)" })).toBeEnabled();
  });

  it("shows an empty basket with no submit action", () => {
    renderBasket(makeRepo(supplierAlpha, []));

    expect(screen.getByText(/Корзина пуста/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Отправить (демо)" }),
    ).not.toBeInTheDocument();
  });

  it("blocks submit and names unknown zone/cost when no delivery location is selected", () => {
    renderBasket(makeRepo(supplierAlpha, [line], ""));

    expect(
      screen.getByText(
        /Точка доставки не выбрана: зона и стоимость доставки неизвестны/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Отправить (демо)" })).toBeDisabled();
  });
});
