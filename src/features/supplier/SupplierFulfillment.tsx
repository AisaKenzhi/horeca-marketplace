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
import type { Messages } from "@/app/i18n";
import {
  Button,
  EmptyState,
  MoneyText,
  Notice,
  PageHeader,
  StatusPill,
} from "@/components/primitives";
import { toSafeError } from "@/domain/errors";
import { fulfillmentStatusLabel, suborderStatusLabel } from "@/components/statusLabels";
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

function nextStep(status: string, messages: Messages): NextStep | null {
  const copy = messages.supplierScreens.fulfillment;
  if (status === "not_started") return { to: "packing", label: copy.startPacking };
  if (status === "packing")
    return { to: "ready_for_handover", label: copy.readyForHandover };
  if (status === "ready_for_handover") return { to: "shipped", label: copy.handOverShip };
  return null;
}

export function SupplierFulfillment(): ReactNode {
  const { suborderId } = useParams();
  const { state, repo, session, membership, messages } = useApp();
  const copy = messages.supplierScreens.common;
  const fulfillment = messages.supplierScreens.fulfillment;
  const supplierId = actingSupplierId(membership);
  const suborder = findOwnSuborder(state, supplierId, suborderId);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (supplierId === null) return <SupplierNoAccess />;
  if (!suborder) return <SupplierRecordNotFound backTo="/supplier/orders" />;
  const activeSuborder = suborder;

  const revision = currentRevision(state, activeSuborder);
  const lines = supplierOrderLines(state, activeSuborder, revision, messages);
  const canRespond = canRespondToSuborder(membership, supplierId);
  const confirmed =
    activeSuborder.status === "confirmed" ||
    activeSuborder.status === "partially_confirmed";
  const step = confirmed ? nextStep(activeSuborder.fulfillmentStatus, messages) : null;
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
          ? fulfillment.messagePackingStarted
          : to === "ready_for_handover"
            ? fulfillment.messageReady
            : fulfillment.messageShipped,
      );
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow={copy.cabinetEyebrow}
        title={`${fulfillment.titlePrefix}${activeSuborder.id}`}
        description={fulfillment.description}
        actions={
          <Link className="btn btn-ghost" to="/supplier/orders">
            {copy.allRequests}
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
              {fulfillment.compositionHeading}
            </h2>
            <StatusPill
              label={fulfillmentStatusLabel(activeSuborder.fulfillmentStatus, messages)}
              tone={activeSuborder.fulfillmentStatus === "completed" ? "ok" : "info"}
            />
          </div>

          {!confirmed ? (
            <Notice tone="warn">{fulfillment.blockedNotConfirmed}</Notice>
          ) : lines.length === 0 ? (
            <EmptyState message={fulfillment.emptyConfirmed} />
          ) : (
            <>
              <div
                className="table-wrap mt16"
                role="region"
                aria-label={fulfillment.compositionAria}
              >
                <table className="table">
                  <caption className="sr-only">{fulfillment.compositionCaption}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{fulfillment.colProduct}</th>
                      <th scope="col">{fulfillment.colQuantity}</th>
                      <th scope="col">{fulfillment.colPricePack}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line) => (
                      <tr key={line.offerId}>
                        <td data-label={fulfillment.colProduct}>
                          <strong>{line.title}</strong>
                          <span className="sub">{line.sellUnitLabel}</span>
                        </td>
                        <td data-label={fulfillment.colQuantity}>{line.quantity}</td>
                        <td data-label={fulfillment.colPricePack}>
                          <MoneyText value={line.price} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="costrow mt16">
                <span>{fulfillment.agreedGoods}</span>
                <strong>
                  <MoneyText value={compositionTotal} />
                </strong>
              </div>
              <Notice tone="info">{fulfillment.assemblyDisclaimer}</Notice>
              {canRespond && step ? (
                <div className="action-row mt">
                  <Button variant="primary" onClick={() => advance(step.to)}>
                    {step.label}
                  </Button>
                </div>
              ) : (
                <Notice tone="neutral">
                  {canRespond
                    ? fulfillment.noFurtherTransitions
                    : fulfillment.noFulfillmentRole}
                </Notice>
              )}
            </>
          )}
        </section>

        <aside className="stack">
          <section className="card" aria-labelledby="supplier-fulfilment-status">
            <h2 className="card-title" id="supplier-fulfilment-status">
              {fulfillment.statusesHeading}
            </h2>
            <div className="costrow mt16">
              <span>{fulfillment.agreement}</span>
              <strong>{suborderStatusLabel(activeSuborder.status, messages)}</strong>
            </div>
            <div className="costrow">
              <span>{fulfillment.fulfillment}</span>
              <span>
                {fulfillmentStatusLabel(activeSuborder.fulfillmentStatus, messages)}
              </span>
            </div>
            <div className="costrow">
              <span>{fulfillment.payment}</span>
              <span>{fulfillment.paymentNotInPrototype}</span>
            </div>
            <p className="muted small mt16">{fulfillment.statusDistinction}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
