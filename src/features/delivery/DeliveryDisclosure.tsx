/**
 * FUL-01 local slice — an honest delivery boundary for demo screens.
 *
 * Zones, fees, days and windows in this prototype are SUPPLIER DECLARATIONS
 * carried by existing fields. They are rendered as declarations only. A chosen
 * buyer location is checked with the existing `zoneCoverage` rule, and the
 * result is never presented as a confirmed delivery or a real tariff. Missing
 * data is shown as unknown — never as "delivery available" or "free".
 *
 * No new backend contract, no tariff rule and no order/payment promise is
 * introduced here. The UI is not a security boundary: submission is still
 * re-checked in the repository with the same `computeSuborderGroup` rule.
 */
import type { ReactNode } from "react";
import { useApp } from "@/app/store";
import { MoneyText } from "@/components/primitives";
import { zoneCoverage } from "@/domain/cart";
import type { SupplierProfile } from "@/domain/entities";

export type DeliveryDisclosureContext = "catalog" | "basket" | "review" | "profile";

export interface DeliveryDisclosureProps {
  readonly supplier: SupplierProfile;
  /** Delivery zone of the selected buyer location; null when none is selected. */
  readonly selectedZone?: string | null;
  readonly context: DeliveryDisclosureContext;
  /**
   * The basket already renders the fee/total rows in its conditions list.
   * Hide the fee here so the same state is not shown twice on that screen.
   */
  readonly showFee?: boolean;
}

export function DeliveryDisclosure({
  supplier,
  selectedZone = null,
  context,
  showFee = true,
}: DeliveryDisclosureProps): ReactNode {
  const { messages } = useApp();
  const m = messages.delivery;
  const coverage = zoneCoverage(supplier, selectedZone);
  const zoneUnknown = supplier.deliveryZones.length === 0;
  const feeUnknown = supplier.deliveryFee === null;
  const locationChosen = selectedZone !== null && selectedZone.length > 0;
  const isProfile = context === "profile";
  const isCatalog = context === "catalog";

  return (
    <div className="delivery-disclosure" role="group" aria-label={m.ariaLabel}>
      <dl className="conditions delivery-grid">
        <div>
          <dt>{m.zoneLabel}</dt>
          <dd>
            {zoneUnknown ? (
              <span className="warn small">{m.zoneUnknown}</span>
            ) : (
              <>
                <span>{supplier.deliveryZones.join(", ")}</span>
                <span className="muted small"> · {m.supplierDeclaration}</span>
              </>
            )}
          </dd>
        </div>
        {showFee ? (
          <div>
            <dt>{m.feeLabel}</dt>
            <dd>
              {feeUnknown ? (
                <span className="warn small">{m.feeUnknown}</span>
              ) : (
                <>
                  <MoneyText value={supplier.deliveryFee} />
                  <span className="muted small"> · {m.supplierDeclaration}</span>
                  {supplier.freeDeliveryThreshold ? (
                    <span className="muted small">
                      {" "}
                      · {m.freeFrom}:{" "}
                      <MoneyText value={supplier.freeDeliveryThreshold} />
                    </span>
                  ) : null}
                </>
              )}
            </dd>
          </div>
        ) : null}
        {!isProfile && locationChosen ? (
          <div>
            <dt>{m.coverageLabel}</dt>
            <dd>
              {coverage.state === "covered" ? (
                <span className="small">
                  {m.zoneMatch} ({selectedZone})
                </span>
              ) : coverage.state === "not_covered" ? (
                <span className="warn small">
                  {m.zoneNotCovered} ({selectedZone})
                </span>
              ) : (
                <span className="warn small">{m.zoneUnknownSelected}</span>
              )}
            </dd>
          </div>
        ) : null}
      </dl>
      <p className="muted small">
        {isProfile ? m.profileNote : isCatalog ? m.catalogNote : m.declarationNote}
      </p>
      {context === "review" ? (
        <p className="muted small">{m.reviewNote}</p>
      ) : null}
    </div>
  );
}
