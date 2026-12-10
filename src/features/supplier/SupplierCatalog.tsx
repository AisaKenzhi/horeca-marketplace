/**
 * DESIGN-SUPPLIER-01: own catalog.
 *
 * Price, availability and publication are separate states. The demo storefront
 * is never presented as published. Adding a row is supported through CSV
 * import; a separate "new offer" form is not connected, and the screen says so
 * instead of showing a dead primary action.
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import {
  ButtonLink,
  DataTable,
  EmptyState,
  Field,
  MoneyText,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import { Icon } from "@/components/icons";
import { availabilityLabel, describePackaging } from "@/components/format";
import type { Messages } from "@/app/i18n";
import { canEditSupplierCatalog } from "@/domain/authorization";
import type {
  AvailabilityStatus,
  FreshnessState,
  TimestampedValue,
} from "@/domain/freshness";
import {
  actingSupplierId,
  formatObservedAt,
  offerFreshness,
  ownOffers,
} from "@/features/supplier/supplierData";
import { SupplierNoAccess } from "@/features/supplier/SupplierSafeStates";

function freshnessLabel(
  state: "fresh" | "stale" | "unknown",
  messages: Messages,
): string {
  if (state === "fresh") return messages.supplierScreens.catalog.priceFresh;
  if (state === "stale") return messages.supplierScreens.catalog.priceStale;
  return messages.supplierScreens.common.updatedUnknown;
}

/**
 * Availability is an observation, so a stale or unknown value is never
 * printed as if it were current: the screen says what it was and that it
 * needs checking.
 */
function availabilityText(
  state: FreshnessState,
  availability: TimestampedValue<AvailabilityStatus>,
  messages: Messages,
): string {
  const copy = messages.supplierScreens.catalog;
  const label = availabilityLabel(availability, messages);
  if (state === "unknown") return copy.availabilityUnconfirmed;
  if (state === "stale") return `${copy.availabilityStalePrefix}${label}»`;
  return label;
}

function availabilityFreshnessLabel(state: FreshnessState, messages: Messages): string {
  if (state === "fresh") return messages.supplierScreens.catalog.availabilityFresh;
  if (state === "stale") return messages.supplierScreens.catalog.availabilityStale;
  return messages.supplierScreens.catalog.availabilityUnknown;
}

export function SupplierCatalog(): ReactNode {
  const { state, session, membership, messages } = useApp();
  const copy = messages.supplierScreens.common;
  const catalog = messages.supplierScreens.catalog;
  const supplierId = actingSupplierId(membership);
  const [query, setQuery] = useState("");

  const offers = useMemo(() => ownOffers(state, supplierId), [state, supplierId]);

  if (supplierId === null) return <SupplierNoAccess />;

  const canEdit = canEditSupplierCatalog(membership, supplierId);
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? offers.filter(
        (offer) =>
          offer.title.toLowerCase().includes(needle) ||
          offer.supplierSku.toLowerCase().includes(needle),
      )
    : offers;

  return (
    <div className="stack">
      <PageHeader
        title={copy.myCatalog}
        description={catalog.description}
        actions={
          <ButtonLink to="/supplier/import" variant="primary">
            {messages.supplier.navImport} CSV
          </ButtonLink>
        }
      />

      <Notice tone="info">{catalog.notice}</Notice>

      <div className="catalog-filters" role="search">
        <div className="catalog-search">
          <Icon name="search" size={18} />
          <Field
            htmlFor="supplier-catalog-search"
            label={catalog.searchLabel}
            hideLabel
            className="search-field"
          >
            <input
              id="supplier-catalog-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={catalog.searchPlaceholder}
            />
          </Field>
        </div>
      </div>

      {offers.length === 0 ? (
        <section className="card">
          <EmptyState
            message={catalog.emptyCatalog}
            action={
              <Link className="btn btn-primary" to="/supplier/import">
                {catalog.goToImport}
              </Link>
            }
          />
        </section>
      ) : visible.length === 0 ? (
        <section className="card">
          <EmptyState message={catalog.emptySearch} />
        </section>
      ) : (
        <DataTable label={catalog.tableLabel}>
          <thead>
            <tr>
              <th scope="col">{catalog.colOffer}</th>
              <th scope="col">{catalog.colPricePack}</th>
              <th scope="col">{catalog.colAvailabilityUpdated}</th>
              <th scope="col">{catalog.colPublication}</th>
              <th scope="col">{catalog.colAction}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((offer) => {
              const freshness = offerFreshness(offer, session.nowIso);
              const price = offer.pricePerSellUnit.value;
              return (
                <tr key={offer.id}>
                  <td data-label={catalog.colOffer}>
                    <strong>{offer.title}</strong>
                    <span className="sub">
                      SKU {offer.supplierSku} · {describePackaging(offer, messages)}
                    </span>
                    <span className="sub">
                      {catalog.minPrefix}
                      {offer.packaging.moq}
                      {catalog.stepInfix}
                      {offer.packaging.orderStep}
                    </span>
                  </td>
                  <td data-label={catalog.colPricePack}>
                    <MoneyText value={price} />
                    <span className="sub">
                      {price
                        ? formatObservedAt(offer.pricePerSellUnit.observedAt, messages)
                        : "—"}{" "}
                      · {freshnessLabel(freshness.price.state, messages)}
                    </span>
                  </td>
                  <td data-label={catalog.colAvailabilityUpdated}>
                    {availabilityText(
                      freshness.availability.state,
                      offer.availability,
                      messages,
                    )}
                    <span className="sub">
                      {formatObservedAt(offer.availability.observedAt, messages)} ·{" "}
                      {availabilityFreshnessLabel(freshness.availability.state, messages)}
                    </span>
                  </td>
                  <td data-label={catalog.colPublication}>
                    <StatusBadge label={copy.draftDemo} tone="demo" />
                  </td>
                  <td data-label={catalog.colAction}>
                    {canEdit ? (
                      <Link
                        className="btn btn-ghost"
                        to={`/supplier/catalog/${offer.id}`}
                      >
                        {catalog.edit}
                      </Link>
                    ) : (
                      <span className="muted small">{catalog.readOnly}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}
