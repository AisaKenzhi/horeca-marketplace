// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProvider, useApp } from "@/app/store";
import { buildInitialState, Repository } from "@/data/repository";
import type {
  Basket,
  BasketLine,
  Membership,
  SupplierOffer,
  SupplierProfile,
} from "@/domain/entities";
import { asBasketLineId, asMembershipId, asUserId } from "@/domain/ids";
import {
  buyerOwner,
  demoLocation,
  demoOrg,
  makeBasket,
  makeBasketLine,
  offerAlphaFlour,
  offerBetaOil,
  supplierAlpha,
  supplierBeta,
} from "../../../tests/fixtures";
import { BasketReview } from "./BasketReview";

const NOW_ISO = "2026-12-01T09:00:00.000Z";

const buyerPurchaser: Membership = {
  ...buyerOwner,
  id: asMembershipId("mem-buyer-purchaser"),
  userId: asUserId("user-buyer-purchaser"),
  role: "buyer",
  displayName: "Закупщик",
};

/** Six sell units meet Alpha's demo minimum (6 x 3 200 >= 15 000). */
const line = makeBasketLine("line-review-1", offerAlphaFlour, 6);

function makeRepo(
  lines: readonly BasketLine[],
  options: {
    memberships?: readonly Membership[];
    suppliers?: readonly SupplierProfile[];
    offers?: readonly SupplierOffer[];
  } = {},
): Repository {
  const basket: Basket = {
    ...makeBasket(lines),
    locationId: demoLocation.id,
  };
  return new Repository(
    buildInitialState({
      organizations: [demoOrg],
      buyerLocations: [demoLocation],
      memberships: [...(options.memberships ?? [buyerOwner])],
      suppliers: [...(options.suppliers ?? [supplierAlpha])],
      products: [],
      offers: [...(options.offers ?? [offerAlphaFlour])],
      buyerLists: [],
      baskets: [basket],
      notifications: [],
    }),
  );
}

function renderReview(
  repo: Repository,
  extra?: React.ReactNode,
): ReturnType<typeof render> {
  return render(
    <MemoryRouter>
      <Routes>
        <Route
          path="/"
          element={
            <AppProvider repository={repo}>
              {extra}
              <BasketReview />
            </AppProvider>
          }
        />
        <Route path="/procurement/:id" element={<p>procurement page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function MembershipSwitch(): React.ReactNode {
  const { setMembership } = useApp();
  return (
    <button type="button" onClick={() => setMembership(buyerPurchaser.id)}>
      Сменить покупателя
    </button>
  );
}

function consentCheckbox(): HTMLElement {
  return screen.getByRole("checkbox", {
    name: "Я проверил товары, количество и условия по группам",
  });
}

afterEach(() => cleanup());

describe("BasketReview — BUY-SCREENS-01 exact-version consent", () => {
  it("keeps submit disabled until the buyer consents to the reviewed version", async () => {
    const user = userEvent.setup();
    const repo = makeRepo([line]);
    renderReview(repo);

    const submit = screen.getByRole("button", { name: "Отправить" });
    expect(submit).toBeDisabled();

    await user.click(consentCheckbox());
    expect(submit).toBeEnabled();
  });

  it("creates the procurement only after consent and navigates to its page", async () => {
    const user = userEvent.setup();
    const repo = makeRepo([line]);
    renderReview(repo);

    await user.click(consentCheckbox());
    // Honest copy stays visible before the submit fires.
    expect(
      screen.getByText(/Никаких списаний, резервов и реальных заявок/),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Отправить" }));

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

    await user.click(consentCheckbox());

    // The basket changes after consent: the reviewed version changed, so the
    // consent no longer matches and must be repeated before submit.
    act(() => {
      repo.setBasketLineQuantity(
        { membership: buyerOwner, nowIso: NOW_ISO },
        asBasketLineId("line-review-1"),
        8,
      );
    });

    expect(screen.getByText(/Условия изменились после вашей проверки/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Отправить" })).toBeDisabled();
  });

  it("requires new consent when a different buyer of the same org takes over", async () => {
    const user = userEvent.setup();
    const repo = makeRepo([line], { memberships: [buyerOwner, buyerPurchaser] });
    renderReview(repo, <MembershipSwitch />);

    await user.click(consentCheckbox());
    expect(screen.getByRole("button", { name: "Отправить" })).toBeEnabled();

    // Same org, same basket, different person: their confirmation is not the
    // one that was reviewed.
    await user.click(screen.getByRole("button", { name: "Сменить покупателя" }));

    expect(screen.getByText(/Условия изменились после вашей проверки/)).toBeVisible();
    expect(consentCheckbox()).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Отправить" })).toBeDisabled();
  });

  it("summarises only the ready groups and keeps held ones with reasons", async () => {
    const user = userEvent.setup();
    const alphaLine = makeBasketLine("line-review-alpha", offerAlphaFlour, 6);
    // 12 x 900 = 10 800 >= Delta minimum, but low_stock keeps the group held.
    const deltaLine = makeBasketLine("line-review-beta", offerBetaOil, 12);
    const repo = makeRepo([alphaLine, deltaLine], {
      suppliers: [supplierAlpha, supplierBeta],
      offers: [offerAlphaFlour, offerBetaOil],
    });
    renderReview(repo);

    const summary = within(
      screen.getByRole("heading", { name: "Состав закупки" }).closest("aside")!,
    );
    // Only the outgoing Alpha group: one position, 19 200 in goods (shown as
    // goods and as the total without delivery), 2 500 fee.
    expect(
      within(summary.getByText("Позиций").closest("div")!).getByText("1"),
    ).toBeVisible();
    expect(summary.getAllByText(/19\s?200/)).toHaveLength(2);
    expect(summary.getByText(/2\s?500/)).toBeVisible();
    expect(summary.queryByText(/30\s?000/)).not.toBeInTheDocument();
    // The held group is named with its exact reason, not silently counted.
    expect(summary.getByText(/Поставщик «Дельта»/)).toBeVisible();
    expect(summary.getByText(/не подтверждает достаточное количество/)).toBeVisible();

    await user.click(consentCheckbox());
    expect(screen.getByRole("button", { name: "Отправить" })).toBeEnabled();
  });

  it("does not block a ready group whose delivery fee is unknown", async () => {
    const user = userEvent.setup();
    const inStockOil: SupplierOffer = {
      ...offerBetaOil,
      availability: { value: "in_stock", observedAt: "2026-11-19T11:00:00.000Z" },
    };
    const oilLine = makeBasketLine("line-review-oil", inStockOil, 12);
    const repo = makeRepo([oilLine], {
      suppliers: [supplierBeta],
      offers: [inStockOil],
    });
    renderReview(repo);

    // The notice must distinguish zone coverage (blocking) from an unknown
    // delivery fee (disclosed, not blocking).
    expect(screen.getByText(/Пока поставщик не подтвердил зону доставки/)).toBeVisible();
    expect(
      screen.getByText(/Неизвестная стоимость доставки отправку не блокирует/),
    ).toBeVisible();
    expect(screen.getByText("Уточняется у поставщика")).toBeVisible();
    expect(screen.getByText(/не считается нулевой/)).toBeVisible();

    await user.click(consentCheckbox());
    expect(screen.getByRole("button", { name: "Отправить" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Отправить" }));
    expect(repo.getState().parents).toHaveLength(1);
  });

  it("uses a fresh idempotency key for each attempt at the fixed demo clock", async () => {
    const user = userEvent.setup();
    const repo = makeRepo([line]);

    const first = renderReview(repo);
    await user.click(consentCheckbox());
    await user.click(screen.getByRole("button", { name: "Отправить" }));
    expect(repo.getState().parents).toHaveLength(1);
    first.unmount();

    // A second purchase at the very same clock must not replay the first one.
    act(() => {
      repo.addToBasket(
        { membership: buyerOwner, nowIso: NOW_ISO },
        offerAlphaFlour.id,
        6,
      );
    });
    renderReview(repo);
    await user.click(consentCheckbox());
    await user.click(screen.getByRole("button", { name: "Отправить" }));

    expect(repo.getState().parents).toHaveLength(2);
    expect(repo.getState().baskets[0]?.lines).toHaveLength(0);
  });

  it("shows an honest empty state when there is nothing to review", () => {
    renderReview(makeRepo([]));
    expect(screen.getByRole("link", { name: "Открыть каталог" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Отправить" })).not.toBeInTheDocument();
  });

  it("renders held-group reasons from the active English catalogue", () => {
    // LOC-02 regression: the seeded low-stock oil used to surface Russian prose
    // inside the English review. The reason now comes from the message catalogue.
    window.localStorage.setItem("horeca.locale", "en");
    try {
      const deltaLine = makeBasketLine("line-review-en-beta", offerBetaOil, 12);
      const repo = makeRepo([deltaLine], {
        suppliers: [supplierBeta],
        offers: [offerBetaOil],
      });
      renderReview(repo);

      const summary = within(
        screen.getByRole("heading", { name: "Procurement contents" }).closest("aside")!,
      );
      expect(summary.getByText(/does not confirm a sufficient quantity/)).toBeVisible();
      expect(summary.queryByText(/достаточное количество/)).not.toBeInTheDocument();
      expect(summary.queryByText(/Поставщик «Дельта» —/)).toBeInTheDocument();
    } finally {
      window.localStorage.clear();
    }
  });
});
