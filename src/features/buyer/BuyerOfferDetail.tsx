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
import {
  checkOrderQuantity,
  defaultOrderQuantity,
  unitPrice,
  type PackagingSpec,
  type QuantityCheck,
  type QuantityProblem,
} from "@/domain/packaging";
import { availabilityLabel, describePackaging } from "@/components/format";
import { ProductArt } from "@/components/ProductArt";
import { packKindForCategory } from "@/components/packKind";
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
import type { Messages } from "@/app/i18n";

/**
 * The domain keeps typed quantity problems and Russian fallback messages.
 * Present the same problem from the active locale catalogue so a Kazakh form
 * never prints a Russian repair instruction.
 */
function quantityProblemMessage(
  reason: QuantityProblem,
  spec: PackagingSpec,
  copy: Messages["buyerScreens"]["offerDetail"],
): string {
  switch (reason) {
    case "not_positive_integer":
      return copy.invalidQuantity;
    case "below_moq":
      return copy.belowMoq.replace("{moq}", String(spec.moq));
    case "not_step_multiple":
      return copy.stepMultiple.replace("{step}", String(spec.orderStep));
  }
}

function observedAtLabel(observedAt: string | null, unknownLabel: string): string {
  return observedAt ? new Date(observedAt).toLocaleString("ru-KZ") : unknownLabel;
}

export function BuyerOfferDetail(): ReactNode {
  const { state, repo, session, membership, messages, config } = useApp();
  const { offerId = "" } = useParams();
  const offer = repo.offersById().get(offerId);

  const existingQuantity =
    offer === undefined
      ? 0
      : (repo.getBasketForOrg(session).lines.find((l) => l.offerId === offer.id)
          ?.quantity ?? 0);
  // The default keeps the resulting line valid; a partial number is never
  // silently turned into a float that `multiplyMoney` would reject.
  const [quantityInput, setQuantityInput] = useState<string>(() =>
    offer ? String(defaultOrderQuantity(offer.packaging, existingQuantity)) : "1",
  );
  const [error, setError] = useState<string | null>(null);
  const [addedNote, setAddedNote] = useState(false);

  const m = messages.offerDetail;
  const b = messages.buyerScreens;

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

  // The field holds an INCREMENT on top of the quantity already in the basket.
  // The increment itself must only be a positive integer; MOQ and step rules
  // apply to the combined line, so a valid repair increment (e.g. one unit on
  // top of five, or one unit that rounds an off-step seven up to eight) is
  // never rejected as if it were the whole line.
  const parsedIncrement = quantityInput.trim() === "" ? NaN : Number(quantityInput);
  const baseCheck: QuantityCheck =
    !Number.isInteger(parsedIncrement) || parsedIncrement <= 0
      ? {
          ok: false,
          reason: "not_positive_integer",
          message: b.offerDetail.invalidQuantity,
        }
      : checkOrderQuantity(existingQuantity + parsedIncrement, offer.packaging);
  const incrementCheck: QuantityCheck = baseCheck.ok
    ? baseCheck
    : {
        ...baseCheck,
        message: quantityProblemMessage(baseCheck.reason, offer.packaging, b.offerDetail),
      };
  const lineTotal =
    price && incrementCheck.ok ? multiplyMoney(price, parsedIncrement) : null;

  const handleAdd = (): void => {
    if (!canEditBasket) return;
    if (!incrementCheck.ok) {
      setError(incrementCheck.message);
      setAddedNote(false);
      return;
    }
    try {
      repo.addToBasket(session, offer.id, parsedIncrement);
      setError(null);
      setAddedNote(true);
    } catch (e) {
      setError(toSafeError(e).message);
      setAddedNote(false);
    }
  };

  /**
   * Arrow keys move between ORDERABLE increments, not between raw integers:
   * a native number stepper steps by 1 (or snaps to a min-anchored lattice),
   * which selects amounts the buyer cannot add. The floor is the smallest
   * valid increment for the current basket line.
   */
  const stepIncrement = (direction: 1 | -1): void => {
    const current = Number(quantityInput);
    if (!Number.isInteger(current) || current <= 0) return;
    const smallestValid = defaultOrderQuantity(offer.packaging, existingQuantity);
    const next = current + direction * offer.packaging.orderStep;
    setQuantityInput(String(Math.max(next, smallestValid)));
  };

  const product = state.products.find((item) => item.id === offer.productId);

  return (
    <div className="stack">
      <div className="pagehead">
        <div className="pagehead-text">
          <p className="eyebrow">
            {b.offerDetail.eyebrow}
            {product ? ` · ${product.category}` : ""}
          </p>
          <h1 id="offer-title">{offer.title}</h1>
          <p className="pagehead-lead">
            {messages.common.supplier}: {supplier?.displayName ?? "—"} · SKU:{" "}
            {offer.supplierSku}
          </p>
        </div>
        <div className="pagehead-actions">
          <Link className="btn btn-ghost" to="/catalog">
            {m.backToCatalog}
          </Link>
        </div>
      </div>

      <div className="two-even">
        <div className="detail-art">
          <ProductArt kind={packKindForCategory(product?.category)} />
        </div>

        <section className="card" aria-labelledby="offer-terms-title">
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
              label={availabilityLabel(offer.availability, messages)}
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

          <h2 id="offer-terms-title" className="subsection-title">
            {b.offerDetail.priceAndTerms}
          </h2>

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
              ? `${formatMoney({ amount: up.perBaseUnitMinor, currency: "KZT" })} / ${messages.format.units[up.baseUnit]}${up.exactlyDivisible ? "" : b.shared.roundedSuffix} · `
              : ""}
            {describePackaging(offer, messages)} · {messages.common.moq}{" "}
            {offer.packaging.moq} · {messages.common.orderStep}{" "}
            {offer.packaging.orderStep}
          </p>

          <div className="offer-add">
            <label className="field offer-qty">
              <span>{messages.common.quantity}</span>
              <input
                type="text"
                inputMode="numeric"
                value={quantityInput}
                disabled={!canEditBasket}
                aria-invalid={!incrementCheck.ok}
                aria-describedby={!incrementCheck.ok ? "offer-quantity-error" : undefined}
                onChange={(e) => setQuantityInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp") {
                    e.preventDefault();
                    stepIncrement(1);
                  } else if (e.key === "ArrowDown") {
                    e.preventDefault();
                    stepIncrement(-1);
                  }
                }}
              />
            </label>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canEditBasket || price === null || !incrementCheck.ok}
              onClick={handleAdd}
              title={
                !canEditBasket
                  ? b.shared.insufficientRights
                  : price === null
                    ? m.addDisabledUnknownPrice
                    : !incrementCheck.ok
                      ? incrementCheck.message
                      : undefined
              }
            >
              {price === null
                ? m.priceUnknown
                : lineTotal
                  ? `${messages.common.addToBasket} · ${formatMoney(lineTotal)}`
                  : messages.common.addToBasket}
            </button>
          </div>
          {!incrementCheck.ok ? (
            <p id="offer-quantity-error" className="warn small" role="alert">
              {incrementCheck.message}
            </p>
          ) : null}
          {price === null ? (
            <Notice tone="warn">{m.addDisabledUnknownPrice}</Notice>
          ) : null}
          {!canEditBasket ? (
            <p className="muted small">{b.offerDetail.roleCannotEditBasket}</p>
          ) : null}
          {addedNote ? (
            <p className="ok small" role="status">
              {b.shared.addedToBasket}
            </p>
          ) : null}
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}

          <div className="divider" />

          <div className="costrow">
            <span className="muted">{m.updatedPrice}</span>
            <strong>
              {observedAtLabel(
                offer.pricePerSellUnit.observedAt,
                b.offerDetail.observedUnknown,
              )}
            </strong>
          </div>
          <div className="costrow">
            <span className="muted">{m.updatedAvailability}</span>
            <strong>
              {observedAtLabel(
                offer.availability.observedAt,
                b.offerDetail.observedUnknown,
              )}
            </strong>
          </div>
          <div className="costrow">
            <span className="muted">{messages.common.minimumOrderValue}</span>
            <strong>
              {supplier ? <MoneyText value={supplier.minimumOrderValue} /> : "—"}
            </strong>
          </div>
          <div className="costrow">
            <span className="muted">{m.freeThreshold}</span>
            <strong>
              {supplier?.freeDeliveryThreshold ? (
                <MoneyText value={supplier.freeDeliveryThreshold} />
              ) : (
                <span className="muted">{m.notDefined}</span>
              )}
            </strong>
          </div>

          <Notice tone="info">{b.offerDetail.deliveryAvailabilityNote}</Notice>

          {supplier ? (
            <DeliveryDisclosure
              supplier={supplier}
              selectedZone={null}
              context="catalog"
            />
          ) : null}
        </section>
      </div>

      <section className="card" aria-labelledby="offer-about">
        <h2 id="offer-about" className="subsection-title">
          {m.aboutTitle}
        </h2>
        <p className="muted">{m.aboutBody}</p>
      </section>
    </div>
  );
}
