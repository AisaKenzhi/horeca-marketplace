import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import { EmptyState, Notice, StatusPill } from "@/components/primitives";
import {
  FULFILLMENT_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  SUBORDER_STATUS_LABELS,
} from "@/domain/orderLifecycle";
import { canManageProcurement, visibleSubordersForBuyer } from "@/domain/authorization";
import { addMoney, formatMoney, zero, type Money } from "@/domain/money";
import { formatProcurementDate, suborderGoods } from "@/features/buyer/procurementGoods";
import type {
  BuyerLocation,
  ParentProcurement,
  SupplierSuborder,
} from "@/domain/entities";

type StatusTone = "neutral" | "info" | "warn" | "ok" | "bad";

function statusTone(status: string): StatusTone {
  switch (status) {
    case "confirmed":
    case "partially_confirmed":
      return "ok";
    case "awaiting_buyer_decision":
    case "change_proposed":
      return "warn";
    case "rejected":
    case "cancelled":
    case "expired":
      return "bad";
    default:
      return "info";
  }
}

const TERMINAL: ReadonlySet<string> = new Set(["rejected", "expired", "cancelled"]);

const PROCUREMENT_STATUS_LABELS: Record<ParentProcurement["status"], string> = {
  draft: "Черновик",
  awaiting_supplier: "Ожидает ответа поставщика",
  awaiting_buyer_decision: "Ожидает решения покупателя",
  confirmed: "Подтверждено",
  partially_confirmed: "Подтверждено частично",
  rejected: "Отклонено",
  expired: "Истекло",
  cancelled: "Отменено",
};

function needsDecision(suborder: SupplierSuborder): boolean {
  return (
    suborder.status === "awaiting_buyer_decision" || suborder.status === "change_proposed"
  );
}

function isFinished(suborder: SupplierSuborder): boolean {
  return TERMINAL.has(suborder.status) || suborder.fulfillmentStatus === "completed";
}

type ProcurementTab = "all" | "decision" | "receiving";

export function BuyerProcurement(): ReactNode {
  const { state, repo, session, membership, messages } = useApp();
  const m = messages.procurement;
  const [tab, setTab] = useState<ProcurementTab>("all");

  const locationsById = useMemo(
    () =>
      new Map<string, BuyerLocation>(
        state.buyerLocations.map((l) => [l.id as string, l]),
      ),
    [state.buyerLocations],
  );

  const visible = useMemo(
    () => visibleSubordersForBuyer(membership, state.suborders, locationsById),
    [state.suborders, membership, locationsById],
  );

  const byProcurement = useMemo(() => {
    const map = new Map<string, SupplierSuborder[]>();
    for (const s of visible) {
      const arr = map.get(s.procurementId) ?? [];
      arr.push(s);
      map.set(s.procurementId, arr);
    }
    return map;
  }, [visible]);

  const decisionCount = visible.filter(needsDecision).length;
  const activeCount = visible.filter((s) => !needsDecision(s) && !isFinished(s)).length;
  const finishedCount = visible.filter(isFinished).length;

  const filterSuborders = (
    suborders: readonly SupplierSuborder[],
  ): SupplierSuborder[] => {
    if (tab === "decision") return suborders.filter(needsDecision);
    if (tab === "receiving") {
      return suborders.filter(
        (s) => s.fulfillmentStatus === "receiving" || s.fulfillmentStatus === "completed",
      );
    }
    return [...suborders];
  };

  const cards = [...byProcurement.entries()]
    .map(([procurementId, suborders]) => ({
      procurementId,
      suborders: filterSuborders(suborders),
    }))
    .filter((card) => card.suborders.length > 0);

  if (byProcurement.size === 0) {
    return (
      <div className="stack">
        <div className="pagehead">
          <div className="pagehead-text">
            <p className="eyebrow">Закупки · локальный пример</p>
            <h1>{m.title}</h1>
            <p className="pagehead-lead">{m.lead}</p>
          </div>
          <div className="pagehead-actions">
            <Link className="btn btn-primary" to="/catalog">
              {m.newProcurement}
            </Link>
          </div>
        </div>
        <section className="card">
          <EmptyState message="Закупок пока нет (демо). Соберите корзину и отправьте её." />
        </section>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="pagehead">
        <div className="pagehead-text">
          <p className="eyebrow">Закупки · локальный пример</p>
          <h1>{m.title}</h1>
          <p className="pagehead-lead">{m.lead}</p>
        </div>
        <div className="pagehead-actions">
          <Link className="btn btn-primary" to="/catalog">
            {m.newProcurement}
          </Link>
        </div>
      </div>

      <div className="summary" role="group" aria-label={m.statsLabel}>
        <div className={`stat ${decisionCount > 0 ? "highlight" : ""}`}>
          <p className="eyebrow">{m.statsDecision}</p>
          <p className="value">{decisionCount}</p>
          <p className="label">{m.statsDecisionHint}</p>
        </div>
        <div className="stat">
          <p className="eyebrow">{m.statsActive}</p>
          <p className="value">{activeCount}</p>
          <p className="label">{m.statsActiveHint}</p>
        </div>
        <div className="stat">
          <p className="eyebrow">{m.statsDone}</p>
          <p className="value">{finishedCount}</p>
          <p className="label">{m.statsDoneHint}</p>
        </div>
      </div>

      <div className="tabs" role="group" aria-label={m.tabsLabel}>
        <button
          type="button"
          className={`tab ${tab === "all" ? "active" : ""}`}
          aria-pressed={tab === "all"}
          onClick={() => setTab("all")}
        >
          {m.tabAll}
        </button>
        <button
          type="button"
          className={`tab ${tab === "decision" ? "active" : ""}`}
          aria-pressed={tab === "decision"}
          onClick={() => setTab("decision")}
        >
          {decisionCount > 0 ? `${m.tabDecision} · ${decisionCount}` : m.tabDecision}
        </button>
        <button
          type="button"
          className={`tab ${tab === "receiving" ? "active" : ""}`}
          aria-pressed={tab === "receiving"}
          onClick={() => setTab("receiving")}
        >
          {m.tabReceiving}
        </button>
      </div>

      {cards.length === 0 ? (
        <section className="card">
          <p className="muted" role="status">
            {m.noneInFilter}
          </p>
        </section>
      ) : null}

      {cards.map(({ procurementId, suborders }) => {
        const parent = repo.getVisibleParent(session, procurementId);
        const location = parent
          ? state.buyerLocations.find((l) => l.id === parent.locationId)
          : undefined;
        const groupTotal = suborders
          .map((s) => suborderGoods(s, state.revisions))
          .reduce<Money | null>(
            (sum, value) =>
              value === null || sum === null ? null : addMoney(sum, value),
            zero(),
          );
        return (
          <section
            className="card"
            key={procurementId}
            aria-labelledby={`proc-${procurementId}`}
          >
            <div className="between">
              <div>
                <p className="eyebrow">Закупка · {m.subordersLabel}</p>
                <h2 id={`proc-${procurementId}`}>
                  {m.parentLabel}: {procurementId}
                </h2>
                <p className="muted small">
                  {formatProcurementDate(
                    parent?.createdAt ?? suborders[0]?.createdAt ?? "",
                  )}{" "}
                  · {location?.name ?? "точка не указана"} · {m.subordersLabel}:{" "}
                  {suborders.length}
                </p>
              </div>
              <StatusPill
                label={parent ? PROCUREMENT_STATUS_LABELS[parent.status] : "—"}
                tone={parent ? statusTone(parent.status) : "neutral"}
              />
            </div>

            <div className="table-wrap">
              <table className="table">
                <caption className="sr-only">{m.subordersLabel}</caption>
                <thead>
                  <tr>
                    <th scope="col">{m.colSupplier}</th>
                    <th scope="col">{m.colState}</th>
                    <th scope="col">{m.colGoods}</th>
                    <th scope="col">{m.colAction}</th>
                  </tr>
                </thead>
                <tbody>
                  {suborders.map((s) => {
                    const supplier = state.suppliers.find((x) => x.id === s.supplierId);
                    const goods = suborderGoods(s, state.revisions);
                    return (
                      <tr key={s.id} className="suborder-item">
                        <td data-label={m.colSupplier}>
                          <strong>{supplier?.displayName ?? "—"}</strong>
                          <span className="sub">
                            {m.groupLabel} · {s.id}
                          </span>
                        </td>
                        <td data-label={m.colState}>
                          <div className="pill-row">
                            <StatusPill
                              label={`${messages.statuses.agreement}: ${SUBORDER_STATUS_LABELS[s.status]}`}
                              tone={statusTone(s.status)}
                            />
                            <StatusPill
                              label={`${messages.statuses.fulfillment}: ${FULFILLMENT_STATUS_LABELS[s.fulfillmentStatus]}`}
                              tone="neutral"
                            />
                            <StatusPill
                              label={`${messages.statuses.payment}: ${PAYMENT_STATUS_LABELS[s.paymentStatus]}`}
                              tone="neutral"
                            />
                          </div>
                        </td>
                        <td data-label={m.colGoods}>
                          {goods ? (
                            <MoneyTextInline value={goods} />
                          ) : (
                            <span className="muted">{m.goodsUnknown}</span>
                          )}
                        </td>
                        <td data-label={m.colAction}>
                          <Link
                            className="btn btn-ghost"
                            to={`/procurement/${procurementId}?sub=${s.id}`}
                          >
                            {m.open}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="muted small">
              {groupTotal
                ? `${m.goodsTotalLabel}: ${formatMoney(groupTotal)} · ${m.summaryNotOneBill}`
                : m.summaryNotOneBill}
            </p>
          </section>
        );
      })}

      {!canManageProcurement(membership, membership.orgId) ? (
        <Notice tone="info">
          Эта демо-роль в режиме просмотра. Действия по закупке недоступны.
        </Notice>
      ) : null}
    </div>
  );
}

/** Tiny local money renderer to avoid importing the money primitive twice. */
function MoneyTextInline({ value }: { readonly value: Money }): ReactNode {
  return <span className="nowrap">{formatMoney(value)}</span>;
}
