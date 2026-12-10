/**
 * DESIGN-SUPPLIER-01: edit one own offer.
 *
 * Only price and availability are writable in the local demo. Publication and
 * the rest of the packaging terms are shown read-only with an explicit reason;
 * no dead "publish" CTA is offered. The stored price stays an integer amount in
 * KZT and MOQ/step remain separate from the pack coefficient.
 */
import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useApp } from "@/app/store";
import {
  Button,
  MoneyText,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import { availabilityLabel, describePackaging } from "@/components/format";
import { toSafeError, validationError } from "@/domain/errors";
import { canEditSupplierCatalog } from "@/domain/authorization";
import type { AvailabilityStatus } from "@/domain/freshness";
import { baseUnitsPerSellUnit, unitPrice } from "@/domain/packaging";
import { formatMoney, money } from "@/domain/money";
import {
  actingSupplierId,
  findOwnOffer,
  formatObservedAt,
  offerFreshness,
} from "@/features/supplier/supplierData";
import {
  SupplierNoAccess,
  SupplierRecordNotFound,
} from "@/features/supplier/SupplierSafeStates";

export function SupplierOfferEdit(): ReactNode {
  const { offerId } = useParams();
  const { state, repo, session, membership, messages } = useApp();
  const copy = messages.supplierScreens.common;
  const edit = messages.supplierScreens.offerEdit;
  const supplierId = actingSupplierId(membership);
  const offer = findOwnOffer(state, supplierId, offerId);
  const [price, setPrice] = useState<string>(() =>
    offer?.pricePerSellUnit.value ? String(offer.pricePerSellUnit.value.amount) : "",
  );
  const [availability, setAvailability] = useState<AvailabilityStatus | "">(
    offer?.availability.value ?? "",
  );
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (supplierId === null) return <SupplierNoAccess />;
  if (!offer) return <SupplierRecordNotFound backTo="/supplier/catalog" />;
  const activeOffer = offer;

  const canEdit = canEditSupplierCatalog(membership, supplierId);
  const product = state.products.find((item) => item.id === activeOffer.productId);
  const freshness = offerFreshness(activeOffer, session.nowIso);
  const baseUnits = baseUnitsPerSellUnit(activeOffer.packaging.sellUnit);
  const perUnit = activeOffer.pricePerSellUnit.value
    ? unitPrice(activeOffer.pricePerSellUnit.value.amount, activeOffer.packaging.sellUnit)
    : null;

  function savePrice(): void {
    setError(null);
    setMessage(null);
    try {
      const amount = Number(price);
      if (!Number.isInteger(amount) || amount <= 0) {
        throw validationError(edit.priceValidation);
      }
      repo.updateOfferPrice(session, activeOffer.id, amount, activeOffer.version);
      setMessage(edit.priceUpdated);
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  function saveAvailability(): void {
    setError(null);
    setMessage(null);
    try {
      repo.updateOfferAvailability(
        session,
        activeOffer.id,
        availability === "" ? null : availability,
        activeOffer.version,
      );
      setMessage(edit.availabilityUpdated);
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow={copy.myCatalog}
        title={`${edit.titlePrefix}${offer.supplierSku}`}
        description={edit.description}
        actions={
          <Link className="btn btn-ghost" to="/supplier/catalog">
            {copy.myCatalog}
          </Link>
        }
      />

      {message ? <Notice tone="success">{message}</Notice> : null}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="two-col">
        <section className="card" aria-labelledby="supplier-offer-main">
          <h2 className="card-title" id="supplier-offer-main">
            {edit.mainHeading}
          </h2>
          {!canEdit ? <Notice tone="warn">{edit.noEditRole}</Notice> : null}
          <div className="formgrid mt16">
            <label className="field">
              <span>{edit.productNameLabel}</span>
              <input value={offer.title} readOnly disabled />
            </label>
            <label className="field">
              <span>SKU</span>
              <input value={offer.supplierSku} readOnly disabled />
            </label>
            <label className="field">
              <span>{edit.categoryLabel}</span>
              <input value={product?.category ?? "—"} readOnly disabled />
            </label>
            <label className="field">
              <span>{edit.sellUnitLabel}</span>
              <input value={offer.packaging.sellUnit.label} readOnly disabled />
            </label>
            <label className="field">
              <span>{edit.coefficientLabel}</span>
              <input
                value={`${baseUnits} ${messages.format.units[offer.packaging.sellUnit.packSize.baseUnit]}`}
                readOnly
                disabled
              />
              <small>{edit.coefficientHint}</small>
            </label>
            <label className="field">
              <span>{edit.pricePackLabel}</span>
              <input
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                disabled={!canEdit}
              />
            </label>
            <label className="field">
              <span>
                {edit.pricePerPrefix}
                {messages.format.units[offer.packaging.sellUnit.packSize.baseUnit]}
              </span>
              <input
                value={
                  perUnit?.comparable
                    ? `${formatMoney(money(perUnit.perBaseUnitMinor))}${
                        perUnit.exactlyDivisible ? "" : edit.roundedSuffix
                      }`
                    : edit.exactConversionUnavailable
                }
                readOnly
                disabled
              />
              <small>{edit.conversionHint}</small>
            </label>
            <label className="field">
              <span>{edit.minimumLabel}</span>
              <input value={offer.packaging.moq} readOnly disabled />
            </label>
            <label className="field">
              <span>{edit.stepLabel}</span>
              <input value={offer.packaging.orderStep} readOnly disabled />
            </label>
            <label className="field">
              <span>{edit.availabilityLabel}</span>
              <select
                value={availability}
                onChange={(e) =>
                  setAvailability(e.target.value as AvailabilityStatus | "")
                }
                disabled={!canEdit}
              >
                <option value="">{edit.availabilityNotSpecified}</option>
                <option value="in_stock">{edit.inStock}</option>
                <option value="low_stock">{edit.lowStock}</option>
                <option value="out_of_stock">{edit.outOfStock}</option>
                <option value="on_request">{edit.onRequest}</option>
              </select>
              <small>{availabilityLabel(offer.availability, messages)}</small>
            </label>
            <label className="field">
              <span>{edit.priceValidUntilLabel}</span>
              <input
                value={offer.priceValidUntil ?? copy.notSpecifiedNeutral}
                readOnly
                disabled
              />
            </label>
          </div>

          {canEdit ? (
            <div className="action-row mt">
              <Button variant="primary" onClick={savePrice}>
                {edit.savePrice}
              </Button>
              <Button variant="outline" onClick={saveAvailability}>
                {edit.saveAvailability}
              </Button>
            </div>
          ) : null}

          <Notice tone="info">{edit.publicationNotice}</Notice>
        </section>

        <aside className="stack">
          <section className="card" aria-labelledby="supplier-offer-preview">
            <h2 className="card-title" id="supplier-offer-preview">
              {edit.previewHeading}
            </h2>
            <p className="mt16">
              <StatusBadge label={copy.draftDemo} tone="demo" />
            </p>
            <div className="costrow mt16">
              <span>{edit.price}</span>
              <strong>
                <MoneyText value={offer.pricePerSellUnit.value} />
              </strong>
            </div>
            <div className="costrow">
              <span>{edit.availability}</span>
              <span>{availabilityLabel(offer.availability, messages)}</span>
            </div>
            <p className="muted small mt16">{describePackaging(offer, messages)}</p>
            <p className="muted small">
              {edit.priceUpdatedPrefix}
              {formatObservedAt(offer.pricePerSellUnit.observedAt, messages)} ·{" "}
              {freshness.price.state === "fresh"
                ? edit.statusFresh
                : freshness.price.state === "stale"
                  ? edit.statusStale
                  : edit.statusUnknown}
            </p>
            <p className="muted small">
              {edit.availabilityUpdatedPrefix}
              {formatObservedAt(offer.availability.observedAt, messages)}
            </p>
          </section>
          <Notice tone="info">{edit.profileQualityNotice}</Notice>
        </aside>
      </div>
    </div>
  );
}
