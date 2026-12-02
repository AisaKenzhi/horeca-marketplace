/**
 * DESIGN-ADMIN-01 requests: a read-only cross-organization overview.
 *
 * The administrator never intercepts the buyer's decision, never edits a line
 * silently and has no per-request privileged detail screen in the local
 * contour. "submitted" remains a request, not an order or a payment.
 */
import type { ReactNode } from "react";
import {
  DataTable,
  EmptyState,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import { AdminDataError, DisabledAction } from "./AdminStates";
import { formatAdminDate, requestStatusLabel } from "./adminData";
import type { AdminPageData } from "./adminTypes";

export function AdminRequestsPage({ data }: { readonly data: AdminPageData }): ReactNode {
  const { overview, loading, error, onRetry } = data;
  const requests = overview?.requests ?? [];
  const awaiting = requests.filter((request) => request.status === "submitted").length;

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Администратор · локальный контур"
        title="Контроль заявок"
        description="Обзор независимых групп и проблем без изменения решений покупателя."
      />

      {error ? <AdminDataError message={error} onRetry={onRetry} /> : null}
      {loading ? (
        <p className="loading" role="status">
          Загружаем видимые заявки…
        </p>
      ) : null}

      <div className="summary" role="group" aria-label="Сводка заявок">
        <div className="stat">
          <p className="eyebrow">Заявки в примере</p>
          <p className="value">{overview ? requests.length : "—"}</p>
          <p className="label">Не реальные сделки</p>
        </div>
        <div className={`stat ${awaiting > 0 ? "highlight" : ""}`}>
          <p className="eyebrow">Ожидают решения</p>
          <p className="value">{overview ? awaiting : "—"}</p>
          <p className="label">Статус submitted в демо</p>
        </div>
        <div className="stat">
          <p className="eyebrow">Конфликты версии</p>
          <p className="value">0</p>
          <p className="label">Не перезаписываем молча</p>
        </div>
      </div>

      {!overview ? (
        loading ? null : (
          <EmptyState message="Данные ещё не загружены." />
        )
      ) : requests.length === 0 ? (
        <EmptyState message="Видимых запросов нет." />
      ) : (
        <DataTable label="Видимые заявки">
          <caption className="sr-only">Заявки, видимые текущей учётной записи</caption>
          <thead>
            <tr>
              <th scope="col">Заявка</th>
              <th scope="col">Покупатель</th>
              <th scope="col">Дата</th>
              <th scope="col">Статус</th>
              <th scope="col">Строк</th>
              <th scope="col">Действие</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((request) => (
              <tr key={request.id}>
                <td data-label="Заявка">#{request.id.slice(0, 8)}</td>
                <td data-label="Покупатель">{request.organizationName}</td>
                <td data-label="Дата">{formatAdminDate(request.submittedAt)}</td>
                <td data-label="Статус">
                  <StatusBadge label={requestStatusLabel(request.status)} tone="info" />
                </td>
                <td data-label="Строк">{request.lineCount}</td>
                <td data-label="Действие">
                  <DisabledAction
                    label="Сводка не подключена"
                    reason="Отдельный server-authorized summary для администратора не подключён в локальном демо."
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <Notice tone="warn">
        Статус submitted означает запрос, а не заказ, оплату, резерв или доставку.
        Администратор не перехватывает решение покупателя и не меняет строки молча.
      </Notice>
    </div>
  );
}
