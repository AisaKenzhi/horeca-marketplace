/**
 * DESIGN-SUPPLIER-01: edit one own offer.
 *
 * Only price and availability are writable in the local demo. Publication and
 * the rest of the packaging terms are shown read-only with an explicit reason;
 * no dead "publish" CTA is offered. The stored price stays an integer amount in
 * KZT and MOQ/step remain separate from the pack coefficient.
 */
import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useApp } from "@/app/store";
import {
  Button,
  MoneyText,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import { availabilityLabel, describePackaging } from "@/components/format";
import { toSafeError, validationError } from "@/domain/errors";
import { canEditSupplierCatalog } from "@/domain/authorization";
import type { AvailabilityStatus } from "@/domain/freshness";
import { baseUnitsPerSellUnit, unitPrice } from "@/domain/packaging";
import { formatMoney, money } from "@/domain/money";
import {
  actingSupplierId,
  findOwnOffer,
  formatObservedAt,
  offerFreshness,
} from "@/features/supplier/supplierData";
import {
  SupplierNoAccess,
  SupplierRecordNotFound,
} from "@/features/supplier/SupplierSafeStates";

export function SupplierOfferEdit(): ReactNode {
  const { offerId } = useParams();
  const { state, repo, session, membership } = useApp();
  const supplierId = actingSupplierId(membership);
  const offer = findOwnOffer(state, supplierId, offerId);
  const [price, setPrice] = useState<string>(() =>
    offer?.pricePerSellUnit.value ? String(offer.pricePerSellUnit.value.amount) : "",
  );
  const [availability, setAvailability] = useState<AvailabilityStatus | "">(
    offer?.availability.value ?? "",
  );
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (supplierId === null) return <SupplierNoAccess />;
  if (!offer) return <SupplierRecordNotFound backTo="/supplier/catalog" />;
  const activeOffer = offer;

  const canEdit = canEditSupplierCatalog(membership, supplierId);
  const product = state.products.find((item) => item.id === activeOffer.productId);
  const freshness = offerFreshness(activeOffer, session.nowIso);
  const baseUnits = baseUnitsPerSellUnit(activeOffer.packaging.sellUnit);
  const perUnit = activeOffer.pricePerSellUnit.value
    ? unitPrice(activeOffer.pricePerSellUnit.value.amount, activeOffer.packaging.sellUnit)
    : null;

  function savePrice(): void {
    setError(null);
    setMessage(null);
    try {
      const amount = Number(price);
      if (!Number.isInteger(amount) || amount <= 0) {
        throw validationError("Цена должна быть целым положительным числом тенге.");
      }
      repo.updateOfferPrice(session, activeOffer.id, amount, activeOffer.version);
      setMessage("Цена обновлена (демо). Время наблюдения цены обновлено.");
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  function saveAvailability(): void {
    setError(null);
    setMessage(null);
    try {
      repo.updateOfferAvailability(
        session,
        activeOffer.id,
        availability === "" ? null : availability,
        activeOffer.version,
      );
      setMessage("Наличие обновлено (демо). Время наблюдения наличия обновлено.");
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Мой каталог"
        title={`Предложение · ${offer.supplierSku}`}
        description="Единица продажи, фасовка, минимум и шаг заказа — отдельные поля."
        actions={
          <Link className="btn btn-ghost" to="/supplier/catalog">
            Мой каталог
          </Link>
        }
      />

      {message ? <Notice tone="success">{message}</Notice> : null}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="two-col">
        <section className="card" aria-labelledby="supplier-offer-main">
          <h2 className="card-title" id="supplier-offer-main">
            Основные данные
          </h2>
          {!canEdit ? (
            <Notice tone="warn">
              Ваша демо-роль не может редактировать каталог (только просмотр).
            </Notice>
          ) : null}
          <div className="formgrid mt16">
            <label className="field">
              <span>Название товара</span>
              <input value={offer.title} readOnly disabled />
            </label>
            <label className="field">
              <span>SKU</span>
              <input value={offer.supplierSku} readOnly disabled />
            </label>
            <label className="field">
              <span>Категория</span>
              <input value={product?.category ?? "—"} readOnly disabled />
            </label>
            <label className="field">
              <span>Единица продажи</span>
              <input value={offer.packaging.sellUnit.label} readOnly disabled />
            </label>
            <label className="field">
              <span>Точный коэффициент к базовой единице</span>
              <input
                value={`${baseUnits} ${offer.packaging.sellUnit.packSize.baseUnit}`}
                readOnly
                disabled
              />
              <small>Не смешивать с шагом заказа.</small>
            </label>
            <label className="field">
              <span>Цена за упаковку, ₸</span>
              <input
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                disabled={!canEdit}
              />
            </label>
            <label className="field">
              <span>Цена за {offer.packaging.sellUnit.packSize.baseUnit}</span>
              <input
                value={
                  perUnit?.comparable
                    ? `${formatMoney(money(perUnit.perBaseUnitMinor))}${
                        perUnit.exactlyDivisible ? "" : " (округлено)"
                      }`
                    : "Точный пересчёт недоступен"
                }
                readOnly
                disabled
              />
              <small>Вычисляется из цены и точного размера упаковки.</small>
            </label>
            <label className="field">
              <span>Минимум, упаковок</span>
              <input value={offer.packaging.moq} readOnly disabled />
            </label>
            <label className="field">
              <span>Шаг заказа, упаковок</span>
              <input value={offer.packaging.orderStep} readOnly disabled />
            </label>
            <label className="field">
              <span>Наличие</span>
              <select
                value={availability}
                onChange={(e) =>
                  setAvailability(e.target.value as AvailabilityStatus | "")
                }
                disabled={!canEdit}
              >
                <option value="">— не указано —</option>
                <option value="in_stock">В наличии</option>
                <option value="low_stock">Мало</option>
                <option value="out_of_stock">Нет в наличии</option>
                <option value="on_request">Под заказ</option>
              </select>
              <small>{availabilityLabel(offer.availability)}</small>
            </label>
            <label className="field">
              <span>Цена действует до</span>
              <input value={offer.priceValidUntil ?? "Не указано"} readOnly disabled />
            </label>
          </div>

          {canEdit ? (
            <div className="action-row mt">
              <Button variant="primary" onClick={savePrice}>
                Сохранить цену
              </Button>
              <Button variant="outline" onClick={saveAvailability}>
                Сохранить наличие
              </Button>
            </div>
          ) : null}

          <Notice tone="info">
            Публикация и отправка на проверку в локальном демо не подключены. Профиль
            поставщика не проверен, поэтому витрина остаётся черновиком. Изменение
            названия, SKU или фасовки выполняется через импорт CSV, а не этой формой.
          </Notice>
        </section>

        <aside className="stack">
          <section className="card" aria-labelledby="supplier-offer-preview">
            <h2 className="card-title" id="supplier-offer-preview">
              Предпросмотр
            </h2>
            <p className="mt16">
              <StatusBadge label="Черновик (демо)" tone="demo" />
            </p>
            <div className="costrow mt16">
              <span>Цена</span>
              <strong>
                <MoneyText value={offer.pricePerSellUnit.value} />
              </strong>
            </div>
            <div className="costrow">
              <span>Наличие</span>
              <span>{availabilityLabel(offer.availability)}</span>
            </div>
            <p className="muted small mt16">{describePackaging(offer)}</p>
            <p className="muted small">
              Цена обновлена: {formatObservedAt(offer.pricePerSellUnit.observedAt)} ·{" "}
              {freshness.price.state === "fresh"
                ? "актуальна"
                : freshness.price.state === "stale"
                  ? "устарела"
                  : "неизвестно"}
            </p>
            <p className="muted small">
              Наличие обновлено: {formatObservedAt(offer.availability.observedAt)}
            </p>
          </section>
          <Notice tone="info">
            Подтверждение бизнес-профиля не подтверждает характеристики, качество или
            пищевую безопасность товара.
          </Notice>
        </aside>
      </div>
    </div>
  );
}
