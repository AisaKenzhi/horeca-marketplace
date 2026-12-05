/**
 * DESIGN-SUPPLIER-01: supplier orders list.
 *
 * Scoped to the acting supplier only. Sibling branches and foreign
 * procurements never appear, even by guessing an id.
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import type { Messages } from "@/app/i18n";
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
import { fulfillmentStatusLabel } from "@/components/statusLabels";
import type { SupplierSuborder } from "@/domain/entities";

type OrdersFilter = "all" | "new" | "in_progress" | "decision";

const FILTERS: readonly OrdersFilter[] = ["all", "new", "in_progress", "decision"];

function filterLabel(filter: OrdersFilter, messages: Messages): string {
  switch (filter) {
    case "all":
      return messages.supplierScreens.orders.filterAll;
    case "new":
      return messages.supplierScreens.orders.filterNew;
    case "in_progress":
      return messages.supplierScreens.orders.filterInProgress;
    case "decision":
      return messages.supplierScreens.orders.filterDecision;
  }
}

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

function actionFor(
  suborder: SupplierSuborder,
  messages: Messages,
): { to: string; label: string } {
  const assembly = assemblyRoute(suborder);
  if (assembly) {
    return { to: assembly, label: messages.supplierScreens.orders.actionAssembly };
  }
  return {
    to: `/supplier/orders/${suborder.id}`,
    label: messages.supplierScreens.orders.actionReview,
  };
}

export function SupplierOrders(): ReactNode {
  const { state, membership, messages } = useApp();
  const copy = messages.supplierScreens.common;
  const orders = messages.supplierScreens.orders;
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
      <PageHeader title={orders.title} description={orders.description} />

      <div className="chips" role="group" aria-label={orders.filterAria}>
        {FILTERS.map((item) => (
          <button
            key={item}
            type="button"
            className={`chip ${filter === item ? "active" : ""}`}
            aria-pressed={filter === item}
            onClick={() => setFilter(item)}
          >
            {filterLabel(item, messages)}
            {item === "new" && suborders.some((s) => s.status === "awaiting_supplier")
              ? ` · ${suborders.filter((s) => s.status === "awaiting_supplier").length}`
              : ""}
          </button>
        ))}
      </div>

      {suborders.length === 0 ? (
        <section className="card">
          <EmptyState message={orders.emptyAll} />
        </section>
      ) : visible.length === 0 ? (
        <section className="card">
          <EmptyState message={orders.emptyFiltered} />
        </section>
      ) : (
        <DataTable label={orders.tableLabel}>
          <thead>
            <tr>
              <th scope="col">{orders.colRequest}</th>
              <th scope="col">{orders.colReceived}</th>
              <th scope="col">{orders.colComposition}</th>
              <th scope="col">{orders.colAgreement}</th>
              <th scope="col">{orders.colFulfillment}</th>
              <th scope="col">{orders.colAction}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((suborder) => {
              const revision = currentRevision(state, suborder);
              const lines =
                suborder.confirmedLines?.length ?? revision?.lines.length ?? 0;
              const action = actionFor(suborder, messages);
              return (
                <tr key={suborder.id} className="suborder-item">
                  <td data-label={orders.colRequest}>
                    <strong>{suborder.id}</strong>
                    <span className="sub">{orders.ownGroupOnly}</span>
                  </td>
                  <td data-label={orders.colReceived}>
                    {formatObservedAt(suborder.createdAt, messages)}
                  </td>
                  <td data-label={orders.colComposition}>
                    {lines} {lines === 1 ? copy.lineSingular : copy.linePlural}
                  </td>
                  <td data-label={orders.colAgreement}>
                    <StatusPill
                      label={orderStatusLabel(suborder, messages)}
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
                  <td data-label={orders.colFulfillment}>
                    {fulfillmentStatusLabel(suborder.fulfillmentStatus, messages)}
                  </td>{" "}
                  <td data-label={orders.colAction}>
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
