import { describe, expect, it } from "vitest";
import { compareCatalogOffers, offerFreshnessRank } from "@/domain/catalog-sort";
import { DEFAULT_FRESHNESS_CONFIG } from "@/domain/freshness";
import { money } from "@/domain/money";
import { asOfferId, asProductId, asSupplierId } from "@/domain/ids";
import type { SupplierOffer } from "@/domain/entities";

const NOW = "2026-11-19T12:00:00.000Z";
const ONE_HOUR_AGO = "2026-11-19T11:00:00.000Z";
const THIRTY_HOURS_AGO = "2026-11-18T06:00:00.000Z";

function makeOffer({
  title,
  amount,
  baseUnit,
  price,
  priceAt,
  availabilityAt,
}: {
  title: string;
  amount: number;
  baseUnit: "kg" | "l" | "piece";
  price: number | null;
  priceAt: string | null;
  availabilityAt: string | null;
}): SupplierOffer {
  return {
    id: asOfferId(`off-${title}`),
    supplierId: asSupplierId("sup-demo"),
    productId: asProductId(`prod-${title}`),
    supplierSku: `SKU-${title}`,
    title,
    packaging: {
      sellUnit: {
        label: `${amount} ${baseUnit}`,
        unitsPerSellUnit: 1,
        packSize: { amount, baseUnit },
      },
      moq: 1,
      orderStep: 1,
    },
    pricePerSellUnit: {
      value: price === null ? null : money(price),
      observedAt: priceAt,
    },
    availability: {
      value: availabilityAt === null ? null : "in_stock",
      observedAt: availabilityAt,
    },
    priceValidUntil: null,
    foodInfo: null,
    archived: false,
    version: 1,
  };
}

const flour = makeOffer({
  title: "flour",
  amount: 5,
  baseUnit: "kg",
  price: 3_200,
  priceAt: ONE_HOUR_AGO,
  availabilityAt: null,
});
const sugar = makeOffer({
  title: "sugar",
  amount: 50,
  baseUnit: "kg",
  price: 28_000,
  priceAt: THIRTY_HOURS_AGO,
  availabilityAt: THIRTY_HOURS_AGO,
});
const oil = makeOffer({
  title: "oil",
  amount: 1,
  baseUnit: "l",
  price: 900,
  priceAt: ONE_HOUR_AGO,
  availabilityAt: ONE_HOUR_AGO,
});
const napkins = makeOffer({
  title: "napkins",
  amount: 100,
  baseUnit: "piece",
  price: 100,
  priceAt: ONE_HOUR_AGO,
  availabilityAt: ONE_HOUR_AGO,
});

// The unpriced title deliberately sorts before "napkins" alphabetically: if a
// per-piece offer were ever ranked numerically, it would jump ahead of it and
// the expected order below would fail.
const noPrice = makeOffer({
  title: "apple",
  amount: 1,
  baseUnit: "kg",
  price: null,
  priceAt: null,
  availabilityAt: null,
});

const config = DEFAULT_FRESHNESS_CONFIG;

describe("catalog ordering", () => {
  it("uses the least reliable observation, so stale beats unknown", () => {
    // Fresh price + unknown availability is not fresher than two stale values.
    expect(offerFreshnessRank(flour, NOW, config)).toBe(2);
    expect(offerFreshnessRank(sugar, NOW, config)).toBe(1);
    const sorted = [flour, sugar].sort(compareCatalogOffers("fresh", NOW, config));
    expect(sorted.map((offer) => offer.title)).toEqual(["sugar", "flour"]);
  });

  it("ranks unit prices after an exact conversion and separates base units", () => {
    const sorted = [flour, sugar, oil, napkins, noPrice].sort(
      compareCatalogOffers("unitPrice", NOW, config),
    );
    // sugar 560/kg < flour 640/kg; l is a different dimension and follows kg;
    // a per-piece offer and an unknown price are never ranked numerically.
    expect(sorted.map((offer) => offer.title)).toEqual([
      "sugar",
      "flour",
      "oil",
      "apple",
      "napkins",
    ]);
  });
});
