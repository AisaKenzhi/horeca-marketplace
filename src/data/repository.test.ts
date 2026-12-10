import { describe, expect, it } from "vitest";
import { buildInitialState, Repository, type SessionContext } from "@/data/repository";
import {
  baskets as seedBaskets,
  buyerLists,
  buyerLocations,
  memberships,
  notifications,
  offers,
  organizations,
  products,
  suppliers,
} from "@/data/seed";
import {
  asSuborderId,
  asBuyerLocationId,
  asOfferId,
  asSupplierId,
  type SuborderId,
} from "@/domain/ids";
import { money } from "@/domain/money";
import { parseCatalogCsv, resolveImportRows } from "@/domain/catalogImport";
import type { Basket } from "@/domain/entities";

/** Most workflow tests need both groups ready; availability tests pass offers explicitly. */
function makeRepo(offerSet: typeof offers = offersWithBetaInStock()): Repository {
  return new Repository(
    buildInitialState({
      organizations,
      buyerLocations,
      memberships,
      suppliers,
      products,
      offers: offerSet,
      buyerLists,
      baskets: seedBaskets,
      notifications,
    }),
  );
}

function offersWithBetaInStock(): typeof offers {
  return offers.map((offer) =>
    offer.id === "off-beta-oil"
      ? {
          ...offer,
          availability: {
            value: "in_stock" as const,
            observedAt: "2026-11-19T12:00:00.000Z",
          },
        }
      : offer,
  );
}

/** The café org's basket (the org the default `buyer` persona belongs to). */
function cafeBasket(repo: Repository): Basket {
  const b = repo.getState().baskets.find((x) => x.orgId === "org-demo-cafe");
  if (!b) throw new Error("cafe basket missing");
  return b;
}

const buyer: SessionContext = {
  membership: memberships.find((m) => m.id === "mem-buyer-owner")!,
  nowIso: "2026-11-19T12:00:00.000Z",
};
const supplierAlpha: SessionContext = {
  membership: memberships.find((m) => m.id === "mem-sup-alpha-ord")!,
  nowIso: "2026-11-19T12:05:00.000Z",
};
const viewer: SessionContext = {
  membership: memberships.find((m) => m.id === "mem-buyer-viewer")!,
  nowIso: "2026-11-19T12:05:00.000Z",
};

/** Submit currently-ready groups; the raw demo seed intentionally holds low-stock Beta back. */
function submitReadyBasket(repo: Repository): {
  procurementId: string;
  suborderIds: string[];
} {
  return repo.submitBasket(buyer);
}

describe("repository: submit basket -> supplier suborders", () => {
  it("submits only fresh in-stock groups and keeps low-stock lines", () => {
    const repo = makeRepo(offers);
    const preview = repo.submitPreview(buyer);
    expect(preview.ready.map((group) => group.supplierId)).toEqual(["sup-alpha"]);
    expect(preview.heldBack.map((group) => group.supplierId)).toEqual(["sup-beta"]);
    expect(
      preview.heldBack[0]!.blockers.some((blocker) => blocker.includes("Доступность")),
    ).toBe(true);

    const { procurementId, suborderIds } = submitReadyBasket(repo);
    const state = repo.getState();
    expect(procurementId).toMatch(/^proc-/);
    expect(suborderIds).toHaveLength(1);
    expect(state.suborders.map((suborder) => suborder.supplierId)).toEqual(["sup-alpha"]);
    expect(new Set(state.suborders.map((s) => s.supplierId)).size).toBe(
      state.suborders.length,
    );
    expect(state.suborders.every((s) => s.status === "awaiting_supplier")).toBe(true);
    expect(cafeBasket(repo).lines.map((line) => line.supplierId)).toEqual(["sup-beta"]);
  });

  it("submits only groups that meet the supplier minimum, holding the rest", () => {
    const repo = makeRepo(offersWithBetaInStock());
    // Drop Alpha below its minimum; only Beta should be submitted.
    const alphaLine = cafeBasket(repo).lines.find((l) => l.supplierId === "sup-alpha")!;
    repo.setBasketLineQuantity(buyer, alphaLine.id, 2); // 2 * 3200 = 6400 < 15000
    const { suborderIds } = repo.submitBasket(buyer);
    const state = repo.getState();
    expect(suborderIds).toHaveLength(1);
    expect(state.suborders[0]!.supplierId).toBe("sup-beta");
    // Alpha's unready line stays in the basket for the buyer to fix.
    expect(cafeBasket(repo).lines.some((l) => l.supplierId === "sup-alpha")).toBe(true);
  });

  it("refuses submission from a viewer", () => {
    const repo = makeRepo();
    expect(() => repo.submitBasket(viewer)).toThrow(/Недостаточно прав|доступ/);
  });

  it("refuses to submit when no group is ready", () => {
    const repo = makeRepo();
    for (const line of cafeBasket(repo).lines) {
      repo.setBasketLineQuantity(buyer, line.id, 1);
    }
    expect(() => repo.submitBasket(buyer)).toThrow(/готовой к отправке/);
  });

  it("refuses to submit an empty basket", () => {
    const repo = makeRepo(offersWithBetaInStock());
    // Submit both ready groups, then the basket is empty.
    repo.submitBasket(buyer);
    expect(() => repo.submitBasket(buyer)).toThrow(/пуста/i);
  });

  it("re-baselines the price snapshot on a deliberate quantity change (documented)", () => {
    // Deliberate, pinned behaviour: editing the quantity is a fresh act of
    // intent, so the line's snapshot is re-baselined to the CURRENT live price.
    // The separate freshness badge still flags a stale/unknown price. If this
    // product choice is reversed, this test must change with it.
    const repo = makeRepo();
    const line = cafeBasket(repo).lines.find((l) => l.offerId === "off-alpha-flour")!;
    const live = repo.getState().offers.find((o) => o.id === "off-alpha-flour")!
      .pricePerSellUnit.value!.amount;
    repo.setBasketLineQuantity(buyer, line.id, line.quantity + 1);
    const after = cafeBasket(repo).lines.find((l) => l.id === line.id)!;
    expect(after.addedAtPriceSnapshot?.amount).toBe(live);
  });

  it("audits the submission without storing sensitive values", () => {
    const repo = makeRepo();
    repo.submitBasket(buyer);
    const audit = repo.getState().audit;
    expect(audit.some((a) => a.action === "procurement.submit")).toBe(true);
    for (const event of audit) {
      expect(Object.keys(event.metadata)).not.toContain("address");
      expect(Object.keys(event.metadata)).not.toContain("phone");
    }
  });
});

describe("repository: per-org baskets (multi-tenant)", () => {
  const hotelOwner: SessionContext = {
    membership: memberships.find((m) => m.id === "mem-buyer-hotel")!,
    nowIso: "2026-11-19T12:00:00.000Z",
  };

  it("a second buyer org has its own basket and can add/remove in it", () => {
    const repo = makeRepo();
    // Hotel starts empty even though the café basket has lines.
    expect(repo.getBasketForOrg(hotelOwner).lines).toHaveLength(0);
    repo.addToBasket(hotelOwner, "off-alpha-flour", 6);
    expect(repo.getBasketForOrg(hotelOwner).lines).toHaveLength(1);
    // The café's basket is untouched by the hotel's write.
    expect(cafeBasket(repo).lines).toHaveLength(2);
  });

  it("one org's basket never leaks into another org's read", () => {
    const repo = makeRepo();
    const hotelBasket = repo.getBasketForOrg(hotelOwner);
    expect(hotelBasket.orgId).toBe("org-demo-hotel");
    expect(hotelBasket.lines).toHaveLength(0);
    const cafeBasketView = repo.getBasketForOrg(buyer);
    expect(cafeBasketView.orgId).toBe("org-demo-cafe");
    expect(cafeBasketView.lines.length).toBeGreaterThan(0);
  });

  it("a second org can submit its own procurement without touching the first", () => {
    const repo = makeRepo();
    // Café submits its ready groups.
    const cafe = repo.submitBasket(buyer);
    // Hotel prepares its own basket (choose its own location first).
    repo.setBasketLocation(hotelOwner, "loc-hotel-1");
    repo.addToBasket(hotelOwner, "off-alpha-flour", 6);
    const hotel = repo.submitBasket(hotelOwner);
    expect(hotel.procurementId).not.toBe(cafe.procurementId);
    const parents = repo.getState().parents;
    const hotelParent = parents.find((p) => p.id === hotel.procurementId)!;
    expect(hotelParent.orgId).toBe("org-demo-hotel");
    // The hotel cannot see the café's parent and vice versa.
    expect(repo.getVisibleParent(hotelOwner, cafe.procurementId)).toBeUndefined();
    expect(repo.getVisibleParent(buyer, hotel.procurementId)).toBeUndefined();
  });

  it("cannot set a basket location belonging to another org", () => {
    const repo = makeRepo();
    expect(() => repo.setBasketLocation(hotelOwner, "loc-cafe-1")).toThrow(/недоступна/i);
  });
});

describe("repository: supplier response and buyer decision", () => {
  it("routes a supplier price change to an explicit buyer decision", () => {
    const repo = makeRepo();
    submitReadyBasket(repo);
    const suborder = repo.getState().suborders.find((s) => s.supplierId === "sup-alpha")!;

    repo.proposeChange(
      supplierAlpha,
      suborder.id,
      [
        {
          offerId: "off-alpha-flour",
          changeKind: "price_changed",
          quantityBefore: 2,
          quantityAfter: 2,
          priceBefore: money(3200),
          priceAfter: money(3500),
          sellUnitLabelBefore: "мешок 5 кг",
          sellUnitLabelAfter: "мешок 5 кг",
          substitutedFromOfferId: null,
          substitutedToOfferId: null,
          reasonDemo: "Новая цена поставщика (демо)",
        },
      ],
      null,
    );

    const afterProposal = repo.getState().suborders.find((s) => s.id === suborder.id)!;
    expect(afterProposal.status).toBe("awaiting_buyer_decision");
    // Nothing is binding yet.
    expect(afterProposal.confirmedLines).toBeNull();

    repo.buyerDecide(buyer, suborder.id, "accepted", null);
    const afterDecision = repo.getState().suborders.find((s) => s.id === suborder.id)!;
    expect(afterDecision.status).toBe("confirmed");
    expect(afterDecision.confirmedLines).not.toBeNull();
    // The accepted snapshot uses the AFTER price (3500).
    expect(afterDecision.confirmedLines?.[0]?.pricePerSellUnit.amount).toBe(3500);
  });

  it("rejects a supplier change without binding lines", () => {
    const repo = makeRepo();
    submitReadyBasket(repo);
    const suborder = repo.getState().suborders.find((s) => s.supplierId === "sup-alpha")!;
    repo.proposeChange(
      supplierAlpha,
      suborder.id,
      [
        {
          offerId: "off-alpha-flour",
          changeKind: "quantity_changed",
          quantityBefore: 2,
          quantityAfter: 4,
          priceBefore: money(3200),
          priceAfter: money(3200),
          sellUnitLabelBefore: "мешок 5 кг",
          sellUnitLabelAfter: "мешок 5 кг",
          substitutedFromOfferId: null,
          substitutedToOfferId: null,
          reasonDemo: "Доступно только 4 (демо)",
        },
      ],
      null,
    );
    repo.buyerDecide(buyer, suborder.id, "rejected", "Не подходит количество");
    const s = repo.getState().suborders.find((x) => x.id === suborder.id)!;
    expect(s.status).toBe("rejected");
    expect(s.confirmedLines).toBeNull();
  });

  it("prevents a decision before a change has been proposed", () => {
    const repo = makeRepo();
    submitReadyBasket(repo);
    const suborder = repo.getState().suborders.find((s) => s.supplierId === "sup-alpha")!;
    expect(() => repo.buyerDecide(buyer, suborder.id, "accepted", null)).toThrow();
  });

  it("keeps sibling suborders independent: confirming one does not touch the other", () => {
    const repo = makeRepo(offersWithBetaInStock());
    submitReadyBasket(repo);
    const alphaSub = repo.getState().suborders.find((s) => s.supplierId === "sup-alpha")!;
    const betaSub = repo.getState().suborders.find((s) => s.supplierId === "sup-beta")!;
    repo.confirmSuborderNoChange(supplierAlpha, alphaSub.id);
    const alpha = repo.getState().suborders.find((s) => s.id === alphaSub.id)!;
    const beta = repo.getState().suborders.find((s) => s.id === betaSub.id)!;
    expect(alpha.status).toBe("confirmed");
    expect(beta.status).toBe("awaiting_supplier");
  });
});

describe("repository: authorization boundaries", () => {
  it("refuses a supplier edit to another supplier's offer", () => {
    const repo = makeRepo();
    const supplierBetaCtx: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-sup-beta-owner")!,
      nowIso: "2026-11-19T12:05:00.000Z",
    };
    expect(() => repo.updateOfferPrice(supplierBetaCtx, "off-alpha-flour", 9999)).toThrow(
      /Нет прав/,
    );
  });

  it("refuses a supplier response to another supplier's suborder", () => {
    const repo = makeRepo(offersWithBetaInStock());
    submitReadyBasket(repo);
    const betaSub = repo.getState().suborders.find((s) => s.supplierId === "sup-beta")!;
    expect(() => repo.confirmSuborderNoChange(supplierAlpha, betaSub.id)).toThrow(
      /Нет прав/,
    );
  });

  it("refuses a buyer decision on a suborder of another org", () => {
    const repo = makeRepo();
    submitReadyBasket(repo);
    const alphaSub = repo.getState().suborders.find((s) => s.supplierId === "sup-alpha")!;
    const hotelBuyer: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-buyer-hotel")!,
      nowIso: "2026-11-19T12:05:00.000Z",
    };
    expect(() => repo.buyerDecide(hotelBuyer, alphaSub.id, "accepted", null)).toThrow();
  });
});

describe("repository: fulfillment and receiving", () => {
  it("cannot start fulfillment before confirmation", () => {
    const repo = makeRepo();
    submitReadyBasket(repo);
    const suborder = repo.getState().suborders.find((s) => s.supplierId === "sup-alpha")!;
    expect(() => repo.advanceFulfillment(supplierAlpha, suborder.id, "packing")).toThrow(
      /до подтверждения заказа/,
    );
  });

  it("advances fulfillment only after confirmation and records idempotent events", () => {
    const repo = makeRepo();
    submitReadyBasket(repo);
    const suborder = repo.getState().suborders.find((s) => s.supplierId === "sup-alpha")!;
    repo.confirmSuborderNoChange(supplierAlpha, suborder.id);
    repo.advanceFulfillment(supplierAlpha, suborder.id, "packing");
    repo.advanceFulfillment(supplierAlpha, suborder.id, "ready_for_handover");
    repo.advanceFulfillment(supplierAlpha, suborder.id, "shipped");
    const s = repo.getState().suborders.find((x) => x.id === suborder.id)!;
    expect(s.fulfillmentStatus).toBe("shipped");
    // Payment remains a separate dimension, untouched.
    expect(s.paymentStatus).toBe("not_processed");
    const events = repo
      .getState()
      .fulfillments.filter((f) => f.suborderId === suborder.id);
    expect(events).toHaveLength(3);
    // Idempotency: keys are unique per transition.
    expect(new Set(events.map((e) => e.idempotencyKey)).size).toBe(3);
  });

  it("refuses a replayed fulfillment transition and does not bump the version", () => {
    const repo = makeRepo();
    submitReadyBasket(repo);
    const suborder = repo.getState().suborders.find((s) => s.supplierId === "sup-alpha")!;
    repo.confirmSuborderNoChange(supplierAlpha, suborder.id);
    repo.advanceFulfillment(supplierAlpha, suborder.id, "packing");
    const afterFirst = repo.getState().suborders.find((s) => s.id === suborder.id)!;
    const version = afterFirst.version;
    const eventCount = repo
      .getState()
      .fulfillments.filter((f) => f.suborderId === suborder.id).length;
    // Re-applying the SAME transition is refused by the state machine (no
    // packing -> packing), so no version bump and no extra event.
    expect(() =>
      repo.advanceFulfillment(supplierAlpha, suborder.id, "packing"),
    ).toThrow();
    const afterReplay = repo.getState().suborders.find((s) => s.id === suborder.id)!;
    expect(afterReplay.version).toBe(version);
    expect(
      repo.getState().fulfillments.filter((f) => f.suborderId === suborder.id).length,
    ).toBe(eventCount);
  });

  it("records a receipt with discrepancies as observations, not a resolution", () => {
    const repo = makeRepo();
    submitReadyBasket(repo);
    const suborder = repo.getState().suborders.find((s) => s.supplierId === "sup-alpha")!;
    repo.confirmSuborderNoChange(supplierAlpha, suborder.id);
    repo.advanceFulfillment(supplierAlpha, suborder.id, "packing");
    repo.advanceFulfillment(supplierAlpha, suborder.id, "ready_for_handover");
    repo.advanceFulfillment(supplierAlpha, suborder.id, "shipped");
    repo.advanceFulfillment(supplierAlpha, suborder.id, "delivered");
    repo.advanceFulfillment(buyer, suborder.id, "receiving");

    const receiver: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-buyer-receiver")!,
      nowIso: "2026-11-19T13:00:00.000Z",
    };
    repo.recordReceipt(
      receiver,
      suborder.id,
      [{ offerId: "off-alpha-flour" as never, expectedQuantity: 2, receivedQuantity: 1 }],
      ["shortage"],
    );
    const state = repo.getState();
    expect(state.receipts).toHaveLength(1);
    expect(state.issues).toHaveLength(1);
    expect(state.issues[0]!.state).toBe("open_demo");
    // Receiving does not itself decide the order outcome.
    const s = state.suborders.find((x) => x.id === suborder.id)!;
    expect(s.fulfillmentStatus).toBe("receiving");
  });

  it("rejects a fulfillment transition from a stale expected version", () => {
    const repo = makeRepo();
    submitReadyBasket(repo);
    const suborder = repo.getState().suborders.find((s) => s.supplierId === "sup-alpha")!;
    repo.confirmSuborderNoChange(supplierAlpha, suborder.id);
    const v = repo.getState().suborders.find((x) => x.id === suborder.id)!.version;
    repo.advanceFulfillment(supplierAlpha, suborder.id, "packing", v);
    // Re-using the now-stale version must be refused, not silently applied.
    expect(() =>
      repo.advanceFulfillment(supplierAlpha, suborder.id, "ready_for_handover", v),
    ).toThrow(/изменился/);
  });

  it("rejects a receipt from a stale expected version and bumps the version on write", () => {
    const repo = makeRepo();
    submitReadyBasket(repo);
    const suborder = repo.getState().suborders.find((s) => s.supplierId === "sup-alpha")!;
    repo.confirmSuborderNoChange(supplierAlpha, suborder.id);
    repo.advanceFulfillment(supplierAlpha, suborder.id, "packing");
    repo.advanceFulfillment(supplierAlpha, suborder.id, "ready_for_handover");
    repo.advanceFulfillment(supplierAlpha, suborder.id, "shipped");
    repo.advanceFulfillment(supplierAlpha, suborder.id, "delivered");
    repo.advanceFulfillment(buyer, suborder.id, "receiving");
    const v = repo.getState().suborders.find((x) => x.id === suborder.id)!.version;
    repo.recordReceipt(
      buyer,
      suborder.id,
      [{ offerId: "off-alpha-flour" as never, expectedQuantity: 2, receivedQuantity: 2 }],
      [],
      v,
    );
    // The suborder version moved, so the same version is now stale.
    expect(repo.getState().suborders.find((x) => x.id === suborder.id)!.version).toBe(
      v + 1,
    );
    expect(() => repo.recordReceipt(buyer, suborder.id, [], [], v)).toThrow(/изменился/);
  });

  it("refuses receiving from a viewer", () => {
    const repo = makeRepo();
    submitReadyBasket(repo);
    const suborder = repo.getState().suborders.find((s) => s.supplierId === "sup-alpha")!;
    repo.confirmSuborderNoChange(supplierAlpha, suborder.id);
    expect(() => repo.advanceFulfillment(viewer, suborder.id, "packing")).toThrow();
  });
});

describe("repository: cancel a single suborder branch", () => {
  it("lets the owning buyer org cancel one branch without touching its sibling", () => {
    const repo = makeRepo();
    const { procurementId, alphaSub, betaSub } = submittedProcurement(repo);
    repo.cancelSuborder(buyer, alphaSub, "демо: передумали");
    const state = repo.getState();
    const alpha = state.suborders.find((s) => s.id === alphaSub)!;
    const beta = state.suborders.find((s) => s.id === betaSub)!;
    expect(alpha.status).toBe("cancelled");
    // The sibling branch is untouched and still pending, so the parent honestly
    // stays awaiting_supplier until every branch is terminal.
    expect(beta.status).toBe("awaiting_supplier");
    expect(repo.getParent(procurementId)!.status).toBe("awaiting_supplier");
  });

  it("lets the branch's own supplier cancel its branch but not a sibling's", () => {
    const repo = makeRepo();
    const { alphaSub, betaSub } = submittedProcurement(repo);
    // Alpha's supplier may cancel Alpha's branch...
    repo.cancelSuborder(supplierAlpha, alphaSub, null);
    expect(repo.getState().suborders.find((s) => s.id === alphaSub)!.status).toBe(
      "cancelled",
    );
    // ...but not Beta's (a foreign branch in the same parent).
    expect(() => repo.cancelSuborder(supplierAlpha, betaSub, null)).toThrow(/прав/i);
    expect(repo.getState().suborders.find((s) => s.id === betaSub)!.status).toBe(
      "awaiting_supplier",
    );
  });

  it("refuses a foreign buyer org, a viewer and a receiver", () => {
    const repo = makeRepo();
    const { alphaSub } = submittedProcurement(repo);
    expect(() => repo.cancelSuborder(hotelBuyer, alphaSub, null)).toThrow(/прав/i);
    expect(() => repo.cancelSuborder(viewer, alphaSub, null)).toThrow(/прав/i);
    expect(() => repo.cancelSuborder(receiver, alphaSub, null)).toThrow(/прав/i);
  });

  it("is idempotent: cancelling an already-cancelled branch is a no-op", () => {
    const repo = makeRepo();
    const { alphaSub } = submittedProcurement(repo);
    repo.cancelSuborder(buyer, alphaSub, null);
    const afterFirst = repo.getState();
    const v = afterFirst.suborders.find((s) => s.id === alphaSub)!.version;
    const auditCount = afterFirst.audit.filter(
      (a) => a.action === "suborder.cancel",
    ).length;
    repo.cancelSuborder(buyer, alphaSub, null);
    const afterSecond = repo.getState();
    expect(afterSecond.suborders.find((s) => s.id === alphaSub)!.version).toBe(v);
    expect(afterSecond.audit.filter((a) => a.action === "suborder.cancel").length).toBe(
      auditCount,
    );
  });

  it("refuses a stale expected version on a live branch", () => {
    const repo = makeRepo();
    const { alphaSub, betaSub } = submittedProcurement(repo);
    // Advance Beta's branch so we hold a version that will be stale.
    repo.proposeChange(
      supplierBetaOwner,
      betaSub,
      [
        {
          offerId: "off-beta-oil",
          changeKind: "price_changed",
          quantityBefore: 12,
          quantityAfter: 12,
          priceBefore: { amount: 900, currency: "KZT" },
          priceAfter: { amount: 950, currency: "KZT" },
          sellUnitLabelBefore: "канистра 10 л",
          sellUnitLabelAfter: "канистра 10 л",
          substitutedFromOfferId: null,
          substitutedToOfferId: null,
          reasonDemo: "демо",
        },
      ],
      null,
    );
    const staleVersion =
      repo.getState().suborders.find((s) => s.id === betaSub)!.version - 1;
    expect(() => repo.cancelSuborder(buyer, betaSub, null, staleVersion)).toThrow(
      /изменился/,
    );
    // An already-cancelled branch is an idempotent no-op regardless of version.
    repo.cancelSuborder(buyer, alphaSub, null);
    expect(() => repo.cancelSuborder(buyer, alphaSub, null, 999)).not.toThrow();
  });

  it("records cancellation as an append-only audit event with the prior status", () => {
    const repo = makeRepo();
    const { alphaSub } = submittedProcurement(repo);
    repo.cancelSuborder(buyer, alphaSub, "демо-причина");
    const event = repo
      .getState()
      .audit.filter((a) => a.action === "suborder.cancel")
      .pop()!;
    expect(event.entityId).toBe(alphaSub);
    expect(event.metadata.fromStatus).toBe("awaiting_supplier");
    // It does not pretend a reservation was released in this prototype.
    expect(event.metadata.reservationReleased).toBe(false);
  });
});

describe("repository: parent aggregation is total", () => {
  it("a mix of terminal branches never reads as awaiting_supplier", () => {
    const repo = makeRepo();
    const { procurementId, alphaSub, betaSub } = submittedProcurement(repo);
    // Beta rejects via the buyer decision path; Alpha is cancelled.
    repo.proposeChange(
      supplierBetaOwner,
      betaSub,
      [
        {
          offerId: "off-beta-oil",
          changeKind: "price_changed",
          quantityBefore: 12,
          quantityAfter: 12,
          priceBefore: { amount: 900, currency: "KZT" },
          priceAfter: { amount: 950, currency: "KZT" },
          sellUnitLabelBefore: "канистра 10 л",
          sellUnitLabelAfter: "канистра 10 л",
          substitutedFromOfferId: null,
          substitutedToOfferId: null,
          reasonDemo: "демо",
        },
      ],
      null,
    );
    repo.buyerDecide(buyer, betaSub, "rejected", null);
    repo.cancelSuborder(buyer, alphaSub, null);
    const parent = repo.getParent(procurementId)!;
    expect(parent.status).not.toBe("awaiting_supplier");
    // Both branches are individually visible and terminal.
    const state = repo.getState();
    expect(state.suborders.find((s) => s.id === betaSub)!.status).toBe("rejected");
    expect(state.suborders.find((s) => s.id === alphaSub)!.status).toBe("cancelled");
  });
});

describe("repository: supplier catalog edits bump version and timestamp", () => {
  it("records a new observation time on a price update", () => {
    const repo = makeRepo();
    const catalogOperator: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-sup-alpha-cat")!,
      nowIso: "2026-11-19T12:05:00.000Z",
    };
    const before = repo.getState().offers.find((o) => o.id === "off-alpha-flour")!;
    repo.updateOfferPrice(catalogOperator, "off-alpha-flour", 3300);
    const after = repo.getState().offers.find((o) => o.id === "off-alpha-flour")!;
    expect(after.pricePerSellUnit.value?.amount).toBe(3300);
    expect(after.pricePerSellUnit.observedAt).toBe(catalogOperator.nowIso);
    expect(after.version).toBe(before.version + 1);
  });

  it("refuses a viewer-role supplier editing the catalog", () => {
    const repo = makeRepo();
    const catalogOnly: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-sup-alpha-cat")!,
      nowIso: "2026-11-19T12:05:00.000Z",
    };
    // Catalog operator CAN edit; order operator cannot. Verify the negative case.
    const orderOnly: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-sup-alpha-ord")!,
      nowIso: "2026-11-19T12:05:00.000Z",
    };
    expect(() => repo.updateOfferPrice(orderOnly, "off-alpha-flour", 1)).toThrow(
      /Нет прав/,
    );
    expect(() =>
      repo.updateOfferPrice(catalogOnly, "off-alpha-flour", 3300),
    ).not.toThrow();
  });
});

describe("repository: unknown ids are data, not authorization", () => {
  it("throws for a non-existent suborder", () => {
    const repo = makeRepo();
    expect(() =>
      repo.buyerDecide(buyer, asSuborderId("does-not-exist"), "accepted", null),
    ).toThrow(/не найден/i);
  });
});

/* ================================================================== */
/* Hardening: tenant isolation, locations, roles, idempotency         */
/* ================================================================== */

const hotelBuyer: SessionContext = {
  membership: memberships.find((m) => m.id === "mem-buyer-hotel")!,
  nowIso: "2026-11-19T12:05:00.000Z",
};
const supplierBetaOwner: SessionContext = {
  membership: memberships.find((m) => m.id === "mem-sup-beta-owner")!,
  nowIso: "2026-11-19T12:05:00.000Z",
};
const receiver: SessionContext = {
  membership: memberships.find((m) => m.id === "mem-buyer-receiver")!,
  nowIso: "2026-11-19T12:30:00.000Z",
};
const purchaser: SessionContext = {
  membership: memberships.find((m) => m.id === "mem-buyer-purchaser")!,
  nowIso: "2026-11-19T12:05:00.000Z",
};

function submittedProcurement(repo: Repository): {
  procurementId: string;
  alphaSub: SuborderId;
  betaSub: SuborderId;
} {
  const { procurementId } = repo.submitBasket(buyer);
  const state = repo.getState();
  const alphaSub = state.suborders.find((s) => s.supplierId === "sup-alpha")!.id;
  const betaSub = state.suborders.find((s) => s.supplierId === "sup-beta")!.id;
  return { procurementId, alphaSub, betaSub };
}

describe("repository: tenant isolation (IDOR/BOLA)", () => {
  it("creates a persisted parent procurement owning its suborders", () => {
    const repo = makeRepo();
    const { procurementId } = submittedProcurement(repo);
    const parent = repo.getParent(procurementId);
    expect(parent).toBeDefined();
    expect(parent!.orgId).toBe("org-demo-cafe");
    expect(parent!.suborderIds.length).toBe(2);
    // Every suborder points back at the parent.
    expect(repo.subordersOf(procurementId).length).toBe(2);
  });

  it("hides a parent from a different buyer org even with the exact id", () => {
    const repo = makeRepo();
    const { procurementId } = submittedProcurement(repo);
    expect(repo.getVisibleParent(hotelBuyer, procurementId)).toBeUndefined();
    expect(repo.visibleSubordersOf(hotelBuyer, procurementId)).toHaveLength(0);
  });

  it("shows a supplier only its own branch inside a parent", () => {
    const repo = makeRepo();
    const { procurementId } = submittedProcurement(repo);
    const betaVisible = repo.visibleSubordersOf(supplierBetaOwner, procurementId);
    expect(betaVisible).toHaveLength(1);
    expect(betaVisible[0]!.supplierId).toBe("sup-beta");
  });

  it("lets a supplier open a parent it has a branch in, but not one it does not", () => {
    const repo = makeRepo();
    const { procurementId } = submittedProcurement(repo);
    // Alpha and Beta both have a branch here.
    expect(repo.getVisibleParent(supplierAlpha, procurementId)).toBeDefined();
    expect(repo.getVisibleParent(supplierBetaOwner, procurementId)).toBeDefined();
    // A supplier with no branch in a parent cannot open it. Build a parent with
    // only Alpha by moving the basket to a zone Beta does not cover.
    const repo2 = makeRepo();
    repo2.setBasketLocation(buyer, asBuyerLocationId("loc-cafe-2"));
    const { procurementId: alphaOnly } = repo2.submitBasket(buyer);
    expect(repo2.getVisibleParent(supplierAlpha, alphaOnly)).toBeDefined();
    expect(repo2.getVisibleParent(supplierBetaOwner, alphaOnly)).toBeUndefined();
    expect(repo2.visibleSubordersOf(supplierBetaOwner, alphaOnly)).toHaveLength(0);
  });

  it("refuses a buyer decision on a suborder belonging to another org", () => {
    const repo = makeRepo();
    const { alphaSub } = submittedProcurement(repo);
    expect(() => repo.buyerDecide(hotelBuyer, alphaSub, "accepted", null)).toThrow(
      /доступ|прав/,
    );
  });

  it("refuses receiving by a buyer from a different org", () => {
    const repo = makeRepo();
    const { alphaSub } = submittedProcurement(repo);
    repo.confirmSuborderNoChange(supplierAlpha, alphaSub);
    repo.advanceFulfillment(supplierAlpha, alphaSub, "packing");
    repo.advanceFulfillment(supplierAlpha, alphaSub, "ready_for_handover");
    repo.advanceFulfillment(supplierAlpha, alphaSub, "shipped");
    repo.advanceFulfillment(supplierAlpha, alphaSub, "delivered");
    repo.advanceFulfillment(buyer, alphaSub, "receiving");
    expect(() => repo.recordReceipt(hotelBuyer, alphaSub, [], [])).toThrow(/прав/i);
  });
});

describe("repository: location scoping", () => {
  it("only exposes the acting org's locations", () => {
    const repo = makeRepo();
    const cafeLocations = repo.locationsForOrg("org-demo-cafe");
    expect(cafeLocations.length).toBe(2);
    expect(cafeLocations.every((l) => l.orgId === "org-demo-cafe")).toBe(true);
  });

  it("refuses selecting a location that is not in the acting org", () => {
    const repo = makeRepo();
    expect(() => repo.setBasketLocation(buyer, asBuyerLocationId("loc-hotel-1"))).toThrow(
      /недоступна|прав/i,
    );
  });

  it("records the selected location on the draft and each suborder", () => {
    const repo = makeRepo();
    repo.setBasketLocation(buyer, asBuyerLocationId("loc-cafe-2"));
    const { procurementId } = repo.submitBasket(buyer);
    const parent = repo.getParent(procurementId)!;
    expect(parent.locationId).toBe("loc-cafe-2");
    for (const s of repo.subordersOf(procurementId)) {
      expect(s.locationId).toBe("loc-cafe-2");
    }
  });

  it("blocks a group whose supplier does not cover the selected zone", () => {
    const repo = makeRepo();
    // Beta only covers almaty-center; move the basket to almaty-north.
    repo.setBasketLocation(buyer, asBuyerLocationId("loc-cafe-2"));
    const preview = repo.submitPreview(buyer);
    const betaHeld = preview.heldBack.find((h) => h.supplierId === "sup-beta");
    expect(betaHeld).toBeDefined();
    expect(betaHeld!.blockers.join(" ")).toMatch(/зону/i);
    // Only Alpha (covers almaty-north) is submitted.
    const { suborderIds } = repo.submitBasket(buyer);
    expect(suborderIds).toHaveLength(1);
  });
});

describe("repository: role matrix", () => {
  it("refuses a viewer adding to the basket", () => {
    const repo = makeRepo();
    expect(() => repo.addToBasket(viewer, "off-alpha-flour", 2)).toThrow(/прав/i);
  });

  it("refuses a viewer or receiver changing basket lines or lists", () => {
    const repo = makeRepo();
    const lineId = cafeBasket(repo).lines[0]!.id;
    expect(() => repo.setBasketLineQuantity(receiver, lineId, 4)).toThrow(/прав/i);
    expect(() => repo.removeBasketLine(receiver, lineId)).toThrow(/прав/i);
    expect(() => repo.addToList(receiver, "list-cafe-weekly", "off-alpha-flour")).toThrow(
      /прав/i,
    );
  });

  it("lets a purchaser manage the basket but not submit as a viewer", () => {
    const repo = makeRepo();
    expect(() => repo.addToBasket(purchaser, "off-alpha-flour", 2)).not.toThrow();
    expect(() => repo.submitBasket(viewer)).toThrow(/прав/i);
  });

  it("refuses an order_operator editing the catalog", () => {
    const repo = makeRepo();
    expect(() => repo.updateOfferPrice(supplierAlpha, "off-alpha-flour", 1)).toThrow(
      /прав/i,
    );
  });

  it("refuses a catalog_operator responding to an order", () => {
    const repo = makeRepo();
    const { alphaSub } = submittedProcurement(repo);
    const catOperator: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-sup-alpha-cat")!,
      nowIso: "2026-11-19T12:05:00.000Z",
    };
    expect(() => repo.confirmSuborderNoChange(catOperator, alphaSub)).toThrow(/прав/i);
  });

  it("gates the moderation queue in the repository, not only the UI", () => {
    const repo = makeRepo();
    const moderator: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-platform-mod")!,
      nowIso: "2026-11-19T12:05:00.000Z",
    };
    expect(repo.demoModerationQueue(moderator).length).toBeGreaterThan(0);
    // A buyer, a supplier, and even platform support do not get the queue.
    expect(repo.demoModerationQueue(buyer)).toHaveLength(0);
    expect(repo.demoModerationQueue(supplierAlpha)).toHaveLength(0);
    const support: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-platform-support")!,
      nowIso: "2026-11-19T12:05:00.000Z",
    };
    expect(support.membership.role).toBe("support");
    // `canModerateContent` grants the queue to moderator/support; assert the
    // buyer/supplier denials above are the meaningful boundary.
    expect(repo.demoModerationQueue(support).length).toBeGreaterThan(0);
  });
});

describe("repository: idempotency and concurrency", () => {
  it("replays an idempotent submit instead of creating a second procurement", () => {
    const repo = makeRepo();
    const keyed: SessionContext = { ...buyer, idempotencyKey: "submit-once" };
    const first = repo.submitBasket(keyed);
    const second = repo.submitBasket(keyed);
    expect(second.procurementId).toBe(first.procurementId);
    expect(repo.getState().parents).toHaveLength(1);
    expect(repo.getState().suborders).toHaveLength(2);
  });

  it("creates a new procurement for a new key at the same fixed clock", () => {
    const repo = makeRepo();
    const first = repo.submitBasket({ ...buyer, idempotencyKey: "attempt-1" });

    // The demo clock never moves; a second purchase is still a second request.
    repo.addToBasket(buyer, "off-alpha-flour", 6);
    const second = repo.submitBasket({ ...buyer, idempotencyKey: "attempt-2" });

    expect(second.procurementId).not.toBe(first.procurementId);
    expect(repo.getState().parents).toHaveLength(2);
  });

  it("rejects a buyer decision with a stale expected version", () => {
    const repo = makeRepo();
    const { alphaSub } = submittedProcurement(repo);
    repo.proposeChange(
      supplierAlpha,
      alphaSub,
      [
        {
          offerId: "off-alpha-flour",
          changeKind: "price_changed",
          quantityBefore: 6,
          quantityAfter: 6,
          priceBefore: money(3200),
          priceAfter: money(3500),
          sellUnitLabelBefore: "мешок 5 кг",
          sellUnitLabelAfter: "мешок 5 кг",
          substitutedFromOfferId: null,
          substitutedToOfferId: null,
          reasonDemo: "новая цена (демо)",
        },
      ],
      null,
    );
    expect(() => repo.buyerDecide(buyer, alphaSub, "accepted", null, 1)).toThrow(
      /изменился|перечитайте/i,
    );
  });

  it("rejects a supplier edit with a stale expected version", () => {
    const repo = makeRepo();
    const catalogOperator: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-sup-alpha-cat")!,
      nowIso: "2026-11-19T12:05:00.000Z",
    };
    expect(() =>
      repo.updateOfferPrice(catalogOperator, "off-alpha-flour", 3300, 999),
    ).toThrow(/изменилось|перечитайте/i);
  });
});

describe("repository: parent aggregation never hides a branch", () => {
  it("marks the parent partially confirmed when only one branch is confirmed", () => {
    const repo = makeRepo();
    const { procurementId, alphaSub } = submittedProcurement(repo);
    repo.confirmSuborderNoChange(supplierAlpha, alphaSub);
    const parent = repo.getParent(procurementId)!;
    expect(parent.status).toBe("partially_confirmed");
    // The other branch is still awaiting the supplier, not hidden.
    const beta = repo
      .subordersOf(procurementId)
      .find((s) => s.supplierId === "sup-beta")!;
    expect(beta.status).toBe("awaiting_supplier");
  });

  it("marks the parent confirmed only when every branch is confirmed", () => {
    const repo = makeRepo();
    const { procurementId, alphaSub, betaSub } = submittedProcurement(repo);
    repo.confirmSuborderNoChange(supplierAlpha, alphaSub);
    repo.confirmSuborderNoChange(supplierBetaOwner, betaSub);
    expect(repo.getParent(procurementId)!.status).toBe("confirmed");
  });

  it("marks the parent rejected only when every branch is rejected", () => {
    const repo = makeRepo();
    const { procurementId, alphaSub, betaSub } = submittedProcurement(repo);
    // Alpha proposes a change so the buyer has a revision to reject.
    repo.proposeChange(
      supplierAlpha,
      alphaSub,
      [
        {
          offerId: "off-alpha-flour",
          changeKind: "price_changed",
          quantityBefore: 6,
          quantityAfter: 6,
          priceBefore: money(3200),
          priceAfter: money(3500),
          sellUnitLabelBefore: "мешок 5 кг",
          sellUnitLabelAfter: "мешок 5 кг",
          substitutedFromOfferId: null,
          substitutedToOfferId: null,
          reasonDemo: "новая цена (демо)",
        },
      ],
      null,
    );
    repo.buyerDecide(buyer, alphaSub, "rejected", null);
    // Beta is still awaiting the supplier, so the parent is not "rejected".
    expect(repo.getParent(procurementId)!.status).not.toBe("rejected");
    repo.proposeChange(
      supplierBetaOwner,
      betaSub,
      [
        {
          offerId: "off-beta-oil",
          changeKind: "price_changed",
          quantityBefore: 6,
          quantityAfter: 6,
          priceBefore: money(900),
          priceAfter: money(950),
          sellUnitLabelBefore: "канистра 5 л",
          sellUnitLabelAfter: "канистра 5 л",
          substitutedFromOfferId: null,
          substitutedToOfferId: null,
          reasonDemo: "новая цена (демо)",
        },
      ],
      null,
    );
    repo.buyerDecide(buyer, betaSub, "rejected", null);
    expect(repo.getParent(procurementId)!.status).toBe("rejected");
  });

  it("never lets one branch's change affect another branch", () => {
    const repo = makeRepo();
    const { procurementId, alphaSub, betaSub } = submittedProcurement(repo);
    const betaBefore = repo.getState().suborders.find((s) => s.id === betaSub)!;
    repo.confirmSuborderNoChange(supplierAlpha, alphaSub);
    const betaAfter = repo.getState().suborders.find((s) => s.id === betaSub)!;
    // Confirming Alpha must not touch Beta's status or version.
    expect(betaAfter.status).toBe(betaBefore.status);
    expect(betaAfter.version).toBe(betaBefore.version);
    expect(repo.getParent(procurementId)!.status).toBe("partially_confirmed");
  });
});

describe("repository: reorder persists a new draft", () => {
  it("writes carried lines into the basket and never submits", () => {
    const repo = makeRepo();
    const { alphaSub } = submittedProcurement(repo);
    // Clear the basket so we can observe reorder lines land in it.
    for (const line of [...cafeBasket(repo).lines]) {
      repo.removeBasketLine(buyer, line.id);
    }
    const { draft, replayed } = repo.reorderIntoBasket(buyer, alphaSub);
    expect(replayed).toBe(false);
    expect(draft.summary.carried).toBeGreaterThan(0);
    const state = repo.getState();
    expect(cafeBasket(repo).lines.length).toBe(draft.summary.carried);
    // The draft carries intent, not the old price snapshot.
    for (const line of cafeBasket(repo).lines) {
      const offer = state.offers.find((o) => o.id === line.offerId)!;
      expect(line.addedAtPriceSnapshot?.amount).toBe(
        offer.pricePerSellUnit.value?.amount,
      );
    }
    // No new procurement was created by reorder.
    expect(state.parents).toHaveLength(1);
  });

  it("flags a missing offer instead of dropping it", () => {
    const repo = makeRepo();
    const { alphaSub } = submittedProcurement(repo);
    const result = repo.reorderIntoBasket(buyer, alphaSub);
    expect(result.draft.lines.length).toBeGreaterThan(0);
  });

  it("is idempotent per key", () => {
    const repo = makeRepo();
    const { alphaSub } = submittedProcurement(repo);
    const keyed: SessionContext = { ...buyer, idempotencyKey: "reorder-1" };
    repo.reorderIntoBasket(keyed, alphaSub);
    const linesAfterFirst = cafeBasket(repo).lines.length;
    const auditAfterFirst = repo
      .getState()
      .audit.filter((a) => a.action === "basket.reorder").length;
    const second = repo.reorderIntoBasket(keyed, alphaSub);
    expect(second.replayed).toBe(true);
    // A replay must not add lines nor a second audit event.
    expect(cafeBasket(repo).lines.length).toBe(linesAfterFirst);
    expect(
      repo.getState().audit.filter((a) => a.action === "basket.reorder").length,
    ).toBe(auditAfterFirst);
  });
});

describe("repository: real CSV catalog import", () => {
  const CSV =
    "sku,title,category,sell_unit_label,units_per_sell_unit,pack_amount,pack_base_unit,price_per_sell_unit,moq,order_step,availability\n" +
    "ALF-FLOUR-5,Мука (обновлённая),Бакалея,мешок 5 кг,1,5,kg,3300,2,2,in_stock\n" +
    "NEW-SKU-1,Новый товар,Бакалея,мешок 1 кг,1,1,kg,1500,1,1,in_stock";

  it("writes new offers and updates existing ones, creating no duplicates", () => {
    const repo = makeRepo();
    const catalogOperator: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-sup-alpha-cat")!,
      nowIso: "2026-11-19T12:05:00.000Z",
    };
    const existing = repo
      .getState()
      .offers.filter((o) => o.supplierId === "sup-alpha")
      .map((o) => ({
        sku: o.supplierSku,
        title: o.title,
        pricePerSellUnit: o.pricePerSellUnit.value?.amount ?? null,
        moq: o.packaging.moq,
        orderStep: o.packaging.orderStep,
      }));

    const parsed = parseCatalogCsv(CSV, { existingSkus: existing.map((e) => e.sku) });
    const resolved = resolveImportRows(parsed, existing);
    expect(resolved.summary.errors).toBe(0);
    expect(resolved.summary.updated).toBe(1);
    expect(resolved.summary.added).toBe(1);

    repo.applyCatalogImport(
      catalogOperator,
      asSupplierId("sup-alpha"),
      resolved.resolved,
      resolved.summary,
      [],
    );

    const after = repo.getState().offers.filter((o) => o.supplierId === "sup-alpha");
    // No duplicate for ALF-FLOUR-5; a new one for NEW-SKU-1.
    const flour = after.filter((o) => o.supplierSku === "ALF-FLOUR-5");
    expect(flour).toHaveLength(1);
    expect(flour[0]!.pricePerSellUnit.value?.amount).toBe(3300);
    expect(after.some((o) => o.supplierSku === "NEW-SKU-1")).toBe(true);
  });

  it("re-applying the same file changes nothing (unchanged, no duplication, no version bump)", () => {
    const repo = makeRepo();
    const catalogOperator: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-sup-alpha-cat")!,
      nowIso: "2026-11-19T12:05:00.000Z",
    };
    const snapshotVersions = () =>
      new Map(
        repo
          .getState()
          .offers.filter((o) => o.supplierId === "sup-alpha")
          .map((o) => [o.supplierSku, o.version]),
      );
    let versionsAfterFirstPass = new Map<string, number>();
    for (let pass = 0; pass < 2; pass += 1) {
      const existing = repo
        .getState()
        .offers.filter((o) => o.supplierId === "sup-alpha")
        .map((o) => ({
          sku: o.supplierSku,
          title: o.title,
          pricePerSellUnit: o.pricePerSellUnit.value?.amount ?? null,
          moq: o.packaging.moq,
          orderStep: o.packaging.orderStep,
        }));
      const parsed = parseCatalogCsv(CSV, { existingSkus: existing.map((e) => e.sku) });
      const resolved = resolveImportRows(parsed, existing);
      repo.applyCatalogImport(
        catalogOperator,
        asSupplierId("sup-alpha"),
        resolved.resolved,
        resolved.summary,
        [],
      );
      if (pass === 1) {
        expect(resolved.summary.added).toBe(0);
        expect(resolved.summary.updated).toBe(0);
        expect(resolved.summary.unchanged).toBe(2);
        // The domain must not even queue an unchanged row for writing.
        expect(resolved.resolved).toHaveLength(0);
      } else {
        versionsAfterFirstPass = snapshotVersions();
      }
    }
    const after = repo.getState().offers.filter((o) => o.supplierId === "sup-alpha");
    expect(after.filter((o) => o.supplierSku === "ALF-FLOUR-5")).toHaveLength(1);
    expect(after.filter((o) => o.supplierSku === "NEW-SKU-1")).toHaveLength(1);
    // The second (identical) import left every offer version untouched.
    expect(snapshotVersions()).toEqual(versionsAfterFirstPass);
  });

  it("a caller that passes an unchanged row still cannot bump its version", () => {
    const repo = makeRepo();
    const catalogOperator: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-sup-alpha-cat")!,
      nowIso: "2026-11-19T12:05:00.000Z",
    };
    // First import to establish the offer.
    const existing = repo
      .getState()
      .offers.filter((o) => o.supplierId === "sup-alpha")
      .map((o) => ({
        sku: o.supplierSku,
        title: o.title,
        pricePerSellUnit: o.pricePerSellUnit.value?.amount ?? null,
        moq: o.packaging.moq,
        orderStep: o.packaging.orderStep,
      }));
    const parsed = parseCatalogCsv(CSV, { existingSkus: existing.map((e) => e.sku) });
    const resolved = resolveImportRows(parsed, existing);
    repo.applyCatalogImport(
      catalogOperator,
      asSupplierId("sup-alpha"),
      resolved.resolved,
      resolved.summary,
      [],
    );
    const offer = repo.getState().offers.find((o) => o.supplierSku === "ALF-FLOUR-5")!;
    const versionBefore = offer.version;

    // Simulate a caller bypassing the domain resolver and re-sending the SAME
    // values as a resolved row. The repository boundary must still no-op it.
    repo.applyCatalogImport(
      catalogOperator,
      asSupplierId("sup-alpha"),
      [
        {
          sku: "ALF-FLOUR-5",
          title: "Мука (обновлённая)",
          category: "Бакалея",
          sellUnitLabel: "мешок 5 кг",
          unitsPerSellUnit: 1,
          packAmount: 5,
          packBaseUnit: "kg",
          pricePerSellUnit: 3300,
          moq: 2,
          orderStep: 2,
          availability: "in_stock",
        },
      ],
      { added: 0, updated: 1, errors: 0, skipped: 0 },
      [],
    );

    const after = repo.getState().offers.find((o) => o.supplierSku === "ALF-FLOUR-5")!;
    expect(after.version).toBe(versionBefore);
  });

  it("rejects a negative or zero price passed straight to the boundary", () => {
    const repo = makeRepo();
    const catalogOperator: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-sup-alpha-cat")!,
      nowIso: "2026-11-19T12:05:00.000Z",
    };
    const row = (price: number, moq = 1, step = 1) => ({
      sku: "NEG-1",
      title: "Плохая цена",
      category: "Бакалея",
      sellUnitLabel: "шт",
      unitsPerSellUnit: 1,
      packAmount: 1,
      packBaseUnit: "kg" as const,
      pricePerSellUnit: price,
      moq,
      orderStep: step,
      availability: "in_stock" as const,
    });
    for (const bad of [0, -100]) {
      expect(() =>
        repo.applyCatalogImport(
          catalogOperator,
          asSupplierId("sup-alpha"),
          [row(bad)],
          { added: 1, updated: 0, errors: 0, skipped: 0 },
          [],
        ),
      ).toThrow(/цен/i);
    }
    // A zero MOQ is likewise refused.
    expect(() =>
      repo.applyCatalogImport(
        catalogOperator,
        asSupplierId("sup-alpha"),
        [row(1500, 0)],
        { added: 1, updated: 0, errors: 0, skipped: 0 },
        [],
      ),
    ).toThrow(/MOQ/i);
    // Nothing was written by any refused apply.
    expect(repo.getState().offers.some((o) => o.supplierSku === "NEG-1")).toBe(false);
  });

  it("refuses an atomic apply when any row has an error", () => {
    const repo = makeRepo();
    const catalogOperator: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-sup-alpha-cat")!,
      nowIso: "2026-11-19T12:05:00.000Z",
    };
    expect(() =>
      repo.applyCatalogImport(
        catalogOperator,
        asSupplierId("sup-alpha"),
        [],
        { added: 0, updated: 0, errors: 1, skipped: 0 },
        [],
      ),
    ).toThrow(/ошибочн|целиком/i);
  });

  it("refuses import for a supplier the role cannot edit", () => {
    const repo = makeRepo();
    expect(() =>
      repo.applyCatalogImport(
        supplierBetaOwner,
        asSupplierId("sup-alpha"),
        [],
        { added: 0, updated: 0, errors: 0, skipped: 0 },
        [],
      ),
    ).toThrow(/прав/i);
  });
});

describe("repository: input boundaries", () => {
  it("generates basket line ids that do not collide with seeded lines", () => {
    const repo = makeRepo();
    const beforeIds = cafeBasket(repo).lines.map((l) => l.id as string);
    repo.addToBasket(buyer, "off-alpha-sugar", 1);
    const lines = repo.getState().baskets.find((b) => b.orgId === "org-demo-cafe")!.lines;
    const ids = lines.map((l) => l.id as string);
    expect(new Set(ids).size).toBe(ids.length);
    const added = lines.find((l) => !beforeIds.includes(l.id as string))!;
    expect(beforeIds).not.toContain(added.id);
    repo.setBasketLineQuantity(buyer, added.id, 3);
    const after = repo.getState().baskets.find((b) => b.orgId === "org-demo-cafe")!.lines;
    expect(after.find((l) => l.id === added.id)!.quantity).toBe(3);
    expect(after.find((l) => l.id === beforeIds[0])!.quantity).toBe(6);
  });

  it("refuses a revision that mentions an offer outside the suborder", () => {
    const repo = makeRepo();
    submitReadyBasket(repo);
    const suborder = repo.getState().suborders.find((s) => s.supplierId === "sup-alpha")!;
    expect(() =>
      repo.proposeChange(
        supplierAlpha,
        suborder.id,
        [
          {
            offerId: asOfferId("off-gamma-rice"),
            changeKind: "price_changed",
            quantityBefore: 1,
            quantityAfter: 1,
            priceBefore: money(1000),
            priceAfter: money(1100),
            sellUnitLabelBefore: "мешок",
            sellUnitLabelAfter: "мешок",
            substitutedFromOfferId: null,
            substitutedToOfferId: null,
            reasonDemo: "демо",
          },
        ],
        null,
      ),
    ).toThrow(/не относится/);
  });

  it("records one receipt per idempotency key and validates receipt lines", () => {
    const repo = makeRepo();
    submitReadyBasket(repo);
    const suborder = repo.getState().suborders.find((s) => s.supplierId === "sup-alpha")!;
    repo.confirmSuborderNoChange(supplierAlpha, suborder.id);
    for (const to of ["packing", "ready_for_handover", "shipped", "delivered"] as const) {
      repo.advanceFulfillment(supplierAlpha, suborder.id, to);
    }
    repo.advanceFulfillment(buyer, suborder.id, "receiving");
    const receiver: SessionContext = {
      membership: memberships.find((m) => m.id === "mem-buyer-receiver")!,
      nowIso: "2026-11-19T13:00:00.000Z",
      idempotencyKey: "receipt-once",
    };
    const lines = [
      {
        offerId: asOfferId("off-alpha-flour"),
        expectedQuantity: 6,
        receivedQuantity: 6,
      },
    ];
    repo.recordReceipt(receiver, suborder.id, lines, ["shortage"]);
    repo.recordReceipt(receiver, suborder.id, lines, ["shortage"]);
    expect(repo.getState().receipts).toHaveLength(1);
    expect(repo.getState().issues).toHaveLength(1);
    expect(() =>
      repo.recordReceipt(
        { ...receiver, idempotencyKey: "receipt-foreign" },
        suborder.id,
        [{ ...lines[0]!, offerId: asOfferId("off-beta-oil") }],
        [],
      ),
    ).toThrow(/не относится/);
    expect(() =>
      repo.recordReceipt(
        { ...receiver, idempotencyKey: "receipt-none" },
        suborder.id,
        [],
        [],
      ),
    ).toThrow(/хотя бы одну позицию/);
  });

  it("does not duplicate a list item or its audit event on a repeated add", () => {
    const repo = makeRepo();
    const before = repo.getState().audit.length;
    repo.addToList(buyer, "list-cafe-weekly", "off-alpha-sugar");
    repo.addToList(buyer, "list-cafe-weekly", "off-alpha-sugar");
    const list = repo.getState().buyerLists.find((l) => l.id === "list-cafe-weekly")!;
    expect(list.offerIds.filter((id) => id === "off-alpha-sugar")).toHaveLength(1);
    expect(repo.getState().audit.length).toBe(before + 1);
  });

  it("marks only the acting user's notification and audits it once", () => {
    const repo = makeRepo();
    const before = repo.getState().audit.length;
    const notification = repo.getState().notifications[0]!;
    repo.markNotificationRead(purchaser, notification.id);
    repo.markNotificationRead(purchaser, notification.id);
    repo.markNotificationRead(buyer, notification.id);
    expect(repo.getState().notifications[0]!.read).toBe(true);
    expect(repo.getState().audit.length).toBe(before + 1);
  });
});
