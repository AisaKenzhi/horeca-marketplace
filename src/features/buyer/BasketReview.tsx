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
import { canManageProcurement } from "@/domain/authorization";
import { createAttemptNonce, submitIdempotencyKey } from "@/domain/idempotency";
import { sumMoney } from "@/domain/money";
import { describePackaging } from "@/components/format";
import {
  EmptyState,
  MoneyText,
  Notice,
  Section,
  StatusPill,
} from "@/components/primitives";
import { DeliveryDisclosure } from "@/features/delivery/DeliveryDisclosure";
import { toSafeError } from "@/domain/errors";

/** Exact snapshot of everything the buyer is about to confirm. */
function reviewSignature(input: {
  membershipId: string;
  locationId: string | null;
  groups: readonly {
    supplierId: string;
    readyToSubmit: boolean;
    subtotal: { amount: number };
    blockers: readonly string[];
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
      [...g.blockers],
      g.lines.map((l) => [l.id, l.quantity, l.version]),
    ]),
  ]);
}

export function BasketReview(): ReactNode {
  const { repo, session, membership, messages } = useApp();
  const navigate = useNavigate();
  const m = messages.review;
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
          blockers: g.blockers,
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
          <EmptyState message="Здесь начинается следующая закупка" />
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
      <Section heading={m.heading} headingId="review-heading">
        <p className="muted">{m.lead}</p>
        <div className="offer-detail-top">
          <Link className="btn btn-ghost" to="/basket">
            {m.backToBasket}
          </Link>
        </div>
      </Section>

      <div className="review-layout">
        <div className="stack">
          <section className="card" aria-labelledby="review-location">
            <h2 id="review-location" className="card-title">
              {m.locationHeading}
            </h2>
            {location ? (
              <div className="review-location">
                <div>
                  <strong>{location.name}</strong>
                  <p className="muted small">
                    зона {location.deliveryZone} · адрес примера, не реальное место
                  </p>
                </div>
                <StatusPill label="Выбрана" tone="ok" />
              </div>
            ) : (
              <Notice tone="warn">{m.noLocation}</Notice>
            )}
          </section>

          {computation.groups.map((group) => (
            <section
              key={group.supplierId}
              className="suborder-preview"
              aria-label={`Подзаказ: ${group.supplier.displayName}`}
            >
              <header className="suborder-preview-header">
                <h3>{group.supplier.displayName}</h3>
                <StatusPill
                  label={group.readyToSubmit ? m.ready : m.needsClarification}
                  tone={group.readyToSubmit ? "ok" : "warn"}
                />
              </header>

              <DeliveryDisclosure
                supplier={group.supplier}
                selectedZone={location?.deliveryZone ?? null}
                context="basket"
                showFee={false}
              />

              <table className="table">
                <caption className="sr-only">Позиции подзаказа</caption>
                <thead>
                  <tr>
                    <th scope="col">Позиция</th>
                    <th scope="col">Фасовка</th>
                    <th scope="col">Кол-во</th>
                    <th scope="col">Цена</th>
                    <th scope="col">{messages.common.subtotal}</th>
                  </tr>
                </thead>
                <tbody>
                  {group.lines.map(({ line, offer, subtotal, problem }) => (
                    <tr key={line.id}>
                      <td data-label="Позиция">
                        {offer.title}
                        {problem ? (
                          <span className="error small block">
                            {problem.kind === "quantity"
                              ? problem.message
                              : problem.kind === "archived"
                                ? "Позиция снята с продажи"
                                : problem.kind === "price_stale"
                                  ? "Цена устарела — подтвердите"
                                  : "Цена не указана"}
                          </span>
                        ) : null}
                      </td>
                      <td data-label="Фасовка">{describePackaging(offer)}</td>
                      <td data-label="Кол-во">{line.quantity}</td>
                      <td data-label="Цена">
                        <MoneyText value={offer.pricePerSellUnit.value} />
                      </td>
                      <td data-label="Подытог">
                        <MoneyText value={subtotal} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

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
                        <span className="ok">бесплатно (достигнут порог)</span>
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

              {group.blockers.length > 0 ? (
                <div>
                  <h4 className="blockers-title">{messages.basket.blockers}</h4>
                  <ul className="blockers">
                    {group.blockers.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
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

        <aside className="card review-aside" aria-labelledby="review-summary">
          <h2 id="review-summary" className="card-title">
            {m.summaryHeading}
          </h2>
          <dl className="conditions">
            <div>
              <dt>{m.positions}</dt>
              <dd>{sentPositions}</dd>
            </div>
            <div>
              <dt>{m.goods}</dt>
              <dd>
                <MoneyText value={sentGoods} />
              </dd>
            </div>
            <div>
              <dt>{m.delivery}</dt>
              <dd>
                {sentHasUnknownDelivery ? (
                  <StatusPill label={m.deliveryUnknown} tone="warn" />
                ) : (
                  <MoneyText value={sentDelivery} />
                )}
              </dd>
            </div>
            <div>
              <dt>{m.totalWithoutDelivery}</dt>
              <dd>
                <MoneyText value={sentGoods} />
              </dd>
            </div>
          </dl>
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
                    {g.supplier.displayName} — {g.blockers.join("; ")}
                  </li>
                ))}
              </ul>
              <p className="muted">Устраните причины в корзине и вернитесь к проверке.</p>
            </div>
          ) : null}

          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={!canSubmit || !anyReady || !consentValid || submitting}
            onClick={handleSubmit}
            title={
              !canManageProcurement(membership, basket.orgId)
                ? "Недостаточно прав (демо-роль)"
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
            <p className="muted small">
              Ваша демо-роль не может отправлять закупки (только просмотр/приёмка).
            </p>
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
