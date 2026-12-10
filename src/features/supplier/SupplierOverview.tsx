/**
 * DESIGN-SUPPLIER-01: supplier overview.
 *
 * Only the acting supplier's own aggregates — no GMV, revenue or another
 * supplier's branches. Values are synthetic demo data; an empty state is
 * honest rather than a fabricated request.
 */
import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import {
  ButtonLink,
  EmptyState,
  MoneyText,
  PageHeader,
  StatusBadge,
  StatusPill,
} from "@/components/primitives";
import { suborderGoods } from "@/features/buyer/procurementGoods";
import {
  actingSupplierId,
  assemblyRoute,
  currentRevision,
  formatObservedAt,
  offerFreshness,
  ownOffers,
  ownSuborders,
  supplierProfile,
} from "@/features/supplier/supplierData";
import { SupplierNoAccess } from "@/features/supplier/SupplierSafeStates";
import type { SupplierSuborder } from "@/domain/entities";

function needsAttention(suborder: SupplierSuborder): boolean {
  return (
    suborder.status === "awaiting_supplier" ||
    suborder.status === "change_proposed" ||
    suborder.status === "awaiting_buyer_decision"
  );
}

export function SupplierOverview(): ReactNode {
  const { state, session, membership, messages } = useApp();
  const copy = messages.supplierScreens.common;
  const overview = messages.supplierScreens.overview;
  const supplierId = actingSupplierId(membership);

  const offers = useMemo(() => ownOffers(state, supplierId), [state, supplierId]);
  const suborders = useMemo(() => ownSuborders(state, supplierId), [state, supplierId]);
  const supplier = supplierProfile(state, supplierId);

  if (supplierId === null) return <SupplierNoAccess />;

  const newRequests = suborders.filter((s) => s.status === "awaiting_supplier");
  const inProgress = suborders.filter(
    (s) =>
      s.fulfillmentStatus === "packing" || s.fulfillmentStatus === "ready_for_handover",
  );
  const stalePrices = offers.filter(
    (offer) => offerFreshness(offer, session.nowIso).price.state !== "fresh",
  );
  const attention = suborders
    .filter(needsAttention)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="stack">
      <PageHeader
        eyebrow={copy.supplierDemoEyebrow}
        title={overview.title}
        description={overview.description}
        actions={
          <ButtonLink to="/supplier/import" variant="primary">
            {messages.supplier.navImport}
          </ButtonLink>
        }
      />

      <div className="summary" role="group" aria-label={overview.summaryAria}>
        <div className={`stat ${newRequests.length > 0 ? "highlight" : ""}`}>
          <p className="eyebrow">{overview.newRequests}</p>
          <p className="value">{newRequests.length}</p>
          <p className="label">{overview.awaitingReplyDemo}</p>
        </div>
        <div className="stat">
          <p className="eyebrow">{overview.inAssembly}</p>
          <p className="value">{inProgress.length}</p>
          <p className="label">{overview.independentGroups}</p>
        </div>
        <div className="stat">
          <p className="eyebrow">{overview.needPriceUpdate}</p>
          <p className="value">{stalePrices.length}</p>
          <p className="label">{overview.notPublishedAsCurrent}</p>
        </div>
      </div>

      <div className="two-col">
        <section className="card" aria-labelledby="supplier-attention">
          <div className="between mb">
            <h2 className="card-title" id="supplier-attention">
              {overview.attentionHeading}
            </h2>
            <Link className="textlink" to="/supplier/orders">
              {overview.allRequestsLink}
            </Link>
          </div>
          {attention.length === 0 ? (
            <EmptyState message={overview.emptyAttention} />
          ) : (
            <ul className="listcard-list">
              {attention.map((suborder) => {
                const revision = currentRevision(state, suborder);
                const lines =
                  suborder.confirmedLines?.length ?? revision?.lines.length ?? 0;
                const goods = suborderGoods(suborder, state.revisions);
                return (
                  <li key={suborder.id} className="listcard">
                    <div className="grow">
                      <strong>{suborder.id}</strong>
                      <p className="muted small">
                        {formatObservedAt(suborder.createdAt, messages)} · {lines}{" "}
                        {lines === 1 ? copy.lineSingular : copy.linePlural} ·{" "}
                        {goods ? <MoneyText value={goods} /> : copy.amountUndefined}
                      </p>
                    </div>
                    <StatusPill
                      label={
                        suborder.status === "awaiting_supplier"
                          ? overview.statusNew
                          : overview.statusAwaitingBuyer
                      }
                      tone={suborder.status === "awaiting_supplier" ? "info" : "warn"}
                    />
                    <Link
                      className="btn btn-ghost"
                      to={assemblyRoute(suborder) ?? `/supplier/orders/${suborder.id}`}
                    >
                      {assemblyRoute(suborder)
                        ? messages.supplierScreens.orders.actionAssembly
                        : messages.supplierScreens.orders.actionReview}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="stack">
          <section className="card" aria-labelledby="supplier-catalog-summary">
            <div className="between">
              <h2 className="card-title" id="supplier-catalog-summary">
                {overview.catalogHeading}
              </h2>
              <StatusBadge label={copy.draftDemo} tone="demo" />
            </div>
            <div className="costrow mt16">
              <span>{overview.offersInDemo}</span>
              <strong>{offers.length}</strong>
            </div>
            <div className="costrow">
              <span>{overview.withStalePrice}</span>
              <StatusBadge
                label={String(stalePrices.length)}
                tone={stalePrices.length > 0 ? "warning" : "neutral"}
              />
            </div>
            <Link className="textlink" to="/supplier/catalog">
              {overview.checkOffersLink}
            </Link>
          </section>

          <section className="card soft" aria-labelledby="supplier-profile-summary">
            <h2 className="card-title" id="supplier-profile-summary">
              {overview.profileHeading}
            </h2>
            <p className="small muted mt16">{overview.profileQualityNote}</p>
            <p className="mt16">
              <StatusBadge label={copy.unverifiedDraft} tone="warning" />
            </p>
            <p className="muted small mt8">
              {supplier?.displayName ?? overview.demoSupplier} ·{" "}
              {overview.storefrontNotPublished}
            </p>
            <Link className="textlink" to="/supplier/profile">
              {overview.openProfileLink}
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
