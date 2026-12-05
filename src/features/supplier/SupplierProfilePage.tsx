/**
 * DESIGN-SUPPLIER-01: supplier profile.
 *
 * Profile review is separate from catalog publication and from product quality.
 * The demo storefront is an unreviewed draft, so no "verified" badge is shown.
 * Contact and tax data are deliberately not collected in the prototype.
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import { EmptyState, Notice, PageHeader, StatusBadge } from "@/components/primitives";
import {
  actingSupplierId,
  ownOffers,
  supplierProfile,
} from "@/features/supplier/supplierData";
import { SupplierNoAccess } from "@/features/supplier/SupplierSafeStates";

export function SupplierProfilePage(): ReactNode {
  const { state, membership, messages } = useApp();
  const copy = messages.supplierScreens.common;
  const profile = messages.supplierScreens.profile;
  const supplierId = actingSupplierId(membership);

  if (supplierId === null) return <SupplierNoAccess />;

  const supplier = supplierProfile(state, supplierId);
  const offers = ownOffers(state, supplierId);
  const categories = [
    ...new Set(
      offers.flatMap((offer) => {
        const product = state.products.find((item) => item.id === offer.productId);
        return product ? [product.category] : [];
      }),
    ),
  ];

  if (!supplier) {
    return (
      <div className="stack">
        <PageHeader title={profile.title} />
        <section className="card">
          <EmptyState message={profile.emptyProfile} />
        </section>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow={copy.cabinetEyebrow}
        title={profile.title}
        description={profile.description}
        actions={<StatusBadge label={copy.unverifiedDraft} tone="warning" />}
      />

      <Notice tone="demo">{messages.supplier.draftStorefront}</Notice>

      <div className="two-col">
        <section className="card" aria-labelledby="supplier-public-profile">
          <h2 className="card-title" id="supplier-public-profile">
            {profile.publicDataHeading}
          </h2>
          <div className="formgrid mt16">
            <label className="field">
              <span>{profile.nameLabel}</span>
              <input value={supplier.displayName} readOnly disabled />
            </label>
            <label className="field">
              <span>{profile.cityCoverageLabel}</span>
              <input value={supplier.coverageDemo} readOnly disabled />
            </label>
            <label className="field">
              <span>{profile.categoriesLabel}</span>
              <input value={categories.join(", ") || copy.notListed} readOnly disabled />
            </label>
            <label className="field">
              <span>{profile.contactLabel}</span>
              <input value={profile.contactNotCollected} readOnly disabled />
              <small>{profile.contactHint}</small>
            </label>
            <label className="field full">
              <span>{profile.descriptionLabel}</span>
              <textarea value={profile.descriptionSample} readOnly disabled rows={3} />
            </label>
          </div>
          <p className="muted small mt16">{profile.editingNote}</p>
        </section>

        <aside className="stack">
          <section className="card" aria-labelledby="supplier-review-progress">
            <h2 className="card-title" id="supplier-review-progress">
              {profile.reviewHeading}
            </h2>
            <ul className="list-simple mt16">
              <li>
                <strong>{profile.dataFilled}</strong>
                <span className="muted small">{profile.syntheticProfile}</span>
              </li>
              <li>
                <strong>{profile.operatorReview}</strong>
                <span className="muted small">{profile.notPerformedInDemo}</span>
              </li>
              <li>
                <strong>{profile.decision}</strong>
                <span className="muted small">{profile.noDecisionYet}</span>
              </li>
            </ul>
            <Notice tone="info">{profile.reviewNotice}</Notice>
          </section>

          <section className="card">
            <h2 className="card-title">{profile.nextHeading}</h2>
            <p className="muted small mt16">{profile.nextNote}</p>
            <Link className="textlink" to="/supplier/catalog">
              {profile.openCatalogLink}
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
