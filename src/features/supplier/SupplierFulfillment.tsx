/**
 * DESIGN-SUPPLIER-01: fulfilment for one own confirmed suborder.
 *
 * Only the agreed composition can be collected. A pending/rejected revision is
 * never collectable. Ready is not shipped and shipped is not received; the
 * screen never claims delivery or payment.
 */
import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useApp } from "@/app/store";
import {
  Button,
  EmptyState,
  MoneyText,
  Notice,
  PageHeader,
  StatusPill,
} from "@/components/primitives";
import { toSafeError } from "@/domain/errors";
import {
  FULFILLMENT_STATUS_LABELS,
  SUBORDER_STATUS_LABELS,
} from "@/domain/orderLifecycle";
import { canRespondToSuborder } from "@/domain/authorization";
import { multiplyMoney, zero, addMoney } from "@/domain/money";
import {
  actingSupplierId,
  currentRevision,
  findOwnSuborder,
  supplierOrderLines,
} from "@/features/supplier/supplierData";
import {
  SupplierNoAccess,
  SupplierRecordNotFound,
} from "@/features/supplier/SupplierSafeStates";

type NextStep = {
  readonly to: "packing" | "ready_for_handover" | "shipped";
  readonly label: string;
};

function nextStep(status: string): NextStep | null {
  if (status === "not_started") return { to: "packing", label: "Начать сборку" };
  if (status === "packing")
    return { to: "ready_for_handover", label: "Готово к передаче" };
  if (status === "ready_for_handover")
    return { to: "shipped", label: "Передать (отгрузить)" };
  return null;
}

export function SupplierFulfillment(): ReactNode {
  const { suborderId } = useParams();
  const { state, repo, session, membership } = useApp();
  const supplierId = actingSupplierId(membership);
  const suborder = findOwnSuborder(state, supplierId, suborderId);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (supplierId === null) return <SupplierNoAccess />;
  if (!suborder) return <SupplierRecordNotFound backTo="/supplier/orders" />;
  const activeSuborder = suborder;

  const revision = currentRevision(state, activeSuborder);
  const lines = supplierOrderLines(state, activeSuborder, revision);
  const canRespond = canRespondToSuborder(membership, supplierId);
  const confirmed =
    activeSuborder.status === "confirmed" ||
    activeSuborder.status === "partially_confirmed";
  const step = confirmed ? nextStep(activeSuborder.fulfillmentStatus) : null;
  const compositionTotal = lines.reduce(
    (sum, line) =>
      line.price ? addMoney(sum, multiplyMoney(line.price, line.quantity)) : sum,
    zero(),
  );

  function advance(to: NextStep["to"]): void {
    setError(null);
    setMessage(null);
    try {
      repo.advanceFulfillment(session, activeSuborder.id, to, activeSuborder.version);
      setMessage(
        to === "packing"
          ? "Сборка начата. Это не передача и не доставка."
          : to === "ready_for_handover"
            ? "Отмечено «готово к передаче». Это ещё не отгрузка."
            : "Отмечена передача. Получение подтверждает покупатель отдельно.",
      );
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Кабинет поставщика"
        title={`Сборка · ${activeSuborder.id}`}
        description="Отмечайте только согласованный состав. Передача не равна получению."
        actions={
          <Link className="btn btn-ghost" to="/supplier/orders">
            Все заявки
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
        <section className="card" aria-labelledby="supplier-composition-heading">
          <div className="between wrap">
            <h2 className="card-title" id="supplier-composition-heading">
              Комплектация
            </h2>
            <StatusPill
              label={FULFILLMENT_STATUS_LABELS[activeSuborder.fulfillmentStatus]}
              tone={activeSuborder.fulfillmentStatus === "completed" ? "ok" : "info"}
            />
          </div>

          {!confirmed ? (
            <Notice tone="warn">
              Сборка недоступна: условия ещё не подтверждены покупателем. Нельзя собирать
              непринятую редакцию.
            </Notice>
          ) : lines.length === 0 ? (
            <EmptyState message="Нет подтверждённых позиций: собирать нечего." />
          ) : (
            <>
              <div
                className="table-wrap mt16"
                role="region"
                aria-label="Согласованный состав"
              >
                <table className="table">
                  <caption className="sr-only">Согласованный состав подзаказа</caption>
                  <thead>
                    <tr>
                      <th scope="col">Товар</th>
                      <th scope="col">Количество</th>
                      <th scope="col">Цена за упаковку</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line) => (
                      <tr key={line.offerId}>
                        <td data-label="Товар">
                          <strong>{line.title}</strong>
                          <span className="sub">{line.sellUnitLabel}</span>
                        </td>
                        <td data-label="Количество">{line.quantity}</td>
                        <td data-label="Цена за упаковку">
                          <MoneyText value={line.price} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="costrow mt16">
                <span>Согласованные товары</span>
                <strong>
                  <MoneyText value={compositionTotal} />
                </strong>
              </div>
              <Notice tone="info">
                Сборка не означает передачу, доставку или оплату. Переходы доступны только
                после подтверждения согласованных условий.
              </Notice>
              {canRespond && step ? (
                <div className="action-row mt">
                  <Button variant="primary" onClick={() => advance(step.to)}>
                    {step.label}
                  </Button>
                </div>
              ) : (
                <Notice tone="neutral">
                  {canRespond
                    ? "Дальнейшие переходы для этого состояния недоступны."
                    : "Ваша демо-роль не может менять исполнение (только просмотр)."}
                </Notice>
              )}
            </>
          )}
        </section>

        <aside className="stack">
          <section className="card" aria-labelledby="supplier-fulfilment-status">
            <h2 className="card-title" id="supplier-fulfilment-status">
              Статусы отдельно
            </h2>
            <div className="costrow mt16">
              <span>Согласование</span>
              <strong>{SUBORDER_STATUS_LABELS[activeSuborder.status]}</strong>
            </div>
            <div className="costrow">
              <span>Исполнение</span>
              <span>{FULFILLMENT_STATUS_LABELS[activeSuborder.fulfillmentStatus]}</span>
            </div>
            <div className="costrow">
              <span>Оплата</span>
              <span>Не предусмотрена прототипом</span>
            </div>
            <p className="muted small mt16">
              «Готово к передаче» ≠ «отгружено» ≠ «получено». Приёмку фиксирует
              покупатель.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
