/**
 * BUY-SCREENS-01: product detail page per the design handoff.
 *
 * Shows supplier, SKU, sell unit, MOQ, step and the two INDEPENDENT
 * observations (price and availability) with their own timestamps. Unknown
 * price is "по запросу" and blocks adding; a stale price can be added but the
 * basket keeps blocking the submit until the buyer re-confirms. Nothing here
 * promises payment or delivery.
 */
import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useApp } from "@/app/store";
import { canManageBasket } from "@/domain/authorization";
import { evaluateFreshness } from "@/domain/freshness";
import { formatMoney, multiplyMoney } from "@/domain/money";
import { unitPrice } from "@/domain/packaging";
import { availabilityLabel, describePackaging } from "@/components/format";
import {
  EmptyState,
  FreshnessBadge,
  MoneyText,
  Notice,
  Section,
  StatusPill,
} from "@/components/primitives";
import { DeliveryDisclosure } from "@/features/delivery/DeliveryDisclosure";
import { toSafeError } from "@/domain/errors";

function observedAtLabel(observedAt: string | null): string {
  return observedAt ? new Date(observedAt).toLocaleString("ru-KZ") : "неизвестно";
}

export function BuyerOfferDetail(): ReactNode {
  const { repo, session, membership, messages, config } = useApp();
  const { offerId = "" } = useParams();
  const [quantity, setQuantity] = useState<number>(1);
  const [error, setError] = useState<string | null>(null);
  const [addedNote, setAddedNote] = useState(false);

  const offer = repo.offersById().get(offerId);
  const m = messages.offerDetail;

  if (!offer || offer.archived) {
    return (
      <div className="stack">
        <Section heading={m.notFound} headingId="offer-not-found">
          <EmptyState message={m.notFound} />
          <Link className="btn btn-ghost" to="/catalog">
            {m.backToCatalog}
          </Link>
        </Section>
      </div>
    );
  }

  const supplier = repo.suppliersById().get(offer.supplierId);
  const priceFreshness = evaluateFreshness(
    offer.pricePerSellUnit,
    session.nowIso,
    config.freshness,
  );
  const availFreshness = evaluateFreshness(
    offer.availability,
    session.nowIso,
    config.freshness,
  );
  const price = offer.pricePerSellUnit.value;
  const up = price ? unitPrice(price.amount, offer.packaging.sellUnit) : null;
  const canEditBasket = canManageBasket(membership, membership.orgId);
  const lineTotal = price ? multiplyMoney(price, quantity) : null;

  const handleAdd = (): void => {
    if (!canEditBasket) return;
    try {
      repo.addToBasket(session, offer.id, quantity);
      setError(null);
      setAddedNote(true);
    } catch (e) {
      setError(toSafeError(e).message);
      setAddedNote(false);
    }
  };

  return (
    <div className="stack">
      <div className="offer-detail-top">
        <Link className="btn btn-ghost" to="/catalog">
          {m.backToCatalog}
        </Link>
      </div>

      <div className="offer-detail">
        <Section heading={offer.title} headingId="offer-title">
          <div className="detail-badges">
            <FreshnessBadge
              freshness={priceFreshness}
              observedAt={offer.pricePerSellUnit.observedAt}
              labelUpdated={messages.common.updated}
              labelStale={messages.common.stale}
              labelUnknown={messages.common.notStated}
            />
            <StatusPill label={m.availabilityNote} tone="info" />
            <StatusPill
              label={availabilityLabel(offer.availability)}
              tone={offer.availability.value === "in_stock" ? "ok" : "warn"}
            />
            <FreshnessBadge
              freshness={availFreshness}
              observedAt={offer.availability.observedAt}
              labelUpdated={messages.common.updated}
              labelStale={messages.common.stale}
              labelUnknown={messages.common.notStated}
            />
          </div>

          <p className="muted small offer-source">
            {messages.common.supplier}: {supplier?.displayName ?? "—"} · SKU:{" "}
            {offer.supplierSku}
          </p>

          <div className="offer-price">
            {price ? (
              <>
                {formatMoney(price)} <span className="muted small">/ {m.perPack}</span>
              </>
            ) : (
              <span className="muted">{m.priceUnknown}</span>
            )}
          </div>
          <p className="muted small offer-meta">
            {up && up.comparable
              ? `${formatMoney({ amount: up.perBaseUnitMinor, currency: "KZT" })} / ${up.baseUnit}${up.exactlyDivisible ? "" : " (округлено)"} · `
              : ""}
            {describePackaging(offer)} · {messages.common.moq} {offer.packaging.moq} ·{" "}
            {messages.common.orderStep} {offer.packaging.orderStep}
          </p>

          <div className="offer-add">
            <label className="field offer-qty">
              <span>{messages.common.quantity}</span>
              <input
                type="number"
                min={1}
                step={1}
                value={quantity}
                disabled={!canEditBasket}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
              />
            </label>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canEditBasket || price === null}
              onClick={handleAdd}
              title={
                !canEditBasket
                  ? "Недостаточно прав (демо-роль)"
                  : price === null
                    ? m.addDisabledUnknownPrice
                    : undefined
              }
            >
              {lineTotal
                ? `${messages.common.addToBasket} · ${formatMoney(lineTotal)}`
                : m.priceUnknown}
            </button>
          </div>
          {price === null ? (
            <Notice tone="warn">{m.addDisabledUnknownPrice}</Notice>
          ) : null}
          {!canEditBasket ? (
            <p className="muted small">
              Ваша демо-роль не может менять корзину (только просмотр/приёмка).
            </p>
          ) : null}
          {addedNote ? (
            <p className="ok small" role="status">
              Позиция добавлена в корзину (демо).
            </p>
          ) : null}
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}

          <dl className="offer-facts">
            <div>
              <dt>{m.updatedPrice}</dt>
              <dd>{observedAtLabel(offer.pricePerSellUnit.observedAt)}</dd>
            </div>
            <div>
              <dt>{m.updatedAvailability}</dt>
              <dd>{observedAtLabel(offer.availability.observedAt)}</dd>
            </div>
            <div>
              <dt>{messages.common.minimumOrderValue}</dt>
              <dd>{supplier ? <MoneyText value={supplier.minimumOrderValue} /> : "—"}</dd>
            </div>
            <div>
              <dt>{m.freeThreshold}</dt>
              <dd>
                {supplier?.freeDeliveryThreshold ? (
                  <MoneyText value={supplier.freeDeliveryThreshold} />
                ) : (
                  <span className="muted">{m.notDefined}</span>
                )}
              </dd>
            </div>
          </dl>

          <Notice tone="info">
            Доставка и доступность для вашей точки проверяются в корзине. Наличие не
            означает резерв.
          </Notice>

          {supplier ? (
            <DeliveryDisclosure
              supplier={supplier}
              selectedZone={null}
              context="catalog"
            />
          ) : null}
        </Section>

        <Section heading={m.aboutTitle} headingId="offer-about">
          <p className="muted">{m.aboutBody}</p>
        </Section>
      </div>
    </div>
  );
}
