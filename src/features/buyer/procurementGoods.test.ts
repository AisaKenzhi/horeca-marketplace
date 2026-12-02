import { describe, expect, it } from "vitest";
import type { SuborderRevision } from "@/domain/entities";
import { asRevisionId, asSuborderLineId, asUserId } from "@/domain/ids";
import { money } from "@/domain/money";
import { makeSuborder, NOW, offerAlphaFlour } from "../../../tests/fixtures";
import { suborderGoods, suborderProposedGoods } from "./procurementGoods";

const revisionId = asRevisionId("revision-sub-demo-1-1");

function revision(overrides: Partial<SuborderRevision> = {}): SuborderRevision {
  return {
    id: revisionId,
    suborderId: makeSuborder().id,
    revisionNumber: 1,
    author: { kind: "buyer", userId: asUserId("user-demo") },
    createdAt: NOW,
    deliveryWindowDemo: null,
    lines: [
      {
        id: "revline-demo" as SuborderRevision["lines"][number]["id"],
        offerId: offerAlphaFlour.id,
        changeKind: "price_changed",
        quantityBefore: 2,
        quantityAfter: 2,
        priceBefore: money(3_200),
        priceAfter: money(3_500),
        sellUnitLabelBefore: "мешок 5 кг",
        sellUnitLabelAfter: "мешок 5 кг",
        substitutedFromOfferId: null,
        substitutedToOfferId: null,
        reasonDemo: "Изменение цены поставщиком (демо)",
      },
    ],
    ...overrides,
  };
}

describe("suborderGoods — only effective terms count", () => {
  it("uses the confirmed snapshot after the buyer accepts a revision", () => {
    const suborder = makeSuborder({
      status: "confirmed",
      confirmedLines: [
        {
          id: asSuborderLineId("snapshot-demo"),
          offerId: offerAlphaFlour.id,
          title: offerAlphaFlour.title,
          quantity: 2,
          pricePerSellUnit: money(3_500),
          sellUnitLabel: "мешок 5 кг",
        },
      ],
    });

    expect(suborderGoods(suborder, [revision()])?.amount).toBe(7_000);
  });

  it("keeps the original request when a proposed increase is rejected", () => {
    const suborder = makeSuborder({
      status: "rejected",
      confirmedLines: null,
    });

    // Before 3 200 × 2; the rejected proposal was 3 500 × 2.
    expect(suborderGoods(suborder, [revision()])?.amount).toBe(6_400);
  });

  it("does not count a pending proposal as an effective goods amount", () => {
    const suborder = makeSuborder({
      status: "awaiting_buyer_decision",
      confirmedLines: null,
    });

    expect(suborderGoods(suborder, [revision()])?.amount).toBe(6_400);
    // The proposal is still shown, but separately from effective terms.
    expect(suborderProposedGoods(suborder, [revision()])?.amount).toBe(7_000);
  });

  it("returns null instead of zero when the original price is unknown", () => {
    const suborder = makeSuborder({ status: "rejected", confirmedLines: null });
    const unrevision = revision({
      lines: [
        {
          ...revision().lines[0]!,
          priceBefore: null,
        },
      ],
    });

    expect(suborderGoods(suborder, [unrevision])).toBeNull();
  });
});
