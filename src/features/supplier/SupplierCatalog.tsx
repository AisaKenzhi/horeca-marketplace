/**
 * DESIGN-SUPPLIER-01: own catalog.
 *
 * Price, availability and publication are separate states. The demo storefront
 * is never presented as published. Adding a row is supported through CSV
 * import; a separate "new offer" form is not connected, and the screen says so
 * instead of showing a dead primary action.
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import {
  ButtonLink,
  DataTable,
  EmptyState,
  Field,
  MoneyText,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import { Icon } from "@/components/icons";
import { availabilityLabel, describePackaging } from "@/components/format";
import { canEditSupplierCatalog } from "@/domain/authorization";
import type {
  AvailabilityStatus,
  FreshnessState,
  TimestampedValue,
} from "@/domain/freshness";
import {
  actingSupplierId,
  formatObservedAt,
  offerFreshness,
  ownOffers,
} from "@/features/supplier/supplierData";
import { SupplierNoAccess } from "@/features/supplier/SupplierSafeStates";

function freshnessLabel(state: "fresh" | "stale" | "unknown"): string {
  if (state === "fresh") return "Цена актуальна";
  if (state === "stale") return "Цена устарела";
  return "Время обновления неизвестно";
}

/**
 * Availability is an observation, so a stale or unknown value is never
 * printed as if it were current: the screen says what it was and that it
 * needs checking.
 */
function availabilityText(
  state: FreshnessState,
  availability: TimestampedValue<AvailabilityStatus>,
): string {
  const label = availabilityLabel(availability);
  if (state === "unknown") return "Наличие не подтверждено";
  if (state === "stale") return `Требует проверки: было «${label}»`;
  return label;
}

function availabilityFreshnessLabel(state: FreshnessState): string {
  if (state === "fresh") return "актуально";
  if (state === "stale") return "устарело — нужно подтвердить";
  return "время обновления неизвестно";
}

export function SupplierCatalog(): ReactNode {
  const { state, session, membership, messages } = useApp();
  const supplierId = actingSupplierId(membership);
  const [query, setQuery] = useState("");

  const offers = useMemo(() => ownOffers(state, supplierId), [state, supplierId]);

  if (supplierId === null) return <SupplierNoAccess />;

  const canEdit = canEditSupplierCatalog(membership, supplierId);
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? offers.filter(
        (offer) =>
          offer.title.toLowerCase().includes(needle) ||
          offer.supplierSku.toLowerCase().includes(needle),
      )
    : offers;

  return (
    <div className="stack">
      <PageHeader
        title="Мой каталог"
        description="Цена, наличие и публикация — отдельные состояния предложения."
        actions={
          <ButtonLink to="/supplier/import" variant="primary">
            {messages.supplier.navImport} CSV
          </ButtonLink>
        }
      />

      <Notice tone="info">
        Новое предложение добавляется через импорт CSV. Отдельная форма добавления в
        локальном демо не подключена. Редактирование цены и наличия создаёт новую версию
        строки; уже отправленная заявка проходит отдельное согласование.
      </Notice>

      <div className="catalog-filters" role="search">
        <div className="catalog-search">
          <Icon name="search" size={18} />
          <Field
            htmlFor="supplier-catalog-search"
            label="Поиск в каталоге поставщика"
            hideLabel
            className="search-field"
          >
            <input
              id="supplier-catalog-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Название или SKU"
            />
          </Field>
        </div>
      </div>

      {offers.length === 0 ? (
        <section className="card">
          <EmptyState
            message="В демо-каталоге пока нет предложений. Загрузите CSV, чтобы добавить строки."
            action={
              <Link className="btn btn-primary" to="/supplier/import">
                Перейти к импорту
              </Link>
            }
          />
        </section>
      ) : visible.length === 0 ? (
        <section className="card">
          <EmptyState message="Ничего не нашли. Сбросьте поиск." />
        </section>
      ) : (
        <DataTable label="Каталог поставщика">
          <thead>
            <tr>
              <th scope="col">Предложение</th>
              <th scope="col">Цена за упаковку</th>
              <th scope="col">Наличие обновлено</th>
              <th scope="col">Публикация</th>
              <th scope="col">Действие</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((offer) => {
              const freshness = offerFreshness(offer, session.nowIso);
              const price = offer.pricePerSellUnit.value;
              return (
                <tr key={offer.id}>
                  <td data-label="Предложение">
                    <strong>{offer.title}</strong>
                    <span className="sub">
                      SKU {offer.supplierSku} · {describePackaging(offer)}
                    </span>
                    <span className="sub">
                      Мин. {offer.packaging.moq} · шаг {offer.packaging.orderStep}
                    </span>
                  </td>
                  <td data-label="Цена за упаковку">
                    <MoneyText value={price} />
                    <span className="sub">
                      {price ? formatObservedAt(offer.pricePerSellUnit.observedAt) : "—"}{" "}
                      · {freshnessLabel(freshness.price.state)}
                    </span>
                  </td>
                  <td data-label="Наличие обновлено">
                    {availabilityText(freshness.availability.state, offer.availability)}
                    <span className="sub">
                      {formatObservedAt(offer.availability.observedAt)} ·{" "}
                      {availabilityFreshnessLabel(freshness.availability.state)}
                    </span>
                  </td>
                  <td data-label="Публикация">
                    <StatusBadge label="Черновик (демо)" tone="demo" />
                  </td>
                  <td data-label="Действие">
                    {canEdit ? (
                      <Link
                        className="btn btn-ghost"
                        to={`/supplier/catalog/${offer.id}`}
                      >
                        Изменить
                      </Link>
                    ) : (
                      <span className="muted small">Только просмотр</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}
