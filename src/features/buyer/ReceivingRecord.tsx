/**
 * RECEIVE-01 local slice — passive recording of observed receiving facts.
 *
 * All values here are synthetic demo observations. This screen records what a
 * buyer-side observer saw (counts and reason codes) as append-only events. It
 * does NOT accept goods, create a refund, payment, invoice, dispute decision
 * or any legally effective act, and it does not choose claim deadlines. The
 * repository re-checks tenant/role/stage/version; the UI is not a boundary.
 */
import { useState, type FormEvent, type ReactNode } from "react";
import { useApp } from "@/app/store";
import { Notice } from "@/components/primitives";
import { canRecordReceiving } from "@/domain/authorization";
import type { DiscrepancyReason, ReceiptLine, SupplierSuborder } from "@/domain/entities";
import { toSafeError } from "@/domain/errors";
import { observedLineState } from "@/features/buyer/receivingObserved";

const DISCREPANCY_LABELS: Record<DiscrepancyReason, string> = {
  shortage: "Недостача",
  wrong_item: "Неверная позиция",
  unapproved_substitution: "Несогласованная замена",
  damaged: "Повреждение",
  expired: "Просрочка",
  temperature: "Проблема температуры",
  delay: "Задержка",
};

export interface ReceivingRecordProps {
  readonly suborder: SupplierSuborder;
}

export function ReceivingRecord({ suborder }: ReceivingRecordProps): ReactNode {
  const { state, repo, session, membership, messages } = useApp();
  const m = messages.receiving;
  const [received, setReceived] = useState<Record<string, number>>({});
  const [reasons, setReasons] = useState<DiscrepancyReason[]>([]);
  const [error, setError] = useState<string | null>(null);

  const lines = suborder.confirmedLines ?? [];
  const receipts = state.receipts.filter((r) => r.suborderId === suborder.id);
  const canRecord = canRecordReceiving(membership, suborder.orgId);
  const inReceivingStage = suborder.fulfillmentStatus === "receiving";
  const showForm =
    canRecord && inReceivingStage && lines.length > 0 && receipts.length === 0;

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setError(null);
    try {
      repo.recordReceipt(
        session,
        suborder.id,
        lines.map((l): ReceiptLine => ({
          offerId: l.offerId,
          expectedQuantity: l.quantity,
          receivedQuantity: received[l.offerId] ?? l.quantity,
        })),
        reasons,
        suborder.version,
      );
    } catch (err) {
      setError(toSafeError(err).message);
    }
  }

  function lineTitle(offerId: string): string {
    return suborder.confirmedLines?.find((l) => l.offerId === offerId)?.title ?? offerId;
  }

  function observedLabel(line: ReceiptLine): string {
    const observed = observedLineState(line.expectedQuantity, line.receivedQuantity);
    return observed === "accepted"
      ? m.accepted
      : observed === "missing"
        ? m.missing
        : m.mismatch;
  }

  return (
    <div className="receiving-record">
      <h3>{m.title}</h3>
      <Notice tone="info">{m.note}</Notice>
      <p className="muted small">{m.noRefundNote}</p>

      {lines.length === 0 ? (
        <p className="empty" role="status">
          {m.noLines}
        </p>
      ) : null}
      {!canRecord ? (
        <p className="muted small" role="note">
          {m.readOnly}
        </p>
      ) : null}
      {canRecord && !inReceivingStage ? (
        <p className="muted small" role="note">
          {m.wrongStage}
        </p>
      ) : null}
      {receipts.length > 0 ? (
        <p className="ok small" role="status">
          {m.recorded}
        </p>
      ) : null}

      {showForm ? (
        <form className="receiving-form" onSubmit={handleSubmit}>
          <table className="table">
            <caption className="sr-only">{m.title}</caption>
            <thead>
              <tr>
                <th scope="col">Позиция</th>
                <th scope="col">{m.expected}</th>
                <th scope="col">{m.received}</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.offerId}>
                  <td data-label="Позиция">{l.title}</td>
                  <td data-label={m.expected}>{l.quantity}</td>
                  <td data-label={m.received}>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={received[l.offerId] ?? l.quantity}
                      onChange={(e) =>
                        setReceived((r) => ({
                          ...r,
                          [l.offerId]: Number(e.target.value),
                        }))
                      }
                      aria-label={`${m.received}: ${l.title}`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <fieldset className="fieldset">
            <legend>{m.reasonsLegend}</legend>
            {(Object.entries(DISCREPANCY_LABELS) as [DiscrepancyReason, string][]).map(
              ([key, label]) => (
                <label key={key} className="field field-checkbox">
                  <input
                    type="checkbox"
                    checked={reasons.includes(key)}
                    onChange={(e) =>
                      setReasons((r) =>
                        e.target.checked ? [...r, key] : r.filter((x) => x !== key),
                      )
                    }
                  />
                  <span>{label}</span>
                </label>
              ),
            )}
          </fieldset>

          <p className="muted small">{m.correctionNote}</p>
          <p className="muted small">{m.evidenceNote}</p>
          {error ? (
            <p className="error small" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="btn btn-primary">
            {m.submit}
          </button>
        </form>
      ) : null}

      {receipts.length > 0 ? (
        <div>
          <h4>{m.historyLabel}</h4>
          <ul className="receipt-history">
            {receipts.map((r, i) => (
              <li key={r.id}>
                <p className="small">
                  #{i + 1} · {new Date(r.recordedAt).toLocaleString("ru-KZ")} ·{" "}
                  {m.recordedBy}:{" "}
                  {state.memberships.find((x) => x.userId === r.recordedBy)
                    ?.displayName ?? "—"}
                </p>
                <ul>
                  {r.lines.map((l) => {
                    const observed = observedLineState(
                      l.expectedQuantity,
                      l.receivedQuantity,
                    );
                    return (
                      <li key={l.offerId}>
                        {lineTitle(l.offerId)}: {l.receivedQuantity}/{l.expectedQuantity}{" "}
                        ·{" "}
                        <span
                          className={observed === "accepted" ? "ok small" : "warn small"}
                        >
                          {observedLabel(l)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <p className="muted small">
                  {r.notedDiscrepancies.length > 0
                    ? r.notedDiscrepancies.map((d) => DISCREPANCY_LABELS[d]).join(" · ")
                    : m.noReasons}
                </p>
              </li>
            ))}
          </ul>
          <p className="muted small">{m.correctionNote}</p>
          <p className="muted small">{m.evidenceNote}</p>
        </div>
      ) : null}
    </div>
  );
}
