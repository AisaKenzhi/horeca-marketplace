import { describe, expect, it } from "vitest";
import {
  baseUnitsPerSellUnit,
  checkOrderQuantity,
  compareUnitPrices,
  defaultOrderQuantity,
  isValidPackaging,
  stepOrderQuantity,
  unitPrice,
  type PackagingSpec,
} from "@/domain/packaging";

const box12x05: PackagingSpec = {
  sellUnit: {
    label: "ящик 12 × 0,5 л",
    unitsPerSellUnit: 12,
    packSize: { amount: 0.5, baseUnit: "l" },
  },
  moq: 2,
  orderStep: 1,
};

describe("packaging", () => {
  it("computes base units per sell unit", () => {
    expect(baseUnitsPerSellUnit(box12x05.sellUnit)).toBeCloseTo(6);
  });

  it("validates a well-formed spec", () => {
    expect(isValidPackaging(box12x05)).toBe(true);
  });

  it("rejects invalid MOQ / step", () => {
    expect(isValidPackaging({ ...box12x05, moq: 0 })).toBe(false);
    expect(isValidPackaging({ ...box12x05, orderStep: 0 })).toBe(false);
  });

  it("rejects a non-finite pack amount (Infinity is not a valid size)", () => {
    const nonFinite: PackagingSpec = {
      ...box12x05,
      sellUnit: {
        ...box12x05.sellUnit,
        packSize: { amount: Number.POSITIVE_INFINITY, baseUnit: "l" },
      },
    };
    expect(isValidPackaging(nonFinite)).toBe(false);
    expect(
      isValidPackaging({
        ...nonFinite,
        sellUnit: {
          ...nonFinite.sellUnit,
          packSize: { amount: Number.NaN, baseUnit: "l" },
        },
      }),
    ).toBe(false);
  });

  describe("checkOrderQuantity", () => {
    it("rejects non-positive and non-integer quantities", () => {
      expect(checkOrderQuantity(0, box12x05).ok).toBe(false);
      expect(checkOrderQuantity(-1, box12x05).ok).toBe(false);
      expect(checkOrderQuantity(1.5, box12x05).ok).toBe(false);
    });

    it("enforces MOQ with an explanatory reason", () => {
      const r = checkOrderQuantity(1, box12x05);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("below_moq");
    });

    it("enforces the order step multiple", () => {
      const step5: PackagingSpec = { ...box12x05, moq: 5, orderStep: 5 };
      const r = checkOrderQuantity(7, step5);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("not_step_multiple");
      expect(checkOrderQuantity(10, step5).ok).toBe(true);
    });
  });

  describe("defaultOrderQuantity", () => {
    const moq2Step2: PackagingSpec = { ...box12x05, moq: 2, orderStep: 2 };

    it("starts at the MOQ rounded up to the first valid step", () => {
      expect(defaultOrderQuantity(moq2Step2)).toBe(2);
      const moq3Step2: PackagingSpec = { ...box12x05, moq: 3, orderStep: 2 };
      expect(defaultOrderQuantity(moq3Step2)).toBe(4);
    });

    it("keeps a line already in the basket valid instead of adding one unit", () => {
      // Six bags of flour are already in the basket; a single unit would make
      // seven, which breaks the step-of-two rule. The next valid total is eight.
      expect(defaultOrderQuantity(moq2Step2, 6)).toBe(2);
      expect(6 + defaultOrderQuantity(moq2Step2, 6)).toBe(8);
    });

    it("repairs an already-invalid line by rounding the next total up", () => {
      // Existing seven is off the step: the next valid total is eight.
      expect(defaultOrderQuantity(moq2Step2, 7)).toBe(1);
      expect(defaultOrderQuantity({ ...moq2Step2, moq: 3, orderStep: 2 }, 1)).toBe(3);
    });

    it("always produces a valid combined quantity", () => {
      const specs: PackagingSpec[] = [
        moq2Step2,
        { ...box12x05, moq: 5, orderStep: 5 },
        { ...box12x05, moq: 1, orderStep: 1 },
        { ...box12x05, moq: 4, orderStep: 3 },
      ];
      for (const spec of specs) {
        for (const existing of [0, 1, 6, 7, 12]) {
          const increment = defaultOrderQuantity(spec, existing);
          expect(increment).toBeGreaterThan(0);
          expect(Number.isInteger(increment)).toBe(true);
          expect(checkOrderQuantity(existing + increment, spec).ok).toBe(true);
        }
      }
    });
  });

  describe("stepOrderQuantity", () => {
    const moq2Step2: PackagingSpec = { ...box12x05, moq: 2, orderStep: 2 };

    it("steps between valid multiples and disables below the minimum", () => {
      expect(stepOrderQuantity(6, moq2Step2, "up")).toBe(8);
      expect(stepOrderQuantity(6, moq2Step2, "down")).toBe(4);
      expect(stepOrderQuantity(2, moq2Step2, "up")).toBe(4);
      // Two is the lowest valid quantity: there is no lower one to step to.
      expect(stepOrderQuantity(2, moq2Step2, "down")).toBeNull();
    });

    it("repairs an off-step manual quantity in the requested direction", () => {
      expect(stepOrderQuantity(3, moq2Step2, "down")).toBe(2);
      expect(stepOrderQuantity(3, moq2Step2, "up")).toBe(4);
      expect(stepOrderQuantity(1, moq2Step2, "down")).toBeNull();
      expect(stepOrderQuantity(1, moq2Step2, "up")).toBe(2);
    });

    it("always returns a quantity accepted by checkOrderQuantity", () => {
      const specs: PackagingSpec[] = [
        moq2Step2,
        { ...box12x05, moq: 5, orderStep: 5 },
        { ...box12x05, moq: 1, orderStep: 1 },
        { ...box12x05, moq: 4, orderStep: 3 },
      ];
      for (const spec of specs) {
        for (const current of [1, 2, 3, 4, 6, 7, 12]) {
          for (const direction of ["up", "down"] as const) {
            const next = stepOrderQuantity(current, spec, direction);
            if (next !== null) {
              expect(checkOrderQuantity(next, spec).ok).toBe(true);
            }
            if (direction === "up") expect(next).not.toBeNull();
          }
        }
      }
    });
  });

  describe("unit price comparison", () => {
    it("computes price per base unit for a compatible pack", () => {
      // 6000 KZT per 6 L box = 1000 KZT/L
      const u = unitPrice(6000, box12x05.sellUnit);
      expect(u.comparable).toBe(true);
      if (u.comparable) {
        expect(u.baseUnit).toBe("l");
        expect(u.perBaseUnitMinor).toBe(1000);
        expect(u.exactlyDivisible).toBe(true);
      }
    });

    it("does not mislabel an exact ratio as inexact because of float error", () => {
      // 3 KZT over 3 × 0,1 л = 1 ZKT/L exactly, but 3 * 0.1 == 0.30000000000000004
      // so a naive Number.isInteger(3 / 0.30000000000000004) is false.
      const u = unitPrice(3, {
        label: "фл. 0,1 л",
        unitsPerSellUnit: 3,
        packSize: { amount: 0.1, baseUnit: "l" },
      });
      expect(u.comparable).toBe(true);
      if (u.comparable) {
        expect(u.perBaseUnitMinor).toBe(10);
        expect(u.exactlyDivisible).toBe(true);
      }
    });

    it("still reports a genuinely inexact ratio as inexact", () => {
      const u = unitPrice(10, {
        label: "фл. 0,1 л",
        unitsPerSellUnit: 3,
        packSize: { amount: 0.1, baseUnit: "l" },
      });
      expect(u.comparable).toBe(true);
      if (u.comparable) {
        expect(u.exactlyDivisible).toBe(false);
      }
    });

    it("does not compare across incompatible base units", () => {
      const kgOffer = {
        pricePerSellUnitMinor: 5000,
        sellUnit: {
          label: "мешок 5 кг",
          unitsPerSellUnit: 1,
          packSize: { amount: 5, baseUnit: "kg" as const },
        },
      };
      const result = compareUnitPrices(
        { pricePerSellUnitMinor: 6000, sellUnit: box12x05.sellUnit },
        kgOffer,
      );
      expect(result.comparable).toBe(false);
    });

    it("marks the cheaper compatible offer", () => {
      const cheap = {
        pricePerSellUnitMinor: 5000,
        sellUnit: {
          label: "бут. 1 л",
          unitsPerSellUnit: 1,
          packSize: { amount: 1, baseUnit: "l" as const },
        },
      };
      const pricey = {
        pricePerSellUnitMinor: 6000,
        sellUnit: {
          label: "бут. 1 л",
          unitsPerSellUnit: 1,
          packSize: { amount: 1, baseUnit: "l" as const },
        },
      };
      expect(compareUnitPrices(cheap, pricey)).toMatchObject({
        comparable: true,
        cheaper: "a",
      });
      expect(compareUnitPrices(pricey, cheap)).toMatchObject({
        comparable: true,
        cheaper: "b",
      });
    });
  });
});
