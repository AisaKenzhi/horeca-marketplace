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
        <PageHeader title="Профиль поставщика" />
        <section className="card">
          <EmptyState message="Профиль поставщика не найден в демо-данных." />
        </section>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Кабинет поставщика"
        title="Профиль поставщика"
        description="Состояние профиля отдельно от публикации каталога."
        actions={<StatusBadge label="Не проверен · черновик" tone="warning" />}
      />

      <Notice tone="demo">{messages.supplier.draftStorefront}</Notice>

      <div className="two-col">
        <section className="card" aria-labelledby="supplier-public-profile">
          <h2 className="card-title" id="supplier-public-profile">
            Публичные данные
          </h2>
          <div className="formgrid mt16">
            <label className="field">
              <span>Название</span>
              <input value={supplier.displayName} readOnly disabled />
            </label>
            <label className="field">
              <span>Город / покрытие</span>
              <input value={supplier.coverageDemo} readOnly disabled />
            </label>
            <label className="field">
              <span>Категории</span>
              <input value={categories.join(", ") || "Не указаны"} readOnly disabled />
            </label>
            <label className="field">
              <span>Контакт</span>
              <input value="В прототипе не собирается" readOnly disabled />
              <small>Не вводите реальные контактные данные.</small>
            </label>
            <label className="field full">
              <span>Описание</span>
              <textarea
                value="Синтетический поставщик товаров длительного хранения для демонстрации интерфейса."
                readOnly
                disabled
                rows={3}
              />
            </label>
          </div>
          <p className="muted small mt16">
            Редактирование профиля в локальном демо не подключено. Реальные контактные и
            налоговые данные не собираются.
          </p>
        </section>

        <aside className="stack">
          <section className="card" aria-labelledby="supplier-review-progress">
            <h2 className="card-title" id="supplier-review-progress">
              Проверка профиля
            </h2>
            <ul className="list-simple mt16">
              <li>
                <strong>Данные заполнены</strong>
                <span className="muted small">Синтетический профиль</span>
              </li>
              <li>
                <strong>Проверка оператором</strong>
                <span className="muted small">Не выполнялась в демо</span>
              </li>
              <li>
                <strong>Решение</strong>
                <span className="muted small">Пока отсутствует</span>
              </li>
            </ul>
            <Notice tone="info">
              Бейдж «Проверен» не показывается без отдельного решения по профилю. Проверка
              профиля не подтверждает качество или пищевую безопасность товара.
            </Notice>
          </section>

          <section className="card">
            <h2 className="card-title">Что дальше</h2>
            <p className="muted small mt16">
              Публикация каталога и проверка профиля — разные процессы. В демо каталог
              остаётся черновиком.
            </p>
            <Link className="textlink" to="/supplier/catalog">
              Открыть мой каталог →
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
