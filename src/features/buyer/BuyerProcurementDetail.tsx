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
  fulfillmentStatusLabel,
  paymentStatusLabel,
  suborderStatusLabel,
} from "@/components/statusLabels";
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
  const d = messages.buyerScreens.procurementDetail;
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
        <EmptyState message={d.notFound} />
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
      title: d.timelineSubmitted,
      detail: `${messages.procurement.parentLabel} · ${d.localExample}`,
    },
  ];
  if (currentRevision) {
    timeline.push({
      at: currentRevision.createdAt,
      title:
        currentRevision.author.kind === "supplier" ? d.newRevision : d.originalRequest,
      detail: `${d.revisionWord} ${currentRevision.revisionNumber} · ${
        currentRevision.author.kind === "supplier"
          ? (suppliersById.get(currentRevision.author.supplierId)?.displayName ?? "—")
          : d.buyerRole
      }`,
    });
  }
  for (const record of decisions) {
    timeline.push({
      at: record.decidedAt,
      title: record.outcome === "accepted" ? d.decisionAccepted : d.decisionRejected,
      detail: `${d.revisionWord} · ${record.revisionId}`,
    });
  }
  for (const event of state.fulfillments.filter((e) => e.suborderId === activeSub.id)) {
    timeline.push({
      at: event.at,
      title: `${d.fulfillmentPrefix} ${
        event.toStatus ? fulfillmentStatusLabel(event.toStatus, messages) : event.type
      }`,
      detail: d.fulfillmentDetail,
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
      repo.cancelSuborder(session, activeSub.id, d.cancelReason, activeSub.version);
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
        setReorderMessage(d.reorderReplayed);
        return;
      }
      if (draft.summary.flagged > 0) {
        const reasons = draft.flagged
          .filter(
            (f): f is Extract<typeof f, { kind: "flagged" }> => f.kind === "flagged",
          )
          .map((f) => describeFlaggedReason(f.reason));
        setReorderMessage(
          d.reorderFlaggedTemplate
            .replace("{count}", String(draft.summary.carried))
            .replace("{flagged}", String(draft.summary.flagged))
            .replace("{reasons}", reasons.join(" ")),
        );
      } else {
        setReorderMessage(
          d.reorderCreatedTemplate.replace("{count}", String(draft.summary.carried)),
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
        outcome === "rejected" ? d.rejectReason : null,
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
          <h1>
            {d.headingPrefix} {parent.id}
          </h1>
          <p className="pagehead-lead">
            {formatProcurementDate(parent.createdAt, messages)} ·{" "}
            {location?.name ?? messages.buyerScreens.shared.locationNotSpecified} ·{" "}
            {d.revisionWordLower} {currentRevision?.revisionNumber ?? 1}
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
          ? d.noticeProposal
          : activeSub.status === "confirmed"
            ? decision?.outcome === "accepted"
              ? d.noticeAccepted
              : d.noticeConfirmed
            : activeSub.status === "rejected"
              ? d.noticeRejected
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
                  {d.sourcePrefix} {supplier?.displayName ?? "—"} {d.sourceSuffix}
                </p>
              </div>
              <StatusPill
                label={`${messages.statuses.agreement}: ${suborderStatusLabel(activeSub.status, messages)}`}
                tone={statusTone(activeSub.status)}
              />
            </div>

            <div className="divider" />

            <div className="pill-row">
              <StatusPill
                label={`${messages.statuses.fulfillment}: ${fulfillmentStatusLabel(activeSub.fulfillmentStatus, messages)}`}
                tone="neutral"
              />
              <StatusPill
                label={`${messages.statuses.payment}: ${paymentStatusLabel(activeSub.paymentStatus, messages)}`}
                tone="neutral"
              />
              <span className="muted small">
                {d.versionPrefix} {activeSub.version}
              </span>
            </div>

            <p className="muted small">
              {d.deliveryLocationPrefix}{" "}
              <strong>{location?.name ?? d.notChosenDemo}</strong>
              {location
                ? ` · ${messages.buyerScreens.shared.zoneWord} ${location.deliveryZone}`
                : ""}
              . {d.sellerPrefix} {supplier?.displayName ?? "—"}.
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
                    <caption className="sr-only">{d.confirmedLinesCaption}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{messages.buyerScreens.shared.positionColumn}</th>
                        <th scope="col">{d.columnQuantityShort}</th>
                        <th scope="col">{d.columnPrice}</th>
                        <th scope="col">{d.columnAmount}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeSub.confirmedLines.map((l) => (
                        <tr key={l.id}>
                          <td data-label={messages.buyerScreens.shared.positionColumn}>
                            {l.title}
                          </td>
                          <td data-label={d.columnQuantityShort}>{l.quantity}</td>
                          <td data-label={d.columnPrice}>
                            <MoneyText value={l.pricePerSellUnit} />
                          </td>
                          <td data-label={d.columnAmount}>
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
                    ? `${d.proposalPrefix}${currentRevision.revisionNumber}`
                    : d.originalRequest}
                </h3>
                <div className="table-wrap">
                  <table className="table">
                    <caption className="sr-only">{m.proposalWasBecame}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{messages.buyerScreens.shared.positionColumn}</th>
                        <th scope="col">{d.columnQuantity}</th>
                        <th scope="col">{d.columnPricePerPack}</th>
                        <th scope="col">{d.columnAmount}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentRevision.lines.map((l) => {
                        const offer = offersById.get(l.offerId);
                        const price = l.priceAfter ?? l.priceBefore;
                        const quantity = l.quantityAfter ?? l.quantityBefore;
                        return (
                          <tr key={l.id}>
                            <td data-label={messages.buyerScreens.shared.positionColumn}>
                              <strong>{offer?.title ?? l.offerId}</strong>
                              <span className="sub">
                                {l.sellUnitLabelAfter ?? l.sellUnitLabelBefore ?? "—"}
                              </span>
                            </td>
                            <td data-label={d.columnQuantity}>{quantity ?? "—"}</td>
                            <td data-label={d.columnPricePerPack}>
                              {price ? <MoneyText value={price} /> : "—"}
                            </td>
                            <td data-label={d.columnAmount}>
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
                {m.revisionDifference}: {d.revisionApplyNote}
              </p>
            ) : null}

            <div className="decision-box">
              {decision ? (
                <p className="small">
                  <strong>{m.decisionRecorded}:</strong>{" "}
                  {decision.outcome === "accepted"
                    ? d.outcomeAccepted
                    : d.outcomeRejected}{" "}
                  · {new Date(decision.decidedAt).toLocaleString("ru-KZ")}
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
                  {decisions.map((record) => (
                    <li key={record.id}>
                      {m.decisionRecorded}:{" "}
                      {record.outcome === "accepted"
                        ? d.outcomeAccepted
                        : d.outcomeRejected}{" "}
                      ({record.revisionId}) ·{" "}
                      {new Date(record.decidedAt).toLocaleString("ru-KZ")}
                      {record.noteDemo ? ` · ${record.noteDemo}` : ""}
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
                    {suborderStatusLabel(s.status, messages)}
                  </span>
                  <Link className="btn btn-ghost" to={`/procurement/${id}?sub=${s.id}`}>
                    {m.open}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="muted small">{d.siblingNote}</p>
          </Section>

          <section className="two-col" aria-labelledby="fulfillment-heading">
            <section className="card">
              <div className="between">
                <h2 id="fulfillment-heading" className="card-title">
                  {d.receivingPrefix} {activeSub.id}
                </h2>
                <StatusPill
                  label={fulfillmentStatusLabel(activeSub.fulfillmentStatus, messages)}
                  tone="neutral"
                />
              </div>
              <p className="muted small">{d.fulfillmentNote}</p>
              <ReceivingRecord suborder={activeSub} />
            </section>
            <aside className="card">
              <h3 className="subsection-title">{d.notPaymentTitle}</h3>
              <p className="muted small">{d.notPaymentBody}</p>
              <Notice tone="demo">{d.demoNotice}</Notice>
            </aside>
          </section>
        </div>

        <aside className="stack">
          <section className="card" aria-labelledby="procurement-summary">
            <h2 id="procurement-summary" className="card-title">
              {m.summaryHeading}
            </h2>
            <div className="costrow">
              <span className="muted">{d.goodsOfGroup}</span>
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
              <p className="muted small">{d.unknownGoodsNotice}</p>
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
                      {formatProcurementDate(item.at, messages)} · {item.detail}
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
