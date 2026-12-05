/**
 * DESIGN-ADMIN-01 requests: a read-only cross-organization overview.
 *
 * The administrator never intercepts the buyer's decision, never edits a line
 * silently and has no per-request privileged detail screen in the local
 * contour. "submitted" remains a request, not an order or a payment.
 */
import type { ReactNode } from "react";
import { useApp } from "@/app/store";
import {
  DataTable,
  EmptyState,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import { AdminDataError, DisabledAction } from "./AdminStates";
import { formatAdminDate, requestStatusLabel } from "./adminData";
import type { AdminPageData } from "./adminTypes";

export function AdminRequestsPage({ data }: { readonly data: AdminPageData }): ReactNode {
  const { messages } = useApp();
  const m = messages.adminScreens;
  const copy = m.requests;
  const { overview, loading, error, onRetry } = data;
  const requests = overview?.requests ?? [];
  const awaiting = requests.filter((request) => request.status === "submitted").length;

  return (
    <div className="stack">
      <PageHeader
        eyebrow={m.shared.eyebrow}
        title={copy.title}
        description={copy.description}
      />

      {error ? <AdminDataError message={error} onRetry={onRetry} /> : null}
      {loading ? (
        <p className="loading" role="status">
          {copy.loading}
        </p>
      ) : null}

      <div className="summary" role="group" aria-label={copy.summaryAria}>
        <div className="stat">
          <p className="eyebrow">{copy.statRequestsEyebrow}</p>
          <p className="value">{overview ? requests.length : "—"}</p>
          <p className="label">{copy.statRequestsLabel}</p>
        </div>
        <div className={`stat ${awaiting > 0 ? "highlight" : ""}`}>
          <p className="eyebrow">{copy.statPendingEyebrow}</p>
          <p className="value">{overview ? awaiting : "—"}</p>
          <p className="label">{copy.statPendingLabel}</p>
        </div>
        <div className="stat">
          <p className="eyebrow">{copy.statConflictsEyebrow}</p>
          <p className="value">0</p>
          <p className="label">{copy.statConflictsLabel}</p>
        </div>
      </div>

      {!overview ? (
        loading ? null : (
          <EmptyState message={m.shared.notLoaded} />
        )
      ) : requests.length === 0 ? (
        <EmptyState message={copy.empty} />
      ) : (
        <DataTable label={copy.tableLabel}>
          <caption className="sr-only">{copy.caption}</caption>
          <thead>
            <tr>
              <th scope="col">{copy.request}</th>
              <th scope="col">{copy.buyer}</th>
              <th scope="col">{copy.date}</th>
              <th scope="col">{copy.status}</th>
              <th scope="col">{copy.lines}</th>
              <th scope="col">{m.shared.action}</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((request) => (
              <tr key={request.id}>
                <td data-label={copy.request}>#{request.id.slice(0, 8)}</td>
                <td data-label={copy.buyer}>{request.organizationName}</td>
                <td data-label={copy.date}>{formatAdminDate(request.submittedAt)}</td>
                <td data-label={copy.status}>
                  <StatusBadge
                    label={requestStatusLabel(request.status, m)}
                    tone="info"
                  />
                </td>
                <td data-label={copy.lines}>{request.lineCount}</td>
                <td data-label={m.shared.action}>
                  <DisabledAction
                    label={copy.summaryMissing}
                    reason={copy.summaryMissingReason}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <Notice tone="warn">{copy.notice}</Notice>
    </div>
  );
}
