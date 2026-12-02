/**
 * DESIGN-ADMIN-01 organizations: RLS-visible summary only.
 *
 * The administrator does not become a buyer or supplier to open a detail view.
 * A row without a connected detail screen says so explicitly.
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  DataTable,
  EmptyState,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import type { StatusTone } from "@/components/primitives";
import type { VerificationStatus } from "@/data/supabase/database.types";
import { membershipRoleLabel } from "@/features/account/roleLabels";
import { AdminDataError, DisabledAction } from "./AdminStates";
import { accessLabel, adminOrganizations, verificationLabel } from "./adminData";
import type { AdminPageData } from "./adminTypes";

function verificationTone(status: VerificationStatus | null): StatusTone {
  if (status === "pending") return "warning";
  if (status === "approved") return "success";
  if (status === "rejected") return "error";
  return "neutral";
}

export function AdminOrganizationsPage({
  data,
}: {
  readonly data: AdminPageData;
}): ReactNode {
  const { overview, loading, error, onRetry } = data;
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"" | "buyer" | "supplier">("");

  const rows = useMemo(() => adminOrganizations(overview?.snapshot), [overview]);
  const visible = rows.filter((row) => {
    if (type && row.type !== type) return false;
    const normalized = query.trim().toLocaleLowerCase("ru");
    return (
      normalized.length === 0 || row.name.toLocaleLowerCase("ru").includes(normalized)
    );
  });

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Администратор · локальный контур"
        title="Организации"
        description="Профиль организации, участники и решение о доступе — отдельные сущности. Здесь только сводка, доступная через RLS."
      />

      {error ? <AdminDataError message={error} onRetry={onRetry} /> : null}
      {loading ? (
        <p className="loading" role="status">
          Загружаем организации…
        </p>
      ) : null}

      <div className="filters">
        <div className="search">
          <input
            aria-label="Поиск организаций"
            placeholder="Название организации"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <select
          aria-label="Тип организации"
          value={type}
          onChange={(event) =>
            setType(
              event.target.value === "buyer" || event.target.value === "supplier"
                ? event.target.value
                : "",
            )
          }
        >
          <option value="">Все типы</option>
          <option value="buyer">Покупатель</option>
          <option value="supplier">Поставщик</option>
        </select>
      </div>

      {!overview ? (
        loading ? null : (
          <EmptyState message="Данные ещё не загружены." />
        )
      ) : visible.length === 0 ? (
        <EmptyState message="По этому фильтру организаций нет." />
      ) : (
        <DataTable label="Организации и доступ">
          <caption className="sr-only">
            Организации, видимые текущей учётной записи
          </caption>
          <thead>
            <tr>
              <th scope="col">Организация</th>
              <th scope="col">Тип</th>
              <th scope="col">Моя роль</th>
              <th scope="col">Проверка</th>
              <th scope="col">Доступ</th>
              <th scope="col">Действие</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.id}>
                <td data-label="Организация">{row.name}</td>
                <td data-label="Тип">
                  {row.type === "buyer" ? "Покупатель" : "Поставщик"}
                </td>
                <td data-label="Моя роль">{membershipRoleLabel(row.role)}</td>
                <td data-label="Проверка">
                  <StatusBadge
                    label={verificationLabel(row.verification)}
                    tone={verificationTone(row.verification)}
                  />
                </td>
                <td data-label="Доступ">{accessLabel(row)}</td>
                <td data-label="Действие">
                  {row.isPendingSupplier ? (
                    <Link className="btn btn-outline" to={`/admin/moderation/${row.id}`}>
                      Проверить
                    </Link>
                  ) : (
                    <DisabledAction
                      label="Нет экрана этой записи"
                      reason="Детальный экран организации не подключён в локальном демо."
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <Notice tone="info">
        Тип организации и роль назначены базой. Администратор не становится покупателем
        или поставщиком для просмотра деталей и не меняет роли из клиентских metadata.
      </Notice>
    </div>
  );
}
