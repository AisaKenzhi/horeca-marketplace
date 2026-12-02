/**
 * DESIGN-SUPPLIER-01: respond to one own suborder.
 *
 * The supplier sees only their branch. A response is a new revision and never
 * replaces the buyer's conditions until the buyer accepts that exact revision.
 * Quantity and price are validated as integers before the repository call; the
 * repository still re-checks role, ownership and expectedVersion.
 */
import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useApp } from "@/app/store";
import {
  Button,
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
import { money } from "@/domain/money";
import type { RevisionLineInput } from "@/domain/revisions";
import { suborderGoods } from "@/features/buyer/procurementGoods";
import {
  actingSupplierId,
  assemblyRoute,
  currentRevision,
  findOwnSuborder,
  formatObservedAt,
  supplierOrderLines,
} from "@/features/supplier/supplierData";
import {
  SupplierNoAccess,
  SupplierRecordNotFound,
} from "@/features/supplier/SupplierSafeStates";

interface DraftLine {
  readonly offerId: string;
  readonly title: string;
  readonly sellUnitLabel: string;
  readonly quantityBefore: number;
  readonly priceBefore: number | null;
  /** Proposed values from a pending revision, shown read-only. */
  readonly proposedQuantity: number | null;
  readonly proposedPrice: number | null;
  readonly changeLabel: string;
  quantity: string;
  price: string;
}

function draftsFromLines(
  lines: ReturnType<typeof supplierOrderLines>,
): readonly DraftLine[] {
  return lines.map((line) => ({
    offerId: line.offerId,
    title: line.title,
    sellUnitLabel: line.sellUnitLabel,
    quantityBefore: line.quantity,
    priceBefore: line.price?.amount ?? null,
    proposedQuantity: line.proposedQuantity,
    proposedPrice: line.proposedPrice?.amount ?? null,
    changeLabel: line.changeLabel,
    quantity: String(line.quantity),
    price: line.price ? String(line.price.amount) : "",
  }));
}

export function SupplierOrderDetail(): ReactNode {
  const { suborderId } = useParams();
  const { state, repo, session, membership } = useApp();
  const supplierId = actingSupplierId(membership);
  const suborder = findOwnSuborder(state, supplierId, suborderId);
  const [drafts, setDrafts] = useState<readonly DraftLine[] | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (supplierId === null) return <SupplierNoAccess />;
  if (!suborder) return <SupplierRecordNotFound backTo="/supplier/orders" />;
  const activeSuborder = suborder;

  const revision = currentRevision(state, suborder);
  const lines = supplierOrderLines(state, suborder, revision);
  const editable =
    canRespondToSuborder(membership, supplierId) &&
    activeSuborder.status === "awaiting_supplier" &&
    revision !== null;
  const canRespond = canRespondToSuborder(membership, supplierId);
  const goods = suborderGoods(suborder, state.revisions);
  const location = state.buyerLocations.find(
    (item) => item.id === activeSuborder.locationId,
  );
  const rows = drafts ?? draftsFromLines(lines);

  function updateRow(offerId: string, field: "quantity" | "price", value: string): void {
    setDrafts(
      rows.map((row) => (row.offerId === offerId ? { ...row, [field]: value } : row)),
    );
  }

  function propose(): void {
    setError(null);
    setMessage(null);
    if (!revision) return;
    const parsed: { row: DraftLine; quantity: number; price: number }[] = [];
    for (const row of rows) {
      const quantity = Number(row.quantity);
      const price = Number(row.price);
      if (!Number.isInteger(quantity) || quantity <= 0) {
        setError(`«${row.title}»: количество должно быть целым положительным числом.`);
        return;
      }
      if (!Number.isInteger(price) || price <= 0) {
        setError(`«${row.title}»: цена должна быть целым положительным числом тенге.`);
        return;
      }
      parsed.push({ row, quantity, price });
    }
    if (!reason.trim()) {
      setError("Опишите причину изменения — покупатель увидит её в редакции.");
      return;
    }
    const changed = parsed.some(
      ({ row, quantity, price }) =>
        quantity !== row.quantityBefore || price !== row.priceBefore,
    );
    if (!changed) {
      setError(
        "Ничего не изменено. Для подтверждения исходных условий используйте «Подтвердить без изменений».",
      );
      return;
    }
    const nextLines: RevisionLineInput[] = parsed.map(({ row, quantity, price }) => {
      const quantityChanged = quantity !== row.quantityBefore;
      const priceChanged = price !== row.priceBefore;
      return {
        offerId: row.offerId,
        changeKind:
          quantityChanged || priceChanged
            ? quantityChanged
              ? "quantity_changed"
              : "price_changed"
            : "unchanged",
        quantityBefore: row.quantityBefore,
        quantityAfter: quantity,
        priceBefore: row.priceBefore === null ? null : money(row.priceBefore),
        priceAfter: money(price),
        sellUnitLabelBefore: row.sellUnitLabel,
        sellUnitLabelAfter: row.sellUnitLabel,
        substitutedFromOfferId: null,
        substitutedToOfferId: null,
        reasonDemo: quantityChanged || priceChanged ? reason.trim() : "",
      };
    });
    try {
      repo.proposeChange(
        session,
        activeSuborder.id,
        nextLines,
        null,
        activeSuborder.version,
      );
      setDrafts(null);
      setReason("");
      setMessage("Редакция отправлена покупателю. Старые условия действуют до решения.");
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  function confirmNoChange(): void {
    setError(null);
    setMessage(null);
    try {
      repo.confirmSuborderNoChange(session, activeSuborder.id, activeSuborder.version);
      setMessage("Заявка подтверждена без изменений.");
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  function cancel(): void {
    setError(null);
    setMessage(null);
    try {
      repo.cancelSuborder(
        session,
        activeSuborder.id,
        "Отменено поставщиком (демо)",
        activeSuborder.version,
      );
      setMessage("Подзаказ отменён. Это не влияет на соседние группы.");
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Кабинет поставщика"
        title={`Заявка ${activeSuborder.id}`}
        description={`Только ваша группа · ${lines.length} ${
          lines.length === 1 ? "позиция" : "позиции"
        } · редакция ${revision?.revisionNumber ?? "—"}. Соседние поставщики недоступны.`}
        actions={
          <div className="action-row">
            {assemblyRoute(activeSuborder) ? (
              <Link className="btn btn-primary" to={assemblyRoute(activeSuborder)!}>
                К сборке
              </Link>
            ) : null}
            <Link className="btn btn-ghost" to="/supplier/orders">
              Все заявки
            </Link>
          </div>
        }
      />

      {message ? <Notice tone="success">{message}</Notice> : null}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="two-col">
        <section className="card" aria-labelledby="supplier-response-heading">
          <div className="between wrap">
            <h2 className="card-title" id="supplier-response-heading">
              Ответ по строкам
            </h2>
            <StatusPill
              label={SUBORDER_STATUS_LABELS[activeSuborder.status]}
              tone={activeSuborder.status === "awaiting_supplier" ? "info" : "warn"}
            />
          </div>

          {lines.length === 0 ? (
            <Notice tone="warn">
              В этой группе нет сохранённых строк. Ответить нельзя.
            </Notice>
          ) : (
            <>
              {activeSuborder.status === "awaiting_buyer_decision" ? (
                <Notice tone="info">
                  Отправленная редакция ждёт решения покупателя. Ниже показаны
                  предложенные значения, но действуют прежние условия — до принятия новой
                  редакции.
                </Notice>
              ) : null}
              <div className="table-wrap mt16" role="region" aria-label="Строки заявки">
                <table className="table">
                  <caption className="sr-only">Строки заявки поставщика</caption>
                  <thead>
                    <tr>
                      <th scope="col">Товар</th>
                      <th scope="col">Запрошено</th>
                      <th scope="col">Доступно (предложение)</th>
                      <th scope="col">Цена за упаковку, ₸</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.offerId}>
                        <td data-label="Товар">
                          <strong>{row.title}</strong>
                          <span className="sub">{row.sellUnitLabel}</span>
                        </td>
                        <td data-label="Запрошено">{row.quantityBefore}</td>
                        <td data-label="Доступно (предложение)">
                          {editable ? (
                            <>
                              <label className="sr-only" htmlFor={`qty-${row.offerId}`}>
                                Доступное количество: {row.title}
                              </label>
                              <input
                                id={`qty-${row.offerId}`}
                                type="number"
                                min={1}
                                step={1}
                                inputMode="numeric"
                                value={row.quantity}
                                onChange={(e) =>
                                  updateRow(row.offerId, "quantity", e.target.value)
                                }
                              />
                            </>
                          ) : (
                            <>
                              {row.proposedQuantity ?? row.quantityBefore}
                              <span className="sub">{row.changeLabel}</span>
                            </>
                          )}
                        </td>
                        <td data-label="Цена за упаковку, ₸">
                          {editable ? (
                            <>
                              <label className="sr-only" htmlFor={`price-${row.offerId}`}>
                                Цена за упаковку: {row.title}
                              </label>
                              <input
                                id={`price-${row.offerId}`}
                                type="number"
                                min={1}
                                step={1}
                                inputMode="numeric"
                                value={row.price}
                                onChange={(e) =>
                                  updateRow(row.offerId, "price", e.target.value)
                                }
                              />
                            </>
                          ) : row.proposedPrice !== null ? (
                            <>
                              {row.proposedPrice}
                              {row.priceBefore !== null &&
                              row.priceBefore !== row.proposedPrice ? (
                                <span className="sub">было {row.priceBefore} ₸</span>
                              ) : null}
                            </>
                          ) : row.priceBefore === null ? (
                            "Не определена"
                          ) : (
                            row.priceBefore
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {editable ? (
            <>
              <label className="field mt">
                <span>Причина изменения</span>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  placeholder="Например: доступно 2 упаковки из 3 — предлагаем уменьшить количество."
                />
              </label>
              <Notice tone="info">
                Изменение отправляется новой редакцией. До явного согласия покупателя
                старые условия не заменяются.
              </Notice>
              <div className="action-row mt">
                <Button variant="primary" onClick={propose}>
                  Предложить редакцию {(revision?.revisionNumber ?? 1) + 1}
                </Button>
                <Button variant="ghost" onClick={confirmNoChange}>
                  Подтвердить без изменений
                </Button>
                <Button variant="danger" onClick={cancel}>
                  Отменить этот подзаказ
                </Button>
              </div>
            </>
          ) : (
            <Notice tone="info">
              {canRespond
                ? "Ответ доступен только для новой заявки. Текущая редакция уже отправлена покупателю."
                : "Ваша демо-роль не может отвечать на подзаказы (только просмотр)."}
            </Notice>
          )}
        </section>

        <aside className="stack">
          <section className="card" aria-labelledby="supplier-terms-heading">
            <h2 className="card-title" id="supplier-terms-heading">
              Условия группы
            </h2>
            <div className="costrow mt16">
              <span>Товары исходно</span>
              <strong>
                {goods ? <MoneyText value={goods} /> : "Сумма не определена"}
              </strong>
            </div>
            <div className="costrow">
              <span>Доставка</span>
              <span>Не определена</span>
            </div>
            <div className="costrow">
              <span>Точка</span>
              <span>{location?.name ?? "Не указана"}</span>
            </div>
            <div className="costrow">
              <span>Зона</span>
              <span>{location?.deliveryZone ?? "Не определена"}</span>
            </div>
            <p className="muted small mt16">
              Получена: {formatObservedAt(activeSuborder.createdAt)}
            </p>
          </section>

          <section className="card" aria-labelledby="supplier-statuses-heading">
            <h2 className="card-title" id="supplier-statuses-heading">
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
          </section>
        </aside>
      </div>
    </div>
  );
}
