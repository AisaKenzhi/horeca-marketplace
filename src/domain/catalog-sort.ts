/**
 * Catalog ordering rules (pure, no I/O).
 *
 * Two orderings are offered and they answer different questions:
 *
 * - `fresh` — which offers have the most trustworthy observations. The least
 *   reliable of price/availability decides the group (fresh → stale → unknown),
 *   because one unknown value must never be presented as fresher than a value
 *   that is merely stale.
 * - `unitPrice` — which offer is cheaper per kg / litre after an exact quantity
 *   conversion. Offers whose pack cannot be converted, or whose price is
 *   unknown, are not ranked numerically and go last. Different base units
 *   (kg vs l) are never compared by number: they are kept as separate blocks.
 *
 * This is a product ordering, not a market claim and not a permission check.
 */
import type { SupplierOffer } from "@/domain/entities";
import {
  evaluateFreshness,
  type FreshnessConfig,
  type FreshnessState,
} from "@/domain/freshness";
import { unitPrice } from "@/domain/packaging";

export type CatalogSort = "fresh" | "unitPrice";

const STATE_RANK: Record<FreshnessState, number> = {
  fresh: 0,
  stale: 1,
  unknown: 2,
};

/** The least reliable observation decides how fresh an offer looks. */
export function offerFreshnessRank(
  offer: SupplierOffer,
  nowIso: string,
  config: FreshnessConfig,
): number {
  const price = evaluateFreshness(offer.pricePerSellUnit, nowIso, config).state;
  const availability = evaluateFreshness(offer.availability, nowIso, config).state;
  return Math.max(STATE_RANK[price], STATE_RANK[availability]);
}

/** Exact per-base-unit price, or null when the pack cannot be converted. */
function comparableUnit(
  offer: SupplierOffer,
): { readonly baseUnit: string; readonly perBaseUnitMinor: number } | null {
  const value = offer.pricePerSellUnit.value;
  if (!value) return null;
  const comparison = unitPrice(value.amount, offer.packaging.sellUnit);
  if (!comparison.comparable) return null;
  // The ordering is advertised as "price per kg/l". A per-piece price has no
  // mass/volume dimension to compare, so it stays in the unranked tail.
  if (comparison.baseUnit === "piece") return null;
  return {
    baseUnit: comparison.baseUnit,
    perBaseUnitMinor: comparison.perBaseUnitMinor,
  };
}

export function compareCatalogOffers(
  sort: CatalogSort,
  nowIso: string,
  config: FreshnessConfig,
): (a: SupplierOffer, b: SupplierOffer) => number {
  return (a, b) => {
    if (sort === "unitPrice") {
      const ua = comparableUnit(a);
      const ub = comparableUnit(b);
      if (!ua) return ub ? 1 : a.title.localeCompare(b.title, "ru");
      if (!ub) return -1;
      // kg and l are different dimensions: never compare their numbers.
      if (ua.baseUnit !== ub.baseUnit) {
        return ua.baseUnit.localeCompare(ub.baseUnit, "ru");
      }
      if (ua.perBaseUnitMinor !== ub.perBaseUnitMinor) {
        return ua.perBaseUnitMinor - ub.perBaseUnitMinor;
      }
      return a.title.localeCompare(b.title, "ru");
    }

    const delta =
      offerFreshnessRank(a, nowIso, config) - offerFreshnessRank(b, nowIso, config);
    if (delta !== 0) return delta;
    return a.title.localeCompare(b.title, "ru");
  };
}
