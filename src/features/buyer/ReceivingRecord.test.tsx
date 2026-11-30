// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProvider } from "@/app/store";
import { buildInitialState, Repository } from "@/data/repository";
import type {
  Membership,
  ReceiptRecord,
  SuborderLineSnapshot,
  SupplierSuborder,
} from "@/domain/entities";
import { asIso, asReceiptId, asSuborderLineId } from "@/domain/ids";
import { money } from "@/domain/money";
import {
  buyerOwner,
  buyerViewer,
  demoLocation,
  demoOrg,
  makeBasket,
  makeSuborder,
  offerAlphaFlour,
  supplierAlpha,
  supplierAlphaOperator,
} from "../../../tests/fixtures";
import { BuyerProcurementDetail } from "./BuyerProcurementDetail";
import { ReceivingRecord } from "./ReceivingRecord";
import { observedLineState } from "./receivingObserved";

const confirmedLines: readonly SuborderLineSnapshot[] = [
  {
    id: asSuborderLineId("line-recv-1"),
    offerId: offerAlphaFlour.id,
    title: "Мука пшеничная, мешок 5 кг (демо)",
    quantity: 4,
    pricePerSellUnit: money(3_200),
    sellUnitLabel: "мешок 5 кг",
  },
];

const receivingSuborder: SupplierSuborder = makeSuborder({
  fulfillmentStatus: "receiving",
  confirmedLines,
});

interface RenderOptions {
  readonly membership?: Membership;
  readonly suborder?: SupplierSuborder;
  readonly receipts?: readonly ReceiptRecord[];
}

function makeRepo({
  membership = buyerOwner,
  suborder = receivingSuborder,
  receipts = [],
}: RenderOptions = {}): Repository {
  const state = buildInitialState({
    organizations: [demoOrg],
    buyerLocations: [demoLocation],
    // AppProvider starts on the seed's first membership id, so the persona
    // under test must carry that id here.
    memberships: [{ ...membership, id: buyerOwner.id }],
    suppliers: [supplierAlpha],
    products: [],
    offers: [offerAlphaFlour],
    buyerLists: [],
    baskets: [makeBasket([])],
    notifications: [],
  });
  state.suborders = [suborder];
  state.receipts = [...receipts];
  return new Repository(state);
}

function renderRecord(options: RenderOptions = {}): void {
  const repo = makeRepo(options);
  render(
    <AppProvider repository={repo}>
      <ReceivingRecord suborder={options.suborder ?? receivingSuborder} />
    </AppProvider>,
  );
}

function renderDetail(suborder: SupplierSuborder): void {
  const repo = makeRepo({ suborder });
  render(
    <MemoryRouter initialEntries={[`/procurement/${suborder.procurementId}`]}>
      <AppProvider repository={repo}>
        <Routes>
          <Route path="/procurement/:id" element={<BuyerProcurementDetail />} />
        </Routes>
      </AppProvider>
    </MemoryRouter>,
  );
}

afterEach(() => cleanup());

describe("ReceivingRecord — RECEIVE-01 local slice", () => {
  it("records a passive local observation with no refund or legal-act promise", async () => {
    const user = userEvent.setup();
    renderRecord();

    expect(screen.getByText(/Локальная фиксация наблюдения/)).toBeInTheDocument();
    expect(screen.getByText(/не создаёт возврат/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Записать приёмку (демо)" })).toBeEnabled();

    const received = screen.getByLabelText(/Получено: Мука/);
    await user.clear(received);
    await user.type(received, "2");
    await user.click(screen.getByRole("checkbox", { name: "Повреждение" }));
    await user.click(screen.getByRole("button", { name: "Записать приёмку (демо)" }));

    expect(await screen.findByText(/Приёмка записана локально/)).toBeInTheDocument();
    expect(screen.getAllByText(/недостача/).length).toBeGreaterThan(0);
    expect(screen.getByText("Повреждение")).toBeInTheDocument();
    // Append-only: the form is replaced by the history, not edited in place.
    expect(
      screen.queryByRole("button", { name: "Записать приёмку (демо)" }),
    ).not.toBeInTheDocument();
  });

  it("is read-only for a viewer, with no recording controls", () => {
    renderRecord({ membership: buyerViewer });

    expect(
      screen.getByText(/Ваша демо-роль не может фиксировать приёмку/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Записать приёмку (демо)" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("is read-only for a supplier membership from another org", () => {
    renderRecord({ membership: supplierAlphaOperator });

    expect(
      screen.getByText(/Ваша демо-роль не может фиксировать приёмку/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("blocks recording outside the receiving stage", () => {
    renderRecord({
      suborder: { ...receivingSuborder, fulfillmentStatus: "packing" },
    });

    expect(screen.getByText(/только на этапе «Приёмка»/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Записать приёмку (демо)" }),
    ).not.toBeInTheDocument();
  });

  it("shows an explicit empty state when no lines are confirmed", () => {
    renderRecord({ suborder: { ...receivingSuborder, confirmedLines: null } });

    expect(screen.getByText(/Нет подтверждённых позиций/)).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("shows recorded facts as append-only history with compensating-correction copy", () => {
    const receipt: ReceiptRecord = {
      id: asReceiptId("receipt-demo-1"),
      suborderId: receivingSuborder.id,
      recordedBy: buyerOwner.userId,
      recordedAt: asIso("2026-11-19T12:00:00.000Z"),
      lines: [
        {
          offerId: offerAlphaFlour.id,
          expectedQuantity: 4,
          receivedQuantity: 2,
        },
      ],
      notedDiscrepancies: ["shortage", "damaged"],
    };

    renderRecord({ receipts: [receipt] });

    expect(screen.getByText(/Записи приёмки \(только добавление\)/)).toBeInTheDocument();
    expect(screen.getByText(/Записи не переписываются/)).toBeInTheDocument();
    expect(screen.getByText(/Повреждение/)).toBeInTheDocument();
    expect(screen.getAllByText(/недостача/).length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: "Записать приёмку (демо)" }),
    ).not.toBeInTheDocument();
  });

  it("classifies observed counts only as a display label", () => {
    expect(observedLineState(4, 4)).toBe("accepted");
    expect(observedLineState(4, 2)).toBe("missing");
    expect(observedLineState(4, 6)).toBe("mismatch");
  });

  it("returns a safe not-found for a foreign suborder in the detail route", () => {
    const foreign = makeSuborder({
      id: "sub-foreign" as SupplierSuborder["id"],
      orgId: "org-foreign" as SupplierSuborder["orgId"],
      fulfillmentStatus: "receiving",
      confirmedLines,
    });

    renderDetail(foreign);

    expect(screen.getByText(/Закупка не найдена или недоступна/)).toBeInTheDocument();
    expect(screen.queryByText(/Локальная фиксация наблюдения/)).not.toBeInTheDocument();
  });
});
