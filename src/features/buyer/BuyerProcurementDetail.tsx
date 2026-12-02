import { useMemo, useState, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useApp } from "@/app/store";
import {
  EmptyState,
  MoneyText,
  Notice,
  Section,
  StatusPill,
} from "@/components/primitives";
import { Icon } from "@/components/icons";
import {
  FULFILLMENT_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  SUBORDER_STATUS_LABELS,
} from "@/domain/orderLifecycle";
import { canCancelSuborder, canManageProcurement } from "@/domain/authorization";
import { describeFlaggedReason } from "@/domain/reorder";
import { toSafeError } from "@/domain/errors";
import { formatMoney, multiplyMoney } from "@/domain/money";
import { DeliveryDisclosure } from "@/features/delivery/DeliveryDisclosure";
import { ReceivingRecord } from "@/features/buyer/ReceivingRecord";
import {
  formatProcurementDate,
  suborderGoods,
  suborderProposedGoods,
} from "@/features/buyer/procurementGoods";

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

interface TimelineItem {
  readonly at: string;
  readonly title: string;
  readonly detail: string;
}

export function BuyerProcurementDetail(): ReactNode {
  const { id } = useParams<{ id: string }>();
  const [search] = useSearchParams();
  const selectedSubId = search.get("sub");
  const { state, repo, session, membership, messages } = useApp();
  const m = messages.procurement;
  const [reorderMessage, setReorderMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Tenant-scoped: only suborders this membership may see inside this parent.
  // A guessed/foreign id yields an empty list and a safe not-found message.
  const suborders = id ? repo.visibleSubordersOf(session, id) : [];

  const parent = id ? repo.getVisibleParent(session, id) : undefined;

  const active = suborders.find((s) => s.id === selectedSubId) ?? suborders[0] ?? null;

  const offersById = useMemo(
    () => new Map(state.offers.map((offer) => [offer.id as string, offer])),
    [state.offers],
  );
  const suppliersById = useMemo(
    () => new Map(state.suppliers.map((supplier) => [supplier.id as string, supplier])),
    [state.suppliers],
  );

  if (!id || suborders.length === 0 || !parent || !active) {
    return (
      <Section heading={messages.procurement.heading}>
        <EmptyState message="Закупка не найдена или недоступна (демо)." />
        <Link className="btn btn-ghost" to="/procurement">
          {messages.common.back}
        </Link>
      </Section>
    );
  }

  const activeSub = active;
  const supplier = suppliersById.get(activeSub.supplierId);
  const location = state.buyerLocations.find((l) => l.id === activeSub.locationId);
  const currentRevision = state.revisions.find(
    (r) => r.id === activeSub.currentRevisionId,
  );
  const decisions = state.decisions.filter((d) => d.suborderId === activeSub.id);
  const decision = decisions.find((d) => d.revisionId === activeSub.currentRevisionId);
  const canDecide = canManageProcurement(membership, activeSub.orgId);
  const cancellable =
    canCancelSuborder(membership, activeSub) &&
    activeSub.status !== "cancelled" &&
    activeSub.status !== "rejected" &&
    activeSub.status !== "expired";

  const changedLines = (currentRevision?.lines ?? []).filter(
    (line) => line.changeKind !== "unchanged",
  );

  const timeline: TimelineItem[] = [
    {
      at: parent.createdAt,
      title: "Заявка отправлена",
      detail: `${messages.procurement.parentLabel} · локальный пример`,
    },
  ];
  if (currentRevision) {
    timeline.push({
      at: currentRevision.createdAt,
      title:
        currentRevision.author.kind === "supplier"
          ? "Новая редакция условий"
          : "Исходный запрос покупателя",
      detail: `Редакция ${currentRevision.revisionNumber} · ${
        currentRevision.author.kind === "supplier"
          ? (suppliersById.get(currentRevision.author.supplierId)?.displayName ?? "—")
          : "покупатель"
      }`,
    });
  }
  for (const record of decisions) {
    timeline.push({
      at: record.decidedAt,
      title:
        record.outcome === "accepted"
          ? "Решение: изменение принято"
          : "Решение: отклонено",
      detail: `Редакция · ${record.revisionId}`,
    });
  }
  for (const event of state.fulfillments.filter((e) => e.suborderId === activeSub.id)) {
    timeline.push({
      at: event.at,
      title: `Исполнение: ${event.toStatus ? FULFILLMENT_STATUS_LABELS[event.toStatus] : event.type}`,
      detail: "Локальный пример · реальная доставка не выполняется",
    });
  }
  timeline.sort((a, b) => b.at.localeCompare(a.at));

  const activeGoods = suborderGoods(activeSub, state.revisions);
  const activeProposedGoods =
    activeSub.status === "awaiting_buyer_decision"
      ? suborderProposedGoods(activeSub, state.revisions)
      : null;
  const allGoods = suborders.map((s) => suborderGoods(s, state.revisions));
  const anyUnknownGoods = allGoods.some((value) => value === null);

  function handleCancelBranch(): void {
    setError(null);
    try {
      repo.cancelSuborder(
        session,
        activeSub.id,
        "Отменено покупателем (демо)",
        activeSub.version,
      );
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  function handleReorder(): void {
    setError(null);
    try {
      // Persist a NEW editable draft in the buyer's basket and re-check live
      // terms. Missing/archived/unpriced items become an explicit decision list.
      const { draft, replayed } = repo.reorderIntoBasket(
        { ...session, idempotencyKey: `reorder-${activeSub.id}-${session.nowIso}` },
        activeSub.id,
      );
      if (replayed) {
        setReorderMessage("Черновик повтора уже создан. Откройте корзину.");
        return;
      }
      if (draft.summary.flagged > 0) {
        const reasons = draft.flagged
          .filter(
            (f): f is Extract<typeof f, { kind: "flagged" }> => f.kind === "flagged",
          )
          .map((f) => describeFlaggedReason(f.reason));
        setReorderMessage(
          `Черновик создан: перенесено ${draft.summary.carried}. Требуют решения: ${draft.summary.flagged}. ${reasons.join(" ")}`,
        );
      } else {
        setReorderMessage(
          `Черновик создан из ${draft.summary.carried} позиций. Цена и наличие будут перепроверены в корзине. Старые условия не воспроизводятся автоматически.`,
        );
      }
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  function handleDecide(outcome: "accepted" | "rejected"): void {
    setError(null);
    try {
      repo.buyerDecide(
        session,
        activeSub.id,
        outcome,
        outcome === "rejected" ? "Отклонено в демо" : null,
        activeSub.version,
      );
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  return (
    <div className="stack">
      <div className="pagehead">
        <div className="pagehead-text">
          <p className="eyebrow">{m.detailEyebrow}</p>
          <h1>Закупка {parent.id}</h1>
          <p className="pagehead-lead">
            {formatProcurementDate(parent.createdAt)} ·{" "}
            {location?.name ?? "точка не указана"} · редакция{" "}
            {currentRevision?.revisionNumber ?? 1}
          </p>
        </div>
        <div className="pagehead-actions">
          <button type="button" className="btn btn-ghost" onClick={handleReorder}>
            {m.reorder}
          </button>
        </div>
      </div>

      <Notice
        tone={
          activeSub.status === "awaiting_buyer_decision" ||
          activeSub.status === "change_proposed"
            ? "warn"
            : activeSub.status === "confirmed"
              ? "success"
              : activeSub.status === "rejected"
                ? "danger"
                : "info"
        }
      >
        {activeSub.status === "awaiting_buyer_decision"
          ? "Поставщик предложил изменение. Оно НЕ применяется автоматически. Примите или отклоните именно эту версию."
          : activeSub.status === "confirmed"
            ? decision?.outcome === "accepted"
              ? "Редакция принята явным решением покупателя. Это не оплата и не подтверждение реальной поставки."
              : "Поставщик подтвердил исходный запрос без изменений. Это не оплата и не подтверждение реальной поставки."
            : activeSub.status === "rejected"
              ? "Изменение отклонено. Новые условия не применены."
              : m.parentNotice}
      </Notice>

      <div className="two-col">
        <div className="stack">
          <section className="card" aria-labelledby="suborder-heading">
            <div className="between">
              <div>
                <h2 id="suborder-heading">
                  {supplier?.displayName ?? "—"} · {activeSub.id}
                </h2>
                <p className="muted small">
                  Источник: {supplier?.displayName ?? "—"} · условия независимы от
                  соседних подзаказов
                </p>
              </div>
              <StatusPill
                label={`${messages.statuses.agreement}: ${SUBORDER_STATUS_LABELS[activeSub.status]}`}
                tone={statusTone(activeSub.status)}
              />
            </div>

            <div className="divider" />

            <div className="pill-row">
              <StatusPill
                label={`${messages.statuses.fulfillment}: ${FULFILLMENT_STATUS_LABELS[activeSub.fulfillmentStatus]}`}
                tone="neutral"
              />
              <StatusPill
                label={`${messages.statuses.payment}: ${PAYMENT_STATUS_LABELS[activeSub.paymentStatus]}`}
                tone="neutral"
              />
              <span className="muted small">Версия подзаказа: {activeSub.version}</span>
            </div>

            <p className="muted small">
              Точка доставки: <strong>{location?.name ?? "не выбрана (демо)"}</strong>
              {location ? ` · зона ${location.deliveryZone}` : ""}. Продавец:{" "}
              {supplier?.displayName ?? "—"}.
            </p>

            {supplier ? (
              <DeliveryDisclosure
                supplier={supplier}
                selectedZone={location?.deliveryZone ?? null}
                context="review"
              />
            ) : (
              <p className="warn small" role="note">
                {messages.delivery.zoneUnknown} · {messages.delivery.feeUnknown}
              </p>
            )}

            {activeSub.confirmedLines ? (
              <div>
                <h3 className="subsection-title">{m.confirmedVersion}</h3>
                <div className="table-wrap">
                  <table className="table">
                    <caption className="sr-only">Подтверждённые позиции</caption>
                    <thead>
                      <tr>
                        <th scope="col">Позиция</th>
                        <th scope="col">Кол-во</th>
                        <th scope="col">Цена</th>
                        <th scope="col">Сумма</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeSub.confirmedLines.map((l) => (
                        <tr key={l.id}>
                          <td data-label="Позиция">{l.title}</td>
                          <td data-label="Кол-во">{l.quantity}</td>
                          <td data-label="Цена">
                            <MoneyText value={l.pricePerSellUnit} />
                          </td>
                          <td data-label="Сумма">
                            <MoneyText
                              value={multiplyMoney(l.pricePerSellUnit, l.quantity)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : currentRevision ? (
              <div>
                <h3 className="subsection-title">
                  {currentRevision.author.kind === "supplier"
                    ? `Предложение поставщика №${currentRevision.revisionNumber}`
                    : "Исходный запрос покупателя"}
                </h3>
                <div className="table-wrap">
                  <table className="table">
                    <caption className="sr-only">{m.proposalWasBecame}</caption>
                    <thead>
                      <tr>
                        <th scope="col">Позиция</th>
                        <th scope="col">Количество</th>
                        <th scope="col">Цена за упаковку</th>
                        <th scope="col">Сумма</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentRevision.lines.map((l) => {
                        const offer = offersById.get(l.offerId);
                        const price = l.priceAfter ?? l.priceBefore;
                        const quantity = l.quantityAfter ?? l.quantityBefore;
                        return (
                          <tr key={l.id}>
                            <td data-label="Позиция">
                              <strong>{offer?.title ?? l.offerId}</strong>
                              <span className="sub">
                                {l.sellUnitLabelAfter ?? l.sellUnitLabelBefore ?? "—"}
                              </span>
                            </td>
                            <td data-label="Количество">{quantity ?? "—"}</td>
                            <td data-label="Цена за упаковку">
                              {price ? <MoneyText value={price} /> : "—"}
                            </td>
                            <td data-label="Сумма">
                              {price && quantity !== null ? (
                                <MoneyText value={multiplyMoney(price, quantity)} />
                              ) : (
                                "—"
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            {changedLines.length > 0 && currentRevision ? (
              <div className="revision-grid">
                <div className="before">
                  <p className="label">
                    {m.revisionBefore} {currentRevision.revisionNumber - 1}
                  </p>
                  {changedLines.map((l) => (
                    <p key={l.id} className="small">
                      <strong>{offersById.get(l.offerId)?.title ?? l.offerId}</strong>
                      <br />
                      {l.quantityBefore ?? "—"} ×{" "}
                      {l.priceBefore ? formatMoney(l.priceBefore) : "—"} ·{" "}
                      {l.sellUnitLabelBefore ?? "—"}
                    </p>
                  ))}
                </div>
                <Icon name="arrow" size={18} />
                <div className="after">
                  <p className="label">
                    {m.revisionAfter} {currentRevision.revisionNumber}
                  </p>
                  {changedLines.map((l) => (
                    <p key={l.id} className="small">
                      <strong>{offersById.get(l.offerId)?.title ?? l.offerId}</strong>
                      <br />
                      {l.quantityAfter ?? "—"} ×{" "}
                      {l.priceAfter ? formatMoney(l.priceAfter) : "—"} ·{" "}
                      {l.sellUnitLabelAfter ?? "—"}
                      {l.reasonDemo ? (
                        <span className="muted small block">{l.reasonDemo}</span>
                      ) : null}
                    </p>
                  ))}
                </div>
              </div>
            ) : null}

            {changedLines.length > 0 ? (
              <p className="muted small">
                {m.revisionDifference}: условия применятся только после явного решения.
                Соседние подзаказы не меняются.
              </p>
            ) : null}

            <div className="decision-box">
              {decision ? (
                <p className="small">
                  <strong>{m.decisionRecorded}:</strong>{" "}
                  {decision.outcome === "accepted" ? "принято" : "отклонено"} ·{" "}
                  {new Date(decision.decidedAt).toLocaleString("ru-KZ")}
                  {decision.noteDemo ? ` · ${decision.noteDemo}` : ""}
                </p>
              ) : null}
              <p className="muted small">{m.revisionConsent}</p>
              {activeSub.status === "awaiting_buyer_decision" && canDecide ? (
                <div className="decision-bar">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleDecide("accepted")}
                  >
                    {m.accept}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => handleDecide("rejected")}
                  >
                    {m.reject}
                  </button>
                </div>
              ) : null}
              {decisions.length > 0 ? (
                <ul className="decision-log">
                  {decisions.map((d) => (
                    <li key={d.id}>
                      {m.decisionRecorded}:{" "}
                      {d.outcome === "accepted" ? "принято" : "отклонено"} ({d.revisionId}
                      ) · {new Date(d.decidedAt).toLocaleString("ru-KZ")}
                      {d.noteDemo ? ` · ${d.noteDemo}` : ""}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <div className="action-row">
              {cancellable ? (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={handleCancelBranch}
                >
                  {m.cancelBranch}
                </button>
              ) : null}
            </div>
            {cancellable ? <p className="muted small">{m.cancelBranchNote}</p> : null}
            {reorderMessage ? (
              <p className="info small" role="status" aria-live="polite">
                {reorderMessage}
              </p>
            ) : null}
            {error ? (
              <p className="error small" role="alert">
                {error}
              </p>
            ) : null}
          </section>

          <Section heading={m.subordersLabel} headingId="siblings-heading">
            <ul className="suborder-list">
              {suborders.map((s) => (
                <li key={s.id} className="suborder-item">
                  <span>
                    {suppliersById.get(s.supplierId)?.displayName ?? "—"} ·{" "}
                    {SUBORDER_STATUS_LABELS[s.status]}
                  </span>
                  <Link className="btn btn-ghost" to={`/procurement/${id}?sub=${s.id}`}>
                    {m.open}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="muted small">
              Изменение одного подзаказа не влияет на остальные.
            </p>
          </Section>

          <section className="two-col" aria-labelledby="fulfillment-heading">
            <section className="card">
              <div className="between">
                <h2 id="fulfillment-heading" className="card-title">
                  Приёмка · {activeSub.id}
                </h2>
                <StatusPill
                  label={FULFILLMENT_STATUS_LABELS[activeSub.fulfillmentStatus]}
                  tone="neutral"
                />
              </div>
              <p className="muted small">
                Исполнение — отдельное измерение. Оплата в прототипе не обрабатывается.
              </p>
              <ReceivingRecord suborder={activeSub} />
            </section>
            <aside className="card">
              <h3 className="subsection-title">Приёмка ≠ оплата</h3>
              <p className="muted small">
                Наблюдение о количестве не создаёт возврат денег, акт, счёт или
                автоматическое согласие с заменой.
              </p>
              <Notice tone="demo">
                Данные примера. Не вводите сведения о реальных поставках.
              </Notice>
            </aside>
          </section>
        </div>

        <aside className="stack">
          <section className="card" aria-labelledby="procurement-summary">
            <h2 id="procurement-summary" className="card-title">
              {m.summaryHeading}
            </h2>
            <div className="costrow">
              <span className="muted">Товары этой группы</span>
              <strong>
                {activeGoods ? <MoneyText value={activeGoods} /> : m.goodsUnknown}
              </strong>
            </div>
            {activeProposedGoods ? (
              <div className="costrow">
                <span className="muted">{m.proposedGoods}</span>
                <span className="muted">
                  <MoneyText value={activeProposedGoods} />
                </span>
              </div>
            ) : null}
            <div className="costrow">
              <span className="muted">{m.summaryDelivery}</span>
              <span className="muted">{m.summaryNotDefined}</span>
            </div>
            <p className="muted small">{m.summaryNotOneBill}</p>
            {anyUnknownGoods ? (
              <p className="muted small">
                По одной из групп стоимость товаров неизвестна и не показана как ноль.
              </p>
            ) : null}
          </section>

          <section className="card" aria-labelledby="procurement-events">
            <h2 id="procurement-events" className="card-title">
              {m.events}
            </h2>
            <div className="timeline">
              {timeline.map((item, index) => (
                <div className="timeline-item" key={`${item.at}-${index}`}>
                  <span className="timeline-dot" aria-hidden="true" />
                  <div>
                    <strong>{item.title}</strong>
                    <p>
                      {formatProcurementDate(item.at)} · {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>

      {!canManageProcurement(membership, membership.orgId) ? (
        <Notice tone="info">{m.readOnlyNote}</Notice>
      ) : null}
    </div>
  );
}
