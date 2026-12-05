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
import { fulfillmentStatusLabel, suborderStatusLabel } from "@/components/statusLabels";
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
  const { state, repo, session, membership, messages } = useApp();
  const copy = messages.supplierScreens.common;
  const detail = messages.supplierScreens.orderDetail;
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
  const lines = supplierOrderLines(state, suborder, revision, messages);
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
        setError(`«${row.title}»: ${detail.quantityError}`);
        return;
      }
      if (!Number.isInteger(price) || price <= 0) {
        setError(`«${row.title}»: ${detail.priceError}`);
        return;
      }
      parsed.push({ row, quantity, price });
    }
    if (!reason.trim()) {
      setError(detail.reasonRequired);
      return;
    }
    const changed = parsed.some(
      ({ row, quantity, price }) =>
        quantity !== row.quantityBefore || price !== row.priceBefore,
    );
    if (!changed) {
      setError(detail.nothingChanged);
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
      setMessage(detail.revisionSent);
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  function confirmNoChange(): void {
    setError(null);
    setMessage(null);
    try {
      repo.confirmSuborderNoChange(session, activeSuborder.id, activeSuborder.version);
      setMessage(detail.confirmedNoChange);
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
        detail.cancelReason,
        activeSuborder.version,
      );
      setMessage(detail.cancelled);
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow={copy.cabinetEyebrow}
        title={`${detail.titlePrefix}${activeSuborder.id}`}
        description={`${detail.descGroupPrefix}${lines.length} ${
          lines.length === 1 ? detail.positionSingular : detail.positionPlural
        }${detail.descRevisionPrefix}${revision?.revisionNumber ?? "—"}${detail.descSuffix}`}
        actions={
          <div className="action-row">
            {assemblyRoute(activeSuborder) ? (
              <Link className="btn btn-primary" to={assemblyRoute(activeSuborder)!}>
                {detail.toAssembly}
              </Link>
            ) : null}
            <Link className="btn btn-ghost" to="/supplier/orders">
              {copy.allRequests}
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
              {detail.responseHeading}
            </h2>
            <StatusPill
              label={suborderStatusLabel(activeSuborder.status, messages)}
              tone={activeSuborder.status === "awaiting_supplier" ? "info" : "warn"}
            />
          </div>

          {lines.length === 0 ? (
            <Notice tone="warn">{detail.noLines}</Notice>
          ) : (
            <>
              {activeSuborder.status === "awaiting_buyer_decision" ? (
                <Notice tone="info">{detail.pendingRevision}</Notice>
              ) : null}
              <div
                className="table-wrap mt16"
                role="region"
                aria-label={detail.linesAria}
              >
                <table className="table">
                  <caption className="sr-only">{detail.linesCaption}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{detail.colProduct}</th>
                      <th scope="col">{detail.colRequested}</th>
                      <th scope="col">{detail.colAvailable}</th>
                      <th scope="col">{detail.colPricePack}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.offerId}>
                        <td data-label={detail.colProduct}>
                          <strong>{row.title}</strong>
                          <span className="sub">{row.sellUnitLabel}</span>
                        </td>
                        <td data-label={detail.colRequested}>{row.quantityBefore}</td>
                        <td data-label={detail.colAvailable}>
                          {editable ? (
                            <>
                              <label className="sr-only" htmlFor={`qty-${row.offerId}`}>
                                {detail.availableQtyLabelPrefix}
                                {row.title}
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
                        <td data-label={detail.colPricePack}>
                          {editable ? (
                            <>
                              <label className="sr-only" htmlFor={`price-${row.offerId}`}>
                                {detail.packPriceLabelPrefix}
                                {row.title}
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
                                <span className="sub">
                                  {detail.wasPrefix}
                                  {row.priceBefore}
                                  {detail.tengeSuffix}
                                </span>
                              ) : null}
                            </>
                          ) : row.priceBefore === null ? (
                            copy.notDefinedF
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
                <span>{detail.reasonLabel}</span>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  placeholder={detail.reasonPlaceholder}
                />
              </label>
              <Notice tone="info">{detail.revisionNotice}</Notice>
              <div className="action-row mt">
                <Button variant="primary" onClick={propose}>
                  {detail.proposeRevisionPrefix}
                  {(revision?.revisionNumber ?? 1) + 1}
                </Button>
                <Button variant="ghost" onClick={confirmNoChange}>
                  {detail.confirmNoChange}
                </Button>
                <Button variant="danger" onClick={cancel}>
                  {detail.cancelSuborder}
                </Button>
              </div>
            </>
          ) : (
            <Notice tone="info">
              {canRespond ? detail.onlyNewRequest : detail.noRespondRole}
            </Notice>
          )}
        </section>

        <aside className="stack">
          <section className="card" aria-labelledby="supplier-terms-heading">
            <h2 className="card-title" id="supplier-terms-heading">
              {detail.termsHeading}
            </h2>
            <div className="costrow mt16">
              <span>{detail.goodsInitially}</span>
              <strong>
                {goods ? <MoneyText value={goods} /> : copy.amountUndefined}
              </strong>
            </div>
            <div className="costrow">
              <span>{detail.delivery}</span>
              <span>{copy.notDefinedF}</span>
            </div>
            <div className="costrow">
              <span>{detail.point}</span>
              <span>{location?.name ?? copy.notSpecifiedF}</span>
            </div>
            <div className="costrow">
              <span>{detail.zone}</span>
              <span>{location?.deliveryZone ?? copy.notDefinedF}</span>
            </div>
            <p className="muted small mt16">
              {detail.receivedPrefix}
              {formatObservedAt(activeSuborder.createdAt, messages)}
            </p>
          </section>

          <section className="card" aria-labelledby="supplier-statuses-heading">
            <h2 className="card-title" id="supplier-statuses-heading">
              {detail.statusesHeading}
            </h2>
            <div className="costrow mt16">
              <span>{detail.agreement}</span>
              <strong>{suborderStatusLabel(activeSuborder.status, messages)}</strong>
            </div>
            <div className="costrow">
              <span>{detail.fulfillment}</span>
              <span>
                {fulfillmentStatusLabel(activeSuborder.fulfillmentStatus, messages)}
              </span>
            </div>
            <div className="costrow">
              <span>{detail.payment}</span>
              <span>{detail.paymentNotInPrototype}</span>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
