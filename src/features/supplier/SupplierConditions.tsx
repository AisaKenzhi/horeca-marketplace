/**
 * DESIGN-SUPPLIER-01: conditions and zones.
 *
 * Minimum, free-delivery threshold, tariff, response window and zones are
 * independent. Unknown values stay unknown ("Не определено"), never 0 ₸.
 * Editing supplier-wide conditions is not connected in the local demo, so the
 * screen shows the current synthetic values read-only with an explicit reason.
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import {
  EmptyState,
  MoneyText,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import {
  actingSupplierId,
  ownOffers,
  supplierProfile,
} from "@/features/supplier/supplierData";
import { SupplierNoAccess } from "@/features/supplier/SupplierSafeStates";

export function SupplierConditions(): ReactNode {
  const { state, membership } = useApp();
  const supplierId = actingSupplierId(membership);

  if (supplierId === null) return <SupplierNoAccess />;

  const supplier = supplierProfile(state, supplierId);
  const offers = ownOffers(state, supplierId);

  if (!supplier) {
    return (
      <div className="stack">
        <PageHeader title="Условия и зоны" />
        <section className="card">
          <EmptyState message="Профиль поставщика не найден в демо-данных." />
        </section>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        title="Условия и зоны"
        description="Покрытие, стоимость и сроки не выводятся друг из друга."
        actions={
          <Link className="btn btn-ghost" to="/supplier/catalog">
            Мой каталог
          </Link>
        }
      />

      <Notice tone="info">
        В локальном демо условия поставщика не редактируются: изменение тарифа, порога или
        зон требует отдельного согласованного шага. Текущие значения синтетические.
      </Notice>

      <div className="two-even">
        <section className="card" aria-labelledby="supplier-conditions-heading">
          <h2 className="card-title" id="supplier-conditions-heading">
            Условия группы
          </h2>
          <div className="formgrid mt16">
            <label className="field">
              <span>Минимум группы, ₸</span>
              <input value={supplier.minimumOrderValue.amount} readOnly disabled />
              <small>Синтетическое значение; не заменяет MOQ строки.</small>
            </label>
            <label className="field">
              <span>Порог бесплатной доставки</span>
              <input
                value={
                  supplier.freeDeliveryThreshold
                    ? `${supplier.freeDeliveryThreshold.amount} ₸`
                    : "Не определён"
                }
                readOnly
                disabled
              />
              <small>Не подменять минимумом группы.</small>
            </label>
            <label className="field">
              <span>Стоимость доставки</span>
              <input
                value={
                  supplier.deliveryFee
                    ? `${supplier.deliveryFee.amount} ₸`
                    : "Не определена"
                }
                readOnly
                disabled
              />
              <small>Не считать нулём.</small>
            </label>
            <label className="field">
              <span>Срок ответа</span>
              <input value="Не установлен" readOnly disabled />
              <small>Не обещать SLA.</small>
            </label>
            <label className="field">
              <span>Дни доставки (демо)</span>
              <input
                value={supplier.deliveryDaysDemo.join(", ") || "Не указаны"}
                readOnly
                disabled
              />
            </label>
            <label className="field">
              <span>Окна доставки (демо)</span>
              <input
                value={supplier.deliveryWindowsDemo.join(", ") || "Не указаны"}
                readOnly
                disabled
              />
            </label>
          </div>
          <div className="costrow mt16">
            <span>Предложений в демо-каталоге</span>
            <strong>{offers.length}</strong>
          </div>
          <p className="muted small mt16">
            Изменение условий в прототипе не подключено. Минимум группы и стоимость
            доставки остаются разными полями.
          </p>
        </section>

        <section className="card" aria-labelledby="supplier-zones-heading">
          <div className="between">
            <h2 className="card-title" id="supplier-zones-heading">
              Зоны покрытия
            </h2>
            <StatusBadge label="Только примеры" tone="demo" />
          </div>
          {supplier.deliveryZones.length === 0 ? (
            <EmptyState message="Зоны покрытия не указаны: доставка не определена." />
          ) : (
            <ul className="listcard-list mt16">
              {supplier.deliveryZones.map((zone) => (
                <li className="listcard" key={zone}>
                  <div className="grow">
                    <h3 className="listcard-title">{zone}</h3>
                    <p className="muted small">Покрытие заявлено в демо-примере</p>
                  </div>
                  <StatusBadge label="Заявлено" tone="info" />
                </li>
              ))}
            </ul>
          )}
          <p className="muted small mt16">
            Точный адрес не заменяется названием города. Смена точки у покупателя требует
            новой проверки покрытия.
          </p>
          <div className="costrow">
            <span>Город / покрытие</span>
            <span>{supplier.coverageDemo}</span>
          </div>
        </section>
      </div>

      <section className="card">
        <h2 className="card-title">Порог и минимум — разные вещи</h2>
        <div className="costrow mt16">
          <span>Минимум группы</span>
          <MoneyText value={supplier.minimumOrderValue} />
        </div>
        <div className="costrow">
          <span>Бесплатная доставка от</span>
          <MoneyText value={supplier.freeDeliveryThreshold} />
        </div>
        <div className="costrow">
          <span>Тариф доставки</span>
          <MoneyText value={supplier.deliveryFee} />
        </div>
      </section>
    </div>
  );
}
