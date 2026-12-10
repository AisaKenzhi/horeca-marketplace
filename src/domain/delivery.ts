/**
 * Pure, local-only delivery/zone evaluation for one supplier group.
 *
 * This module is deliberately not a tariff engine: zones and fees are
 * observations supplied by the caller, and nothing here books, reserves or
 * contacts a carrier. An unstated zone or an unstated fee is a BLOCKER, never
 * an implied "covered" or "free" result.
 *
 * Coverage is resolved only against a selected location that belongs to the
 * acting membership's organisation. Locations of other tenants are ignored as
 * indistinguishable from missing ones, and no foreign id is echoed to callers.
 */

import { validationError } from "./errors";
import { isNegativeMoney, zero, type Money } from "./money";

/** Minimal location shape needed for zone coverage. */
export interface DeliveryLocation {
  readonly id: string;
  /** Organisation that owns the location; never inferred from the array order. */
  readonly orgId: string;
  /** Declared zone key, or null/undefined when the zone is unknown. */
  readonly deliveryZone: string | null | undefined;
}

/** Minimal supplier delivery terms; all fields are declared observations. */
export interface SupplierDeliveryTerms {
  /** Declared zone keys. An empty list means coverage is unknown, not global. */
  readonly deliveryZones: readonly string[];
  /** Known fee, or null when the fee is genuinely unknown. */
  readonly deliveryFee: Money | null;
  /** Known free-delivery threshold, or null when no waiver is confirmed. */
  readonly freeDeliveryThreshold: Money | null;
}

export interface DeliveryEvaluationInput {
  /** Org id from the acting membership; the only org whose locations are used. */
  readonly actingOrgId: string;
  /** Locations visible to the caller. Foreign rows are ignored, never trusted. */
  readonly locations: readonly DeliveryLocation[];
  /** Selected location id; must belong to `actingOrgId`. */
  readonly selectedLocationId: string | null | undefined;
  readonly supplier: SupplierDeliveryTerms;
  /** Merchandise subtotal for this supplier group only. */
  readonly subtotal: Money;
}

export type CoverageUnknownReason =
  | "no_selected_location"
  | "location_not_in_acting_org"
  | "zone_not_stated"
  | "supplier_zones_not_stated";

export type DeliveryCoverage =
  | { readonly state: "covered" }
  | { readonly state: "not_covered" }
  | { readonly state: "unknown"; readonly reason: CoverageUnknownReason };

export interface DeliveryEvaluation {
  readonly coverage: DeliveryCoverage;
  /** Known fee; null means unknown. Never silently replaced with zero. */
  readonly fee: Money | null;
  /** True only when a known, positive threshold was actually met. */
  readonly feeWaivedByThreshold: boolean;
  /** Safe, user-facing reasons why this group cannot be submitted as ready. */
  readonly blockers: readonly string[];
  readonly ready: boolean;
}

function resolveLocation(input: DeliveryEvaluationInput): DeliveryLocation | null {
  const id = input.selectedLocationId?.trim() ?? "";
  if (id.length === 0) return null;
  // No fallback to locations[0]: the org is taken from the acting membership.
  return (
    input.locations.find(
      (location) => location.id === id && location.orgId === input.actingOrgId,
    ) ?? null
  );
}

function evaluateCoverage(
  location: DeliveryLocation | null,
  hasSelection: boolean,
  supplier: SupplierDeliveryTerms,
): DeliveryCoverage {
  if (location === null) {
    return {
      state: "unknown",
      reason: hasSelection ? "location_not_in_acting_org" : "no_selected_location",
    };
  }
  const zone = location.deliveryZone?.trim() ?? "";
  if (zone.length === 0) {
    return { state: "unknown", reason: "zone_not_stated" };
  }
  if (supplier.deliveryZones.length === 0) {
    return { state: "unknown", reason: "supplier_zones_not_stated" };
  }
  return supplier.deliveryZones.includes(zone)
    ? { state: "covered" }
    : { state: "not_covered" };
}

/**
 * Evaluate zone coverage and delivery cost for a supplier group.
 * Throws a typed validation error only for internally inconsistent money
 * inputs (currency mismatch or a negative fee/threshold).
 */
export function evaluateDelivery(input: DeliveryEvaluationInput): DeliveryEvaluation {
  const { supplier, subtotal } = input;
  const fee = supplier.deliveryFee;
  const threshold = supplier.freeDeliveryThreshold;

  if (fee !== null && fee.currency !== subtotal.currency) {
    throw validationError("Валюта доставки и суммы позиций не совпадает.");
  }
  if (threshold !== null && threshold.currency !== subtotal.currency) {
    throw validationError("Валюта порога доставки и суммы позиций не совпадает.");
  }
  if (
    (fee !== null && isNegativeMoney(fee)) ||
    (threshold !== null && isNegativeMoney(threshold))
  ) {
    throw validationError("Стоимость доставки не может быть отрицательной.");
  }

  const hasSelection = (input.selectedLocationId?.trim() ?? "").length > 0;
  const location = resolveLocation(input);
  const coverage = evaluateCoverage(location, hasSelection, supplier);
  const blockers: string[] = [];

  switch (coverage.state) {
    case "covered":
      break;
    case "not_covered":
      blockers.push("Поставщик не доставляет в выбранную зону.");
      break;
    case "unknown":
      blockers.push(
        coverage.reason === "location_not_in_acting_org"
          ? "Выбранная точка доставки недоступна в вашей организации."
          : coverage.reason === "no_selected_location"
            ? "Не выбрана точка доставки."
            : coverage.reason === "zone_not_stated"
              ? "Зона выбранной точки доставки не указана — покрытие не подтверждено."
              : "Поставщик не указал зоны доставки — покрытие не подтверждено.",
      );
      break;
  }

  let knownFee: Money | null = null;
  let waived = false;
  if (fee === null) {
    blockers.push("Стоимость доставки не указана — итог не подтверждён.");
  } else {
    waived =
      threshold !== null && threshold.amount > 0 && subtotal.amount >= threshold.amount;
    knownFee = waived ? zero(fee.currency) : fee;
  }

  return {
    coverage,
    fee: knownFee,
    feeWaivedByThreshold: waived,
    blockers,
    ready: blockers.length === 0,
  };
}
