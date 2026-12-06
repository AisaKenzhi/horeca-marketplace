/**
 * BUY-SCREENS-01: final review step before the request is created.
 *
 * The buyer confirms the exact computed version of the ready groups. If the
 * underlying data changes after the consent was given, the consent is void and
 * must be repeated — changes are never auto-applied. Submit itself remains the
 * repository's: only ready groups are sent, held groups stay in the basket,
 * with an idempotency key and no payment promise.
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApp } from "@/app/store";
import { computeCart } from "@/domain/cart";
import type { CartBlocker } from "@/domain/cart";
import { canManageProcurement } from "@/domain/authorization";
import { createAttemptNonce, submitIdempotencyKey } from "@/domain/idempotency";
import { sumMoney } from "@/domain/money";
import { describePackaging } from "@/components/format";
import { Icon } from "@/components/icons";
import { ProductArt } from "@/components/ProductArt";
import { describeCartBlocker } from "@/components/cartBlockers";
import { packKindForCategory } from "@/components/packKind";
import {
  EmptyState,
  MoneyText,
  Notice,
  Section,
  StatusPill,
} from "@/components/primitives";
import { DeliveryDisclosure } from "@/features/delivery/DeliveryDisclosure";
import { toSafeError } from "@/domain/errors";

/**
 * Exact snapshot of everything the buyer is about to confirm.
 *
 * The signature is component state only: it is never written to the repository
 * or browser storage, so its format can change without invalidating anything
 * persisted. A format change can only void a consent given in the same
 * in-memory session — the safe direction (the buyer re-confirms).
 */
function reviewSignature(input: {
  membershipId: string;
  locationId: string | null;
  groups: readonly {
    supplierId: string;
    readyToSubmit: boolean;
    subtotal: { amount: number };
    blockerDetails: readonly CartBlocker[];
    lines: readonly { id: string; quantity: number; version: number }[];
  }[];
}): string {
  return JSON.stringify([
    // A different person confirming the same basket is a different consent.
    input.membershipId,
    input.locationId,
    input.groups.map((g) => [
      g.supplierId,
      g.readyToSubmit,
      g.subtotal.amount,
      [...g.blockerDetails],
      g.lines.map((l) => [l.id, l.quantity, l.version]),
    ]),
  ]);
}

export function BasketReview(): ReactNode {
  const { state, repo, session, membership, messages } = useApp();
  const navigate = useNavigate();
  const m = messages.review;
  const b = messages.buyerScreens;
  const [consentedSignature, setConsentedSignature] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One nonce per review screen mount: a retry of this attempt reuses it, but
  // the next purchase (a new mount) gets a different key even at the fixed
  // demo clock, so it is not mistaken for a replay of the first receipt.
  const [submitNonce] = useState(createAttemptNonce);

  const basket = repo.getBasketForOrg(session);
  const location = repo.getBasketLocation(session);
  const computation = useMemo(
    () =>
      computeCart(basket, repo.offersById(), repo.suppliersById(), {
        nowIso: session.nowIso,
        locationZone: location?.deliveryZone ?? null,
      }),
    [basket, repo, session.nowIso, location?.deliveryZone],
  );
  const productsById = useMemo(
    () => new Map(state.products.map((product) => [product.id as string, product])),
    [state.products],
  );

  const canSubmit =
    canManageProcurement(membership, basket.orgId) && location !== undefined;
  const anyReady = computation.groups.some((g) => g.readyToSubmit);

  const signature = useMemo(
    () =>
      reviewSignature({
        membershipId: membership.id,
        locationId: location?.id ?? null,
        groups: computation.groups.map((g) => ({
          supplierId: g.supplierId,
          readyToSubmit: g.readyToSubmit,
          subtotal: { amount: g.subtotal.amount },
          blockerDetails: g.blockerDetails,
          lines: g.lines.map((l) => ({
            id: l.line.id,
            quantity: l.line.quantity,
            version: l.offer.version,
          })),
        })),
      }),
    [computation.groups, location?.id, membership.id],
  );

  const consentValid = consentedSignature !== null && consentedSignature === signature;
  const consentOutdated = consentedSignature !== null && !consentValid;

  function handleSubmit(): void {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const { procurementId } = repo.submitBasket({
        ...session,
        idempotencyKey: submitIdempotencyKey(
          session.membership.id,
          session.nowIso,
          submitNonce,
        ),
      });
      void navigate(`/procurement/${procurementId}`);
    } catch (e) {
      setError(toSafeError(e).message);
      setSubmitting(false);
    }
  }

  if (basket.lines.length === 0) {
    return (
      <div className="stack">
        <Section heading={m.heading} headingId="review-heading">
          <EmptyState message={b.review.empty} />
          <Link className="btn btn-primary" to="/catalog">
            {m.openCatalog}
          </Link>
        </Section>
      </div>
    );
  }

  const sentGroups = computation.groups.filter((g) => g.readyToSubmit);
  const heldGroups = computation.groups.filter((g) => !g.readyToSubmit);

  // The summary describes the outgoing request only: held groups stay in the
  // basket, so counting their lines or money would overstate what is sent.
  const sentPositions = sentGroups.reduce((n, g) => n + g.lines.length, 0);
  const sentGoods = sumMoney(sentGroups.map((g) => g.subtotal));
  const sentHasUnknownDelivery = sentGroups.some((g) => g.hasUnknownDelivery);
  const sentDelivery = sumMoney(
    sentGroups.flatMap((g) => (g.delivery.known ? [g.delivery.fee] : [])),
  );

  return (
    <div className="stack">
      <div className="pagehead">
        <div className="pagehead-text">
          <p className="eyebrow">{b.review.eyebrow}</p>
          <h1>{m.heading}</h1>
          <p className="pagehead-lead">{m.lead}</p>
        </div>
        <div className="pagehead-actions">
          <Link className="btn btn-ghost" to="/basket">
            {m.backToBasket}
          </Link>
        </div>
      </div>

      <div className="two-col">
        <div className="stack">
          <section className="card" aria-labelledby="review-location">
            <div className="between">
              <h2 id="review-location" className="card-title">
                {m.locationHeading}
              </h2>
              <Link className="textlink" to="/basket">
                {m.change}
              </Link>
            </div>
            {location ? (
              <div className="location selected">
                <Icon name="pin" size={19} />
                <div>
                  <strong className="small">{location.name}</strong>
                  <p className="muted small">
                    {b.shared.zoneWord} {location.deliveryZone} ·{" "}
                    {b.shared.locationMetaSuffix}
                  </p>
                </div>
                <StatusPill label={b.shared.selected} tone="ok" />
              </div>
            ) : (
              <Notice tone="warn">{m.noLocation}</Notice>
            )}
          </section>

          {computation.groups.map((group) => (
            <section
              key={group.supplierId}
              className="suborder-preview"
              aria-label={`${b.shared.suborderAriaLabel}: ${group.supplier.displayName}`}
            >
              <header className="suborder-preview-header">
                <div>
                  <h3>
                    {group.supplier.displayName}{" "}
                    <span className="muted small">{b.shared.supplySource}</span>
                  </h3>
                  <p className="muted small">
                    {messages.common.minimumOrderValue}:{" "}
                    <MoneyText value={group.minimumOrderValue} />
                  </p>
                </div>
                <StatusPill
                  label={group.readyToSubmit ? m.ready : m.needsClarification}
                  tone={group.readyToSubmit ? "ok" : "warn"}
                />
              </header>

              <div className="lineitem-list">
                {group.lines.map(({ line, offer, subtotal, problem }) => {
                  const product = productsById.get(offer.productId);
                  return (
                    <div className="lineitem" key={line.id}>
                      <div className="thumb">
                        <ProductArt kind={packKindForCategory(product?.category)} />
                      </div>
                      <div className="lineitem-main">
                        <h3>{offer.title}</h3>
                        <p className="muted small">
                          {describePackaging(offer, messages)} ·{" "}
                          <MoneyText value={offer.pricePerSellUnit.value} />
                        </p>
                        {problem ? (
                          <span className="error small block">
                            {problem.kind === "quantity"
                              ? problem.message
                              : problem.kind === "archived"
                                ? b.shared.problemArchived
                                : problem.kind === "price_stale"
                                  ? b.shared.problemPriceStale
                                  : b.shared.problemPriceMissing}
                          </span>
                        ) : null}
                      </div>
                      <div className="qty qty-readonly">
                        <span aria-label={`${b.shared.quantityAria}: ${offer.title}`}>
                          {line.quantity}
                        </span>
                      </div>
                      <div className="lineitem-sum">
                        <strong>
                          <MoneyText value={subtotal} />
                        </strong>
                      </div>
                    </div>
                  );
                })}
              </div>

              <DeliveryDisclosure
                supplier={group.supplier}
                selectedZone={location?.deliveryZone ?? null}
                context="basket"
                showFee={false}
              />

              {group.blockerDetails.length > 0 ? (
                <div>
                  <h3 className="blockers-title">{messages.basket.blockers}</h3>
                  <ul className="blockers">
                    {group.blockerDetails.map((b, i) => (
                      <li key={i}>{describeCartBlocker(b, messages)}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <dl className="conditions">
                <div>
                  <dt>{messages.common.subtotal}</dt>
                  <dd>
                    <MoneyText value={group.subtotal} />
                  </dd>
                </div>
                <div>
                  <dt>{messages.common.deliveryFee}</dt>
                  <dd>
                    {group.delivery.known ? (
                      group.delivery.freeBecauseThresholdMet ? (
                        <span className="ok">{b.shared.freeBecauseThreshold}</span>
                      ) : (
                        <MoneyText value={group.delivery.fee} />
                      )
                    ) : (
                      <span className="muted">{messages.common.deliveryUnknown}</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>{m.totalWithoutDelivery}</dt>
                  <dd>
                    <MoneyText value={group.subtotal} />
                  </dd>
                </div>
              </dl>
            </section>
          ))}

          <section className="card" aria-labelledby="review-consent">
            <h2 id="review-consent" className="card-title">
              {m.consentTitle}
            </h2>
            <div className="stack-small">
              <Notice tone="info">{m.consentNotice}</Notice>
              <label className="review-consent">
                <input
                  type="checkbox"
                  checked={consentValid}
                  onChange={(e) =>
                    setConsentedSignature(e.target.checked ? signature : null)
                  }
                />
                <span>{m.consentLabel}</span>
              </label>
              {consentOutdated ? (
                <p className="warn small" role="alert">
                  {m.staleConsent}
                </p>
              ) : null}
            </div>
          </section>
        </div>

        <aside className="card review-aside sticky" aria-labelledby="review-summary">
          <h2 id="review-summary" className="card-title">
            {m.summaryHeading}
          </h2>
          <div className="costrow">
            <span className="muted">{m.positions}</span>
            <span>{sentPositions}</span>
          </div>
          <div className="costrow">
            <span className="muted">{m.goods}</span>
            <strong>
              <MoneyText value={sentGoods} />
            </strong>
          </div>
          <div className="costrow">
            <span className="muted">{m.delivery}</span>
            <span>
              {sentHasUnknownDelivery ? (
                <StatusPill label={m.deliveryUnknown} tone="warn" />
              ) : (
                <MoneyText value={sentDelivery} />
              )}
            </span>
          </div>
          <div className="costrow total">
            <span>{m.totalWithoutDelivery}</span>
            <span className="nowrap">
              <MoneyText value={sentGoods} />
            </span>
          </div>
          {sentHasUnknownDelivery ? (
            <p className="muted small">{m.deliveryUnknownNote}</p>
          ) : null}
          <p className="muted small">{m.notAPayment}</p>

          {sentGroups.length > 0 ? (
            <p className="small">
              <strong>{m.ready}:</strong>{" "}
              {sentGroups.map((g) => g.supplier.displayName).join(", ")}
            </p>
          ) : (
            <p className="warn small">{m.noReady}</p>
          )}
          {heldGroups.length > 0 ? (
            <div className="small">
              <p>
                <strong>{m.heldInBasket}:</strong>
              </p>
              <ul>
                {heldGroups.map((g) => (
                  <li key={g.supplierId}>
                    {g.supplier.displayName} —{" "}
                    {g.blockerDetails
                      .map((blocker) => describeCartBlocker(blocker, messages))
                      .join("; ")}
                  </li>
                ))}
              </ul>
              <p className="muted">{b.review.fixHeldNote}</p>
            </div>
          ) : null}

          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={!canSubmit || !anyReady || !consentValid || submitting}
            onClick={handleSubmit}
            title={
              !canManageProcurement(membership, basket.orgId)
                ? b.shared.insufficientRights
                : location === undefined
                  ? m.noLocation
                  : !anyReady
                    ? m.noReady
                    : !consentValid
                      ? m.consentLabel
                      : undefined
            }
          >
            {messages.common.submitDemo}
          </button>
          <p className="muted small">{m.footerNote}</p>
          {!canManageProcurement(membership, basket.orgId) ? (
            <p className="muted small">{b.shared.roleCannotSubmit}</p>
          ) : null}
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
