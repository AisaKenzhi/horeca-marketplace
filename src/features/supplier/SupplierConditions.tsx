/**
 * DESIGN-SUPPLIER-01: conditions and zones.
 *
 * Minimum, free-delivery threshold, tariff, response window and zones are
 * independent. Unknown values stay unknown ("Не определено"), never 0 ₸.
 * Editing supplier-wide conditions is not connected in the local demo, so the
 * screen shows the current synthetic values read-only with an explicit reason.
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import {
  EmptyState,
  MoneyText,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import {
  actingSupplierId,
  ownOffers,
  supplierProfile,
} from "@/features/supplier/supplierData";
import { SupplierNoAccess } from "@/features/supplier/SupplierSafeStates";

export function SupplierConditions(): ReactNode {
  const { state, membership, messages } = useApp();
  const copy = messages.supplierScreens.common;
  const conditions = messages.supplierScreens.conditions;
  const supplierId = actingSupplierId(membership);

  if (supplierId === null) return <SupplierNoAccess />;

  const supplier = supplierProfile(state, supplierId);
  const offers = ownOffers(state, supplierId);

  if (!supplier) {
    return (
      <div className="stack">
        <PageHeader title={conditions.title} />
        <section className="card">
          <EmptyState message={conditions.emptyProfile} />
        </section>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        title={conditions.title}
        description={conditions.description}
        actions={
          <Link className="btn btn-ghost" to="/supplier/catalog">
            {copy.myCatalog}
          </Link>
        }
      />

      <Notice tone="info">{conditions.notice}</Notice>

      <div className="two-even">
        <section className="card" aria-labelledby="supplier-conditions-heading">
          <h2 className="card-title" id="supplier-conditions-heading">
            {conditions.groupHeading}
          </h2>
          <div className="formgrid mt16">
            <label className="field">
              <span>{conditions.minimumLabel}</span>
              <input value={supplier.minimumOrderValue.amount} readOnly disabled />
              <small>{conditions.minimumHint}</small>
            </label>
            <label className="field">
              <span>{conditions.freeDeliveryLabel}</span>
              <input
                value={
                  supplier.freeDeliveryThreshold
                    ? `${supplier.freeDeliveryThreshold.amount} ₸`
                    : copy.notDefinedM
                }
                readOnly
                disabled
              />
              <small>{conditions.freeDeliveryHint}</small>
            </label>
            <label className="field">
              <span>{conditions.deliveryFeeLabel}</span>
              <input
                value={
                  supplier.deliveryFee
                    ? `${supplier.deliveryFee.amount} ₸`
                    : copy.notDefinedF
                }
                readOnly
                disabled
              />
              <small>{conditions.deliveryFeeHint}</small>
            </label>
            <label className="field">
              <span>{conditions.responseWindowLabel}</span>
              <input value={copy.notSet} readOnly disabled />
              <small>{conditions.responseWindowHint}</small>
            </label>
            <label className="field">
              <span>{conditions.deliveryDaysLabel}</span>
              <input
                value={supplier.deliveryDaysDemo.join(", ") || copy.notListed}
                readOnly
                disabled
              />
            </label>
            <label className="field">
              <span>{conditions.deliveryWindowsLabel}</span>
              <input
                value={supplier.deliveryWindowsDemo.join(", ") || copy.notListed}
                readOnly
                disabled
              />
            </label>
          </div>
          <div className="costrow mt16">
            <span>{conditions.offersInCatalog}</span>
            <strong>{offers.length}</strong>
          </div>
          <p className="muted small mt16">{conditions.notEditableNote}</p>
        </section>

        <section className="card" aria-labelledby="supplier-zones-heading">
          <div className="between">
            <h2 className="card-title" id="supplier-zones-heading">
              {conditions.zonesHeading}
            </h2>
            <StatusBadge label={conditions.examplesOnly} tone="demo" />
          </div>
          {supplier.deliveryZones.length === 0 ? (
            <EmptyState message={conditions.emptyZones} />
          ) : (
            <ul className="listcard-list mt16">
              {supplier.deliveryZones.map((zone) => (
                <li className="listcard" key={zone}>
                  <div className="grow">
                    <h3 className="listcard-title">{zone}</h3>
                    <p className="muted small">{conditions.coverageDemo}</p>
                  </div>
                  <StatusBadge label={conditions.declared} tone="info" />
                </li>
              ))}
            </ul>
          )}
          <p className="muted small mt16">{conditions.coverageNote}</p>
          <div className="costrow">
            <span>{conditions.cityCoverage}</span>
            <span>{supplier.coverageDemo}</span>
          </div>
        </section>
      </div>

      <section className="card">
        <h2 className="card-title">{conditions.thresholdHeading}</h2>
        <div className="costrow mt16">
          <span>{conditions.groupMinimum}</span>
          <MoneyText value={supplier.minimumOrderValue} />
        </div>
        <div className="costrow">
          <span>{conditions.freeDeliveryFrom}</span>
          <MoneyText value={supplier.freeDeliveryThreshold} />
        </div>
        <div className="costrow">
          <span>{conditions.deliveryTariff}</span>
          <MoneyText value={supplier.deliveryFee} />
        </div>
      </section>
    </div>
  );
}
