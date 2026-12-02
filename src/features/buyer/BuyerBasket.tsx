import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApp } from "@/app/store";
import { computeCart } from "@/domain/cart";
import { stepOrderQuantity } from "@/domain/packaging";
import { canManageBasket, canManageProcurement } from "@/domain/authorization";
import { formatMoney, sumMoney } from "@/domain/money";
import { toSafeError } from "@/domain/errors";
import { describePackaging } from "@/components/format";
import { Icon } from "@/components/icons";
import { ProductArt } from "@/components/ProductArt";
import { packKindForCategory } from "@/components/packKind";
import { EmptyState, MoneyText, Notice, StatusPill } from "@/components/primitives";
import { DeliveryDisclosure } from "@/features/delivery/DeliveryDisclosure";
import type { BasketLineId } from "@/domain/ids";

export function BuyerBasket(): ReactNode {
  const { state, repo, session, membership, messages } = useApp();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const basket = repo.getBasketForOrg(session);
  const location = repo.getBasketLocation(session);
  const orgLocations = repo.locationsForOrg(membership.orgId);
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

  const canEditBasket = canManageBasket(membership, basket.orgId);
  const canSubmit =
    canManageProcurement(membership, basket.orgId) && location !== undefined;

  function handleSetLocation(locationId: string): void {
    setError(null);
    try {
      repo.setBasketLocation(session, locationId);
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  function handleQuantity(lineId: BasketLineId, quantity: number): void {
    setError(null);
    try {
      repo.setBasketLineQuantity(session, lineId, quantity);
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  const anyReady = computation.groups.some((g) => g.readyToSubmit);
  const totalPositions = computation.groups.reduce((n, g) => n + g.lines.length, 0);
  const goods = sumMoney(computation.groups.map((g) => g.subtotal));
  const knownDelivery = sumMoney(
    computation.groups.flatMap((g) => (g.delivery.known ? [g.delivery.fee] : [])),
  );
  const anyUnknownDelivery = computation.anyUnknownDelivery;

  return (
    <div className="stack">
      <div className="pagehead">
        <div className="pagehead-text">
          <p className="eyebrow">Закупка · черновик</p>
          <h1>{messages.basket.title}</h1>
          <p className="pagehead-lead">{messages.basket.lead}</p>
        </div>
        <div className="pagehead-actions">
          <Link className="btn btn-ghost" to="/catalog">
            {messages.basket.continueShopping}
          </Link>
        </div>
      </div>

      {basket.lines.length === 0 ? (
        <section className="card">
          <EmptyState message="Корзина пуста (демо). Добавьте позиции из каталога." />
          <Link className="btn btn-primary" to="/catalog">
            {messages.review.openCatalog}
          </Link>
        </section>
      ) : (
        <div className="two-col">
          <div className="stack">
            <section className="card" aria-labelledby="basket-location-title">
              <div className="between">
                <h2 id="basket-location-title" className="card-title">
                  {messages.review.locationHeading}
                </h2>
                <Link className="textlink" to="/settings">
                  {messages.review.change}
                </Link>
              </div>
              <div className="field">
                <label className="field">
                  <span>Точка доставки (ваша организация)</span>
                  <select
                    value={location?.id ?? ""}
                    onChange={(e) => handleSetLocation(e.target.value)}
                    disabled={!canEditBasket}
                  >
                    {location ? null : <option value="">— выберите точку —</option>}
                    {orgLocations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} · зона {l.deliveryZone}
                      </option>
                    ))}
                  </select>
                </label>
                {location ? (
                  <div className="location selected">
                    <Icon name="pin" size={19} />
                    <div>
                      <strong className="small">{location.name}</strong>
                      <p className="muted small">
                        зона {location.deliveryZone} · адрес примера, не реальное место
                      </p>
                    </div>
                    <StatusPill label="Выбрана" tone="ok" />
                  </div>
                ) : (
                  <p className="warn small" role="note">
                    {messages.delivery.locationUnknown}
                  </p>
                )}
                <p className="muted small">
                  Доставка проверяется поставщиком по зоне выбранной точки. Пока зона не
                  подтверждена, группа не отправляется.
                </p>
              </div>
            </section>

            <Notice tone="info">{messages.basket.groupBySupplierIntro}</Notice>
            <Notice tone="warn">{messages.basket.notOneBill}</Notice>

            {computation.groups.map((group) => (
              <section
                key={group.supplierId}
                className="suborder-preview"
                aria-label={`Подзаказ: ${group.supplier.displayName}`}
              >
                <header className="suborder-preview-header">
                  <div>
                    <h3>
                      {group.supplier.displayName}{" "}
                      <span className="muted small">· источник поставки</span>
                    </h3>
                    <p className="muted small">
                      {messages.common.minimumOrderValue}:{" "}
                      <MoneyText value={group.minimumOrderValue} />
                    </p>
                  </div>
                  <StatusPill
                    label={
                      group.readyToSubmit
                        ? messages.review.ready
                        : messages.review.needsClarification
                    }
                    tone={group.readyToSubmit ? "ok" : "warn"}
                  />
                </header>

                <div className="lineitem-list">
                  {group.lines.map(({ line, offer, subtotal, problem }) => {
                    const product = productsById.get(offer.productId);
                    const previousQuantity = stepOrderQuantity(
                      line.quantity,
                      offer.packaging,
                      "down",
                    );
                    const nextQuantity = stepOrderQuantity(
                      line.quantity,
                      offer.packaging,
                      "up",
                    );
                    return (
                      <div className="lineitem" key={line.id}>
                        <div className="thumb">
                          <ProductArt kind={packKindForCategory(product?.category)} />
                        </div>
                        <div className="lineitem-main">
                          <h3>{offer.title}</h3>
                          <p className="muted small">
                            {describePackaging(offer)} ·{" "}
                            <MoneyText value={offer.pricePerSellUnit.value} />
                          </p>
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
                        </div>
                        <div className="qty">
                          <button
                            type="button"
                            aria-label={`Уменьшить: ${offer.title}`}
                            disabled={!canEditBasket || previousQuantity === null}
                            onClick={() => {
                              if (previousQuantity !== null) {
                                handleQuantity(line.id, previousQuantity);
                              }
                            }}
                          >
                            −
                          </button>
                          <input
                            type="number"
                            min={1}
                            step={1}
                            value={line.quantity}
                            disabled={!canEditBasket}
                            onChange={(e) =>
                              handleQuantity(line.id, Math.max(1, Number(e.target.value)))
                            }
                            aria-label={`Количество: ${offer.title}`}
                          />
                          <button
                            type="button"
                            aria-label={`Увеличить: ${offer.title}`}
                            disabled={!canEditBasket || nextQuantity === null}
                            onClick={() => {
                              if (nextQuantity !== null) {
                                handleQuantity(line.id, nextQuantity);
                              }
                            }}
                          >
                            +
                          </button>
                        </div>
                        <div className="lineitem-sum">
                          <strong>
                            <MoneyText value={subtotal} />
                          </strong>
                          <button
                            type="button"
                            className="textlink textlink-button"
                            disabled={!canEditBasket}
                            onClick={() => repo.removeBasketLine(session, line.id)}
                          >
                            {messages.common.remove}
                          </button>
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

                {group.blockers.length > 0 ? (
                  <div>
                    <h3 className="blockers-title">{messages.basket.blockers}</h3>
                    <ul className="blockers">
                      {group.blockers.map((b, i) => (
                        <li key={i}>{b}</li>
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
                    <dt>{messages.common.minimumOrderValue}</dt>
                    <dd>
                      <MoneyText value={group.minimumOrderValue} />
                      {group.minimumMet ? (
                        <span className="ok small"> · достигнут</span>
                      ) : (
                        <span className="warn small">
                          {" "}
                          · {messages.basket.amountToMinimumPrefix}{" "}
                          {formatMoney(group.amountToMinimum)}
                        </span>
                      )}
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
                  {group.supplier.freeDeliveryThreshold ? (
                    <div>
                      <dt>{messages.common.freeDeliveryFrom}</dt>
                      <dd>
                        <MoneyText value={group.supplier.freeDeliveryThreshold} />
                      </dd>
                    </div>
                  ) : null}
                  <div>
                    <dt>{messages.common.total}</dt>
                    <dd>
                      {group.hasUnknownDelivery ? (
                        <>
                          <MoneyText value={group.total} />
                          <span className="muted small">
                            {" "}
                            · {messages.basket.noDeliveryKnown}
                          </span>
                        </>
                      ) : (
                        <MoneyText value={group.total} />
                      )}
                    </dd>
                  </div>
                </dl>

                <div className="between group-total">
                  <span className="small muted">
                    {group.minimumMet
                      ? "Минимум группы набран"
                      : `${messages.basket.amountToMinimumPrefix} ${formatMoney(group.amountToMinimum)}`}
                  </span>
                  <strong>
                    {messages.basket.goodsLabel}: <MoneyText value={group.subtotal} />
                  </strong>
                </div>
              </section>
            ))}

            {computation.groups.some((g) => g.zoneCoverage.state === "unknown") ? (
              <Notice tone="warn">{messages.delivery.blockedUnknownZone}</Notice>
            ) : null}
            {computation.groups.some((g) => g.zoneCoverage.state === "not_covered") ? (
              <Notice tone="warn">{messages.delivery.blockedNotCovered}</Notice>
            ) : null}

            {anyUnknownDelivery ? (
              <Notice tone="warn">
                По одному или нескольким поставщикам стоимость доставки неизвестна. Итог
                показан без неё и не считается как «бесплатно».
              </Notice>
            ) : null}
          </div>

          <aside className="card sticky" aria-labelledby="basket-summary">
            <h2 id="basket-summary" className="card-title">
              {messages.review.summaryHeading}
            </h2>
            <div className="costrow">
              <span className="muted">{messages.review.positions}</span>
              <span>{totalPositions}</span>
            </div>
            <div className="costrow">
              <span className="muted">{messages.review.goods}</span>
              <strong>
                <MoneyText value={goods} />
              </strong>
            </div>
            <div className="costrow">
              <span className="muted">{messages.review.delivery}</span>
              <span>
                {anyUnknownDelivery ? (
                  <StatusPill label="Требует уточнения" tone="warn" />
                ) : (
                  <MoneyText value={knownDelivery} />
                )}
              </span>
            </div>
            <div className="costrow total">
              <span>{messages.review.totalWithoutDelivery}</span>
              <span className="nowrap">
                <MoneyText value={goods} />
              </span>
            </div>
            <p className="muted small">
              Это не сумма к оплате. Доставка не включена; подтверждённого заказа ещё нет.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={!canSubmit || !anyReady}
              onClick={() => void navigate("/basket/review")}
              title={
                !canManageProcurement(membership, basket.orgId)
                  ? "Недостаточно прав (демо-роль)"
                  : location === undefined
                    ? "Сначала выберите точку доставки"
                    : !anyReady
                      ? messages.basket.reviewDisabledReason
                      : undefined
              }
            >
              {messages.basket.reviewCta}
            </button>
            <p className="muted small">
              Отправляются только готовые группы поставщиков. Группы, где не достигнут
              минимум, есть проблема с ценой или не подтверждена зона, остаются в корзине.
              Реальные заказы не создаются.
            </p>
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
      )}
    </div>
  );
}
