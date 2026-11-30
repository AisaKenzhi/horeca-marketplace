import { describe, expect, it } from "vitest";
import { evaluateDelivery, type DeliveryEvaluationInput } from "@/domain/delivery";
import { money, zero } from "@/domain/money";

const OWN_ORG = "org-own";
const FOREIGN_ORG = "org-foreign";

const ownLocation = {
  id: "loc-own",
  orgId: OWN_ORG,
  deliveryZone: "almaty-center",
};
const foreignLocation = {
  id: "loc-foreign",
  orgId: FOREIGN_ORG,
  deliveryZone: "almaty-center",
};

function input(
  overrides: Partial<DeliveryEvaluationInput> = {},
): DeliveryEvaluationInput {
  return {
    actingOrgId: OWN_ORG,
    locations: [ownLocation],
    selectedLocationId: ownLocation.id,
    supplier: {
      deliveryZones: ["almaty-center"],
      deliveryFee: money(2500),
      freeDeliveryThreshold: null,
    },
    subtotal: money(10_000),
    ...overrides,
  };
}

describe("evaluateDelivery", () => {
  it("marks a covered location with a known fee as ready", () => {
    const result = evaluateDelivery(input());
    expect(result.coverage).toEqual({ state: "covered" });
    expect(result.fee).toEqual(money(2500));
    expect(result.feeWaivedByThreshold).toBe(false);
    expect(result.blockers).toEqual([]);
    expect(result.ready).toBe(true);
  });

  it("treats a missing zone on the selected location as an unknown-coverage blocker", () => {
    const result = evaluateDelivery(
      input({
        locations: [{ ...ownLocation, deliveryZone: null }],
      }),
    );
    expect(result.coverage).toEqual({ state: "unknown", reason: "zone_not_stated" });
    expect(result.ready).toBe(false);
    expect(result.blockers.join(" ")).toMatch(/зона|покрытие/i);
  });

  it("treats a whitespace zone as unstated, never as a match", () => {
    const result = evaluateDelivery(
      input({ locations: [{ ...ownLocation, deliveryZone: "   " }] }),
    );
    expect(result.coverage).toEqual({ state: "unknown", reason: "zone_not_stated" });
  });

  it("does not treat an empty supplier zone list as global coverage", () => {
    const result = evaluateDelivery(
      input({ supplier: { ...input().supplier, deliveryZones: [] } }),
    );
    expect(result.coverage).toEqual({
      state: "unknown",
      reason: "supplier_zones_not_stated",
    });
    expect(result.ready).toBe(false);
  });

  it("blocks a supplier that does not cover the selected zone", () => {
    const result = evaluateDelivery(
      input({ locations: [{ ...ownLocation, deliveryZone: "almaty-north" }] }),
    );
    expect(result.coverage).toEqual({ state: "not_covered" });
    expect(result.ready).toBe(false);
    expect(result.blockers.join(" ")).toMatch(/не доставляет/i);
  });

  it("keeps an unknown delivery fee as null blocker, never as zero", () => {
    const result = evaluateDelivery(
      input({ supplier: { ...input().supplier, deliveryFee: null } }),
    );
    expect(result.fee).toBeNull();
    expect(result.feeWaivedByThreshold).toBe(false);
    expect(result.ready).toBe(false);
    expect(result.blockers.join(" ")).toMatch(/стоимость доставки не указана/i);
    expect(result.coverage).toEqual({ state: "covered" });
  });

  it("waives a known fee only when a positive threshold is actually met", () => {
    const result = evaluateDelivery(
      input({
        supplier: {
          ...input().supplier,
          freeDeliveryThreshold: money(10_000),
        },
      }),
    );
    expect(result.fee).toEqual(zero("KZT"));
    expect(result.feeWaivedByThreshold).toBe(true);
    expect(result.ready).toBe(true);
  });

  it("does not waive the fee for a below-threshold subtotal or a zero threshold", () => {
    expect(
      evaluateDelivery(
        input({
          subtotal: money(9_999),
          supplier: { ...input().supplier, freeDeliveryThreshold: money(10_000) },
        }),
      ).fee,
    ).toEqual(money(2500));
    expect(
      evaluateDelivery(
        input({ supplier: { ...input().supplier, freeDeliveryThreshold: zero("KZT") } }),
      ).feeWaivedByThreshold,
    ).toBe(false);
  });

  it("never infers the org or the location from the first array element", () => {
    const result = evaluateDelivery(
      input({
        locations: [foreignLocation, ownLocation],
        selectedLocationId: ownLocation.id,
      }),
    );
    expect(result.coverage).toEqual({ state: "covered" });
    expect(result.ready).toBe(true);
  });

  it("blocks a selected location that is missing or belongs to another org", () => {
    const withoutSelection = evaluateDelivery(
      input({ locations: [foreignLocation], selectedLocationId: null }),
    );
    expect(withoutSelection.coverage).toEqual({
      state: "unknown",
      reason: "no_selected_location",
    });
    expect(withoutSelection.ready).toBe(false);

    const foreign = evaluateDelivery(
      input({ locations: [foreignLocation], selectedLocationId: foreignLocation.id }),
    );
    expect(foreign.coverage).toEqual({
      state: "unknown",
      reason: "location_not_in_acting_org",
    });
    expect(foreign.ready).toBe(false);
    // No foreign location id, zone or org id is echoed to the caller.
    expect(JSON.stringify(foreign)).not.toContain(FOREIGN_ORG);
    expect(JSON.stringify(foreign)).not.toContain(foreignLocation.id);
    expect(JSON.stringify(foreign)).not.toContain(foreignLocation.deliveryZone);
  });

  it("treats a foreign id colliding with an own id as not found", () => {
    const collided = { ...foreignLocation, id: ownLocation.id };
    const result = evaluateDelivery(input({ locations: [collided, ownLocation] }));
    expect(result.coverage).toEqual({ state: "covered" });
    expect(result.ready).toBe(true);
  });

  it("rejects a negative fee or threshold with a typed validation error", () => {
    expect(() =>
      evaluateDelivery(
        input({ supplier: { ...input().supplier, deliveryFee: money(-1) } }),
      ),
    ).toThrow(/отрицательной/i);

    expect(() =>
      evaluateDelivery(
        input({
          supplier: { ...input().supplier, freeDeliveryThreshold: money(-5) },
        }),
      ),
    ).toThrow(/отрицательной/i);
  });
});
