/**
 * LOC-02: localized rendering of a cart blocker.
 *
 * `computeCart` returns stable blocker codes plus their parameters; the Russian
 * prose it keeps for internal logs and the account path is never shown on the
 * localized buyer screens. This module owns the mapping to the active catalogue
 * so the basket and the review summary cannot drift apart.
 *
 * Money is deliberately formatted through the shared `formatMoney` (KZT,
 * `ru-KZ` grouping), exactly like `MoneyText` renders every other amount on the
 * same screen. Reformatting only the blocker amount per UI language would show
 * the same KZT value in two different formats side by side; a locale-aware
 * money format is a separate, cross-cutting change.
 */
import type { Messages } from "@/app/i18n";
import type { CartBlocker } from "@/domain/cart";
import type { AvailabilityStatus } from "@/domain/freshness";
import { formatMoney } from "@/domain/money";

function availabilityLabel(availability: AvailabilityStatus, messages: Messages): string {
  const labels = messages.format.availability;
  switch (availability) {
    case "in_stock":
      return labels.inStock;
    case "low_stock":
      return labels.lowStock;
    case "out_of_stock":
      return labels.outOfStock;
    case "on_request":
      return labels.onRequest;
  }
}

export function describeCartBlocker(blocker: CartBlocker, messages: Messages): string {
  const m = messages.basket;
  switch (blocker.code) {
    case "quantity_not_positive_integer":
      return m.blockerQuantityNotPositive;
    case "quantity_below_moq":
      return m.blockerBelowMoq.replace("{moq}", String(blocker.moq));
    case "quantity_not_step_multiple":
      return m.blockerStepMultiple.replace("{step}", String(blocker.step));
    case "archived":
      return m.blockerArchived;
    case "price_unknown":
      return m.blockerPriceUnknown;
    case "price_stale":
      return m.blockerPriceStale.replace("{price}", formatMoney(blocker.lastKnown));
    case "price_changed":
      return m.blockerPriceChanged;
    case "availability_unknown":
      return m.blockerAvailabilityUnknown;
    case "availability_stale":
      return m.blockerAvailabilityStale;
    case "availability_freshness_unknown":
      return m.blockerAvailabilityFreshnessUnknown;
    case "availability_not_in_stock":
      return m.blockerAvailabilityNotInStock.replace(
        "{availability}",
        availabilityLabel(blocker.availability, messages),
      );
    case "minimum_not_met":
      return m.blockerMinimumNotMet.replace("{amount}", formatMoney(blocker.missing));
    case "zone_not_covered":
      return m.blockerZoneNotCovered.replace("{zone}", blocker.zone);
    case "zone_unknown":
      return m.blockerZoneUnknown;
  }
}
