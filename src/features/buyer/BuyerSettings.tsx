import { useState, type ReactNode } from "react";
import { useApp } from "@/app/store";
import { Button, EmptyState, Field, Notice, PageHeader } from "@/components/primitives";
import { Icon } from "@/components/icons";
import { canManageBasket, isBuyerSide } from "@/domain/authorization";
import { toSafeError } from "@/domain/errors";
import { OrgTabs } from "@/features/buyer/OrgTabs";

export function BuyerSettings(): ReactNode {
  const { state, repo, session, membership, messages } = useApp();
  const m = messages.settings;
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isBuyerSide(membership)) {
    return <Notice tone="info">{m.buyerOnly}</Notice>;
  }

  const organization = state.organizations.find((o) => o.id === membership.orgId);
  // Tenant scoped: only the acting membership's own organisation. Never "the
  // first location" and never another org's address.
  const locations = repo.locationsForOrg(membership.orgId);
  const selected = repo.getBasketLocation(session);
  const canChange = canManageBasket(membership, membership.orgId);

  function chooseLocation(locationId: string): void {
    setStatus(null);
    setError(null);
    try {
      repo.setBasketLocation(session, locationId);
      setStatus(m.selectedStatus);
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  return (
    <div className="stack">
      <PageHeader eyebrow={m.eyebrow} title={m.title} description={m.lead} />
      <OrgTabs active="org" />

      <div className="two-even">
        <section className="card" aria-labelledby="org-data-heading">
          <h2 id="org-data-heading" className="card-title">
            {m.orgHeading}
          </h2>
          <div className="formgrid">
            <Field htmlFor="org-name" label={m.nameLabel} className="full">
              <input
                id="org-name"
                value={organization?.name ?? m.notStated}
                disabled
                readOnly
              />
            </Field>
            <Field htmlFor="org-city" label={m.cityLabel}>
              <input id="org-city" value={m.notStated} disabled readOnly />
            </Field>
            <Field htmlFor="org-type" label={m.typeLabel}>
              <input id="org-type" value={m.notStated} disabled readOnly />
            </Field>
            <Field
              htmlFor="org-requisites"
              label={m.requisitesLabel}
              hint={m.requisitesHint}
              className="full"
            >
              <input id="org-requisites" value={m.requisitesValue} disabled readOnly />
            </Field>
          </div>
          <div className="action-row">
            <Button variant="primary" disabled>
              {m.save}
            </Button>
          </div>
          <p className="footer-note">{m.saveUnavailable}</p>
        </section>

        <section className="card" aria-labelledby="locations-heading">
          <div className="between">
            <h2 id="locations-heading" className="card-title">
              {m.locationsHeading}
            </h2>
            <Button
              variant="outline"
              disabled
              aria-describedby="add-location-unavailable"
            >
              {m.addLocation}
            </Button>
          </div>
          <p className="footer-note" id="add-location-unavailable">
            {m.addLocationUnavailable}
          </p>

          {status ? (
            <p className="info small" role="status" aria-live="polite">
              {status}
            </p>
          ) : null}
          {error ? (
            <p className="error small" role="alert">
              {error}
            </p>
          ) : null}

          {locations.length === 0 ? (
            <EmptyState message={m.locationsEmpty} />
          ) : (
            <div className="stack">
              {locations.map((location) => {
                const isSelected = selected?.id === location.id;
                return (
                  <div
                    className={`location ${isSelected ? "selected" : ""}`}
                    key={location.id}
                  >
                    <Icon name="pin" size={18} />
                    <div>
                      <strong className="small">{location.name}</strong>
                      <p className="muted small">
                        {location.addressDemo}
                        <br />
                        {location.deliveryZone}
                      </p>
                      {isSelected ? (
                        <p className="small">
                          <Icon name="check" size={16} /> {m.selected}
                        </p>
                      ) : null}
                    </div>
                    {isSelected ? null : (
                      <Button
                        variant="outline"
                        disabled={!canChange}
                        aria-label={`${m.chooseLabel}: ${location.name}`}
                        onClick={() => chooseLocation(location.id)}
                      >
                        {m.choose}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <p className="footer-note">{m.exactLocationNote}</p>
          <p className="footer-note">{m.locationNote}</p>
          {!canChange ? <Notice tone="info">{m.readOnly}</Notice> : null}
        </section>
      </div>
    </div>
  );
}
