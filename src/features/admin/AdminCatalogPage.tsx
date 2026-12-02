/**
 * DESIGN-ADMIN-01 catalog review.
 *
 * Publication, price freshness and availability freshness are three separate
 * axes. The screen never marks a product as safe, certified or reserved, and it
 * never presents a stale/unknown observation as current.
 */
import { useMemo, type ReactNode } from "react";
import {
  DataTable,
  EmptyState,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import { AVAILABILITY_LABELS } from "@/domain/freshness";
import { AdminDataError, DisabledAction } from "./AdminStates";
import {
  adminCatalogRows,
  formatAdminDate,
  formatAdminPrice,
  freshnessNote,
  type AdminCatalogRow,
} from "./adminData";
import type { AdminPageData } from "./adminTypes";

function priceLabel(row: AdminCatalogRow): string {
  if (row.price.state === "fresh") return "Цена актуальна";
  if (row.price.state === "stale") return "Цена устарела — нужно подтвердить";
  return "Время обновления неизвестно";
}

function availabilityLabel(row: AdminCatalogRow): string {
  if (row.availability === "unknown") return "Наличие не указано";
  const label = AVAILABILITY_LABELS[row.availability];
  if (row.availabilityFreshness.state === "stale") {
    return `Требует проверки: было «${label}»`;
  }
  if (row.availabilityFreshness.state === "unknown") return "Наличие не подтверждено";
  return label;
}

export function AdminCatalogPage({
  data,
  nowIso,
}: {
  readonly data: AdminPageData;
  readonly nowIso: string;
}): ReactNode {
  const { overview, loading, error, onRetry } = data;
  const rows = useMemo(
    () => adminCatalogRows(overview?.snapshot, nowIso),
    [overview, nowIso],
  );

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Администратор · локальный контур"
        title="Каталог на проверке"
        description="Публикация и актуальность наблюдений — разные оси. Решение по товару не заменяет проверку поставщика."
      />

      <Notice tone="info">
        Показывать основание публикации и актуальность наблюдений. Не маркировать товар
        как безопасный, сертифицированный или зарезервированный.
      </Notice>

      {error ? <AdminDataError message={error} onRetry={onRetry} /> : null}
      {loading ? (
        <p className="loading" role="status">
          Загружаем предложения…
        </p>
      ) : null}

      {!overview ? (
        loading ? null : (
          <EmptyState message="Данные ещё не загружены." />
        )
      ) : rows.length === 0 ? (
        <EmptyState message="Видимых предложений каталога нет." />
      ) : (
        <DataTable label="Предложения на проверке">
          <caption className="sr-only">
            Предложения, видимые текущей учётной записи
          </caption>
          <thead>
            <tr>
              <th scope="col">Предложение</th>
              <th scope="col">Источник</th>
              <th scope="col">Редакция</th>
              <th scope="col">Публикация</th>
              <th scope="col">Цена</th>
              <th scope="col">Наличие</th>
              <th scope="col">Действие</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td data-label="Предложение">{row.title}</td>
                <td data-label="Источник">{row.supplierName}</td>
                <td data-label="Редакция">v{row.version}</td>
                <td data-label="Публикация">
                  <StatusBadge
                    label={row.isPublished ? "Опубликовано" : "Черновик"}
                    tone={row.isPublished ? "success" : "neutral"}
                  />
                </td>
                <td data-label="Цена">
                  {formatAdminPrice(row.priceAmount)}
                  <span className="sub">
                    {priceLabel(row)} · {formatAdminDate(row.priceObservedAt)}
                  </span>
                </td>
                <td data-label="Наличие">
                  {availabilityLabel(row)}
                  <span className="sub">
                    {freshnessNote(row.availabilityFreshness)} ·{" "}
                    {formatAdminDate(row.availabilityObservedAt)}
                  </span>
                </td>
                <td data-label="Действие">
                  <DisabledAction
                    label="Запросить исправление"
                    reason="Решение по каталогу не подключено в локальном демо: доступен только просмотр."
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <Notice tone="warn">
        Одобрение профиля поставщика не публикует товар автоматически. В локальном контуре
        нет действия публикации, исправления или снятия с публикации.
      </Notice>
    </div>
  );
}
