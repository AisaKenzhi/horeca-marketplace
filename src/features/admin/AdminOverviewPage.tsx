/**
 * DESIGN-ADMIN-01 overview: queues, not decorative revenue.
 *
 * Every number is a count over rows the server already returned to this trusted
 * moderator. The screen never claims GMV, real transactions or a production
 * connection, and it links to the synthetic operator queue separately.
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import { DEMO_TOOLS_ENABLED } from "@/app/demoTools";
import {
  ButtonLink,
  EmptyState,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import type { WorkspaceClient } from "@/data/supabase/workspace";
import type { ModerationAdapter } from "@/data/supabase/moderation";
import { AdminModerationQueue } from "./AdminModeration";
import { AdminDataError } from "./AdminStates";
import {
  ADMIN_GATES,
  adminSummary,
  formatAdminDate,
  requestStatusLabel,
} from "./adminData";
import type { AdminPageData } from "./adminTypes";

export function AdminOverviewPage({
  data,
  client,
  moderation,
}: {
  readonly data: AdminPageData;
  readonly client: WorkspaceClient;
  readonly moderation?: ModerationAdapter;
}): ReactNode {
  const { messages } = useApp();
  const m = messages.adminScreens;
  const copy = m.overview;
  const { overview, loading, error, onRetry } = data;
  const summary = overview ? adminSummary(overview.snapshot, overview.requests) : null;
  const recent = overview
    ? [...overview.requests]
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
        .slice(0, 4)
    : [];

  return (
    <div className="stack">
      <PageHeader
        eyebrow={m.shared.eyebrow}
        title={copy.title}
        description={copy.description}
        actions={
          <ButtonLink to="/operator/audit" variant="outline">
            {copy.auditAction}
          </ButtonLink>
        }
      />

      {error ? <AdminDataError message={error} onRetry={onRetry} /> : null}
      {loading ? (
        <p className="loading" role="status">
          {copy.loading}
        </p>
      ) : null}

      <div className="summary four" role="group" aria-label={copy.summaryAria}>
        <div
          className={`stat ${summary && summary.pendingProfiles > 0 ? "highlight" : ""}`}
        >
          <p className="eyebrow">{copy.statVendorEyebrow}</p>
          <p className="value">{summary ? summary.pendingProfiles : "—"}</p>
          <p className="label">{copy.statPendingLabel}</p>
        </div>
        <div className="stat">
          <p className="eyebrow">{copy.statCatalogEyebrow}</p>
          <p className="value">{summary ? summary.offers : "—"}</p>
          <p className="label">{copy.statOffersLabel}</p>
        </div>
        <div className="stat">
          <p className="eyebrow">{copy.statRequestsEyebrow}</p>
          <p className="value">{summary ? summary.requests : "—"}</p>
          <p className="label">{copy.statRequestsLabel}</p>
        </div>
        <div className="stat">
          <p className="eyebrow">{copy.statExternalEyebrow}</p>
          <p className="value">0</p>
          <p className="label">{copy.statExternalLabel}</p>
        </div>
      </div>

      <div className="two-col">
        <div className="stack">
          <AdminModerationQueue client={client} adapter={moderation} />

          <section className="card" aria-labelledby="admin-recent-title">
            <div className="between mb">
              <h2 className="card-title" id="admin-recent-title">
                {copy.recentTitle}
              </h2>
              <Link to="/admin/requests" className="textlink">
                {copy.allRequests}
              </Link>
            </div>
            {!overview ? (
              <EmptyState message={m.shared.notLoaded} />
            ) : recent.length === 0 ? (
              <EmptyState message={copy.noVisibleRequests} />
            ) : (
              <div className="timeline">
                {recent.map((request) => (
                  <div className="timeline-item" key={request.id}>
                    <span className="timeline-dot" aria-hidden="true" />
                    <div>
                      <strong>{request.organizationName}</strong>
                      <p>
                        {requestStatusLabel(request.status, m)} ·{" "}
                        {formatAdminDate(request.submittedAt)}
                        {copy.linesPrefix}
                        {request.lineCount}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="stack">
          <section className="card" aria-labelledby="admin-gates-mini-title">
            <h2 className="card-title" id="admin-gates-mini-title">
              {copy.gatesMiniTitle}
            </h2>
            {ADMIN_GATES.filter((gate) =>
              ["payments", "delivery", "messages"].includes(gate.id),
            ).map((gate) => {
              const gateCopy = m.gates.rows[gate.id];
              return (
                <div className="costrow" key={gate.id}>
                  <span>{gateCopy.area}</span>
                  <StatusBadge
                    label={gateCopy.stateLabel}
                    tone={gate.state === "off" ? "neutral" : "demo"}
                  />
                </div>
              );
            })}
            <Link to="/admin/gates" className="textlink">
              {copy.allGates}
            </Link>
          </section>

          {DEMO_TOOLS_ENABLED ? (
            <section className="card">
              <h2 className="card-title">{copy.demoToolsTitle}</h2>
              <p className="small muted">{copy.demoToolsBody}</p>
              <Link to="/operator" className="textlink">
                {copy.demoQueueLink}
              </Link>
            </section>
          ) : null}

          <Notice tone="info">{copy.accessNotice}</Notice>
        </aside>
      </div>
    </div>
  );
}
