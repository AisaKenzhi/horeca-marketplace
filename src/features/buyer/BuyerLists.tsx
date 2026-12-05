import { useState, type ReactNode } from "react";
import { useApp } from "@/app/store";
import {
  Button,
  EmptyState,
  Notice,
  PageHeader,
  StatusPill,
} from "@/components/primitives";
import { ProductArt } from "@/components/ProductArt";
import { packKindForCategory } from "@/components/packKind";
import { describePackaging } from "@/components/format";
import { defaultOrderQuantity } from "@/domain/packaging";
import { canManageBasket } from "@/domain/authorization";
import { toSafeError } from "@/domain/errors";
import type { BuyerList } from "@/domain/entities";

function plural(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function BuyerLists(): ReactNode {
  const { state, repo, session, membership, messages } = useApp();
  const m = messages.lists;
  const b = messages.buyerScreens;
  const [busyId, setBusyId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Scope lists by the acting membership's organisation — never by "the first
  // location". A buyer org sees only its own lists.
  const lists = state.buyerLists.filter((l) => l.orgId === membership.orgId);
  const canEditBasket = canManageBasket(membership, membership.orgId);

  /**
   * Add every position of a list to the basket at the SMALLEST valid quantity
   * for the CURRENT packaging. A list never freezes a price or a stock level,
   * so the basket/review step re-checks both. Per-offer failures are reported
   * instead of silently dropping a position.
   */
  function handleAdd(list: BuyerList): void {
    setBusyId(list.id);
    setStatus(null);
    setError(null);
    const basket = repo.getBasketForOrg(session);
    let added = 0;
    const problems: string[] = [];
    for (const offerId of [...new Set(list.offerIds)]) {
      const offer = state.offers.find((o) => o.id === offerId);
      if (!offer) {
        problems.push(b.lists.positionUnavailableTemplate.replace("{id}", offerId));
        continue;
      }
      const existing = basket.lines.find((l) => l.offerId === offerId)?.quantity ?? 0;
      try {
        repo.addToBasket(
          session,
          offerId,
          defaultOrderQuantity(offer.packaging, existing),
        );
        added += 1;
      } catch (e) {
        problems.push(`${offer.title}: ${toSafeError(e).message}`);
      }
    }
    if (problems.length > 0) {
      setError(`${m.notAddedPrefix} ${problems.join("; ")}`);
    }
    if (added > 0) {
      setStatus(`${m.addedPrefix} ${added}. ${m.recheckNote}`);
    }
    setBusyId(null);
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow={m.eyebrow}
        title={m.title}
        description={m.lead}
        actions={
          <Button variant="primary" disabled aria-describedby="new-list-unavailable">
            {m.newList}
          </Button>
        }
      />
      <p className="footer-note" id="new-list-unavailable">
        {m.newListUnavailable}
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

      {lists.length === 0 ? (
        <section className="card">
          <EmptyState message={m.empty} />
        </section>
      ) : (
        <div className="three-col">
          {lists.map((list) => {
            const items = list.offerIds.map((offerId) => ({
              offerId,
              offer: state.offers.find((o) => o.id === offerId),
            }));
            const offers = items.flatMap((item) => (item.offer ? [item.offer] : []));
            const supplierCount = new Set(offers.map((offer) => offer.supplierId)).size;
            const positions = list.offerIds.length;
            const firstOffer = offers[0];
            const category = firstOffer
              ? state.products.find((p) => p.id === firstOffer.productId)?.category
              : undefined;
            return (
              <section className="card product-card list-card" key={list.id}>
                <div className="product-art">
                  <ProductArt kind={packKindForCategory(category)} />
                </div>
                <div className="product-body">
                  <h2 className="offer-title">{list.name}</h2>
                  <p className="muted small">
                    {positions}{" "}
                    {plural(
                      positions,
                      b.lists.positionOne,
                      b.lists.positionFew,
                      b.lists.positionMany,
                    )}{" "}
                    · {supplierCount}{" "}
                    {plural(
                      supplierCount,
                      b.lists.supplierOne,
                      b.lists.supplierFew,
                      b.lists.supplierMany,
                    )}
                  </p>
                  {offers.length < positions ? (
                    <StatusPill
                      label={`${positions - offers.length} ${plural(
                        positions - offers.length,
                        b.lists.unavailablePositionsOne,
                        b.lists.unavailablePositionsFew,
                        b.lists.unavailablePositionsMany,
                      )}`}
                      tone="warn"
                    />
                  ) : null}
                  <ul className="list-simple list-card-items" aria-label={m.itemsCaption}>
                    {items.map((item, index) =>
                      item.offer ? (
                        <li key={`${item.offerId}-${index}`}>
                          <span className="small">{item.offer.title}</span>
                          <span className="muted small">
                            {describePackaging(item.offer, messages)}
                          </span>
                        </li>
                      ) : (
                        <li key={`${item.offerId}-${index}`}>
                          <span className="muted small">{m.positionUnavailable}</span>
                        </li>
                      ),
                    )}
                  </ul>
                  <div className="divider" />
                  <Button
                    variant="outline"
                    fullWidth
                    disabled={!canEditBasket || busyId === list.id}
                    onClick={() => handleAdd(list)}
                  >
                    {m.addWithRecheck}
                  </Button>
                  <p className="footer-note">{m.cardNote}</p>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {!canEditBasket ? <Notice tone="info">{m.permission}</Notice> : null}
      <Notice tone="info">{m.note}</Notice>
    </div>
  );
}
