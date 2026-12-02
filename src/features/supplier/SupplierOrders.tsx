/**
 * DESIGN-SUPPLIER-01: supplier orders list.
 *
 * Scoped to the acting supplier only. Sibling branches and foreign
 * procurements never appear, even by guessing an id.
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import { DataTable, EmptyState, PageHeader, StatusPill } from "@/components/primitives";
import {
  actingSupplierId,
  assemblyRoute,
  currentRevision,
  formatObservedAt,
  orderStatusLabel,
  ownSuborders,
} from "@/features/supplier/supplierData";
import { SupplierNoAccess } from "@/features/supplier/SupplierSafeStates";
import { FULFILLMENT_STATUS_LABELS } from "@/domain/orderLifecycle";
import type { SupplierSuborder } from "@/domain/entities";

type OrdersFilter = "all" | "new" | "in_progress" | "decision";

const FILTERS: readonly { id: OrdersFilter; label: string }[] = [
  { id: "all", label: "Все" },
  { id: "new", label: "Новые" },
  { id: "in_progress", label: "В работе" },
  { id: "decision", label: "На согласовании" },
];

function inProgress(suborder: SupplierSuborder): boolean {
  return assemblyRoute(suborder) !== null;
}

function matchesFilter(suborder: SupplierSuborder, filter: OrdersFilter): boolean {
  if (filter === "new") return suborder.status === "awaiting_supplier";
  if (filter === "in_progress") return inProgress(suborder);
  if (filter === "decision") {
    return (
      suborder.status === "change_proposed" ||
      suborder.status === "awaiting_buyer_decision"
    );
  }
  return true;
}

function actionFor(suborder: SupplierSuborder): { to: string; label: string } {
  const assembly = assemblyRoute(suborder);
  if (assembly) {
    return { to: assembly, label: "Сборка" };
  }
  return { to: `/supplier/orders/${suborder.id}`, label: "Рассмотреть" };
}

export function SupplierOrders(): ReactNode {
  const { state, membership } = useApp();
  const supplierId = actingSupplierId(membership);
  const [filter, setFilter] = useState<OrdersFilter>("all");

  const suborders = useMemo(
    () =>
      ownSuborders(state, supplierId)
        .slice()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state, supplierId],
  );

  if (supplierId === null) return <SupplierNoAccess />;

  const visible = suborders.filter((suborder) => matchesFilter(suborder, filter));

  return (
    <div className="stack">
      <PageHeader
        title="Заявки"
        description="Видны только группы вашей организации. Соседние поставщики недоступны."
      />

      <div className="chips" role="group" aria-label="Фильтр заявок поставщика">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`chip ${filter === item.id ? "active" : ""}`}
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
            {item.id === "new" && suborders.some((s) => s.status === "awaiting_supplier")
              ? ` · ${suborders.filter((s) => s.status === "awaiting_supplier").length}`
              : ""}
          </button>
        ))}
      </div>

      {suborders.length === 0 ? (
        <section className="card">
          <EmptyState message="Входящих демо-заявок нет. Отправьте корзину под ролью покупателя." />
        </section>
      ) : visible.length === 0 ? (
        <section className="card">
          <EmptyState message="В этом фильтре заявок нет." />
        </section>
      ) : (
        <DataTable label="Заявки поставщика">
          <thead>
            <tr>
              <th scope="col">Заявка</th>
              <th scope="col">Получена</th>
              <th scope="col">Состав</th>
              <th scope="col">Согласование</th>
              <th scope="col">Исполнение</th>
              <th scope="col">Действие</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((suborder) => {
              const revision = currentRevision(state, suborder);
              const lines =
                suborder.confirmedLines?.length ?? revision?.lines.length ?? 0;
              const action = actionFor(suborder);
              return (
                <tr key={suborder.id} className="suborder-item">
                  <td data-label="Заявка">
                    <strong>{suborder.id}</strong>
                    <span className="sub">Только ваша группа</span>
                  </td>
                  <td data-label="Получена">{formatObservedAt(suborder.createdAt)}</td>
                  <td data-label="Состав">
                    {lines} {lines === 1 ? "строка" : "строк"}
                  </td>
                  <td data-label="Согласование">
                    <StatusPill
                      label={orderStatusLabel(suborder)}
                      tone={
                        suborder.status === "awaiting_supplier"
                          ? "info"
                          : suborder.status === "awaiting_buyer_decision" ||
                              suborder.status === "change_proposed"
                            ? "warn"
                            : "ok"
                      }
                    />
                  </td>
                  <td data-label="Исполнение">
                    {FULFILLMENT_STATUS_LABELS[suborder.fulfillmentStatus]}
                  </td>{" "}
                  <td data-label="Действие">
                    <Link className="btn btn-ghost" to={action.to}>
                      {action.label}
                    </Link>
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
