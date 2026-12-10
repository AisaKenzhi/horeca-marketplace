/**
 * REL-OBS-01 — local observability screen.
 *
 * Shows the reachability of the local contour from this browser session and a
 * redacted log sample. This is not a hosted health endpoint: no monitoring,
 * alerting, paging or log sink is connected, and no external message is sent.
 */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useApp } from "@/app/store";
import {
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  Notice,
  PageHeader,
  StatusBadge,
  type StatusTone,
} from "@/components/primitives";
import {
  localObservability,
  reevaluateObservability,
  type ObservabilityRun,
} from "@/data/observability";
import type { WorkspaceClient } from "@/data/supabase/workspace";
import {
  ALERT_LABELS,
  DEPENDENCY_LABELS,
  OVERALL_LABELS,
  REASON_LABELS,
  STATUS_LABELS,
  type DependencyStatus,
  type OverallState,
} from "@/domain/observability";
import { formatAdminDate } from "./adminData";

const STATUS_TONE: Readonly<Record<DependencyStatus, StatusTone>> = {
  ok: "success",
  degraded: "warning",
  unavailable: "error",
  not_configured: "neutral",
  unknown: "warning",
};

const OVERALL_TONE: Readonly<Record<OverallState, StatusTone>> = {
  ok: "success",
  degraded: "warning",
  unavailable: "error",
  unknown: "warning",
};

export interface AdminHealthPageProps {
  readonly client: WorkspaceClient;
  readonly run?: (client: WorkspaceClient) => Promise<ObservabilityRun>;
}

const defaultRun = (client: WorkspaceClient): Promise<ObservabilityRun> =>
  localObservability.run(client);

/**
 * Freshness is re-derived on the clock while the screen stays open, so an
 * expired reading can never keep looking green without a new probe.
 */
const REEVALUATE_INTERVAL_MS = 30_000;

export function AdminHealthPage({
  client,
  run = defaultRun,
}: AdminHealthPageProps): ReactNode {
  const { messages } = useApp();
  const m = messages.adminScreens;
  const copy = m.health;
  const [result, setResult] = useState<ObservabilityRun | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [evaluatedAt, setEvaluatedAt] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void run(client)
      .then((next) => {
        if (!active) return;
        setResult(next);
        setEvaluatedAt(next.snapshot.observedAt);
      })
      .catch(() => {
        if (!active) return;
        setResult(null);
        setEvaluatedAt("");
        setError(copy.error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [client, copy.error, refreshKey, run]);

  useEffect(() => {
    if (!result) return undefined;
    const timer = setInterval(() => {
      setEvaluatedAt(new Date().toISOString());
    }, REEVALUATE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [result]);

  const reload = useCallback(() => setRefreshKey((value) => value + 1), []);

  // Re-derive (not re-probe) so staleness reflects the current clock.
  const derived = result ? reevaluateObservability(result, evaluatedAt) : null;

  return (
    <div className="stack">
      <PageHeader
        eyebrow={m.shared.eyebrow}
        title={copy.title}
        description={copy.description}
        actions={<Button onClick={reload}>{copy.recheck}</Button>}
      />

      <Notice tone="demo">{copy.notice}</Notice>

      {error ? <ErrorState message={error} /> : null}
      {loading ? (
        <p className="loading" role="status">
          {copy.loading}
        </p>
      ) : null}

      {!loading && result && derived ? (
        <>
          <section className="card" aria-labelledby="observability-overall">
            <div className="account-section-heading">
              <div>
                <h2 className="card-title" id="observability-overall">
                  {copy.overallTitle}
                </h2>
                <p className="small muted">
                  {copy.snapshotPrefix}
                  {formatAdminDate(result.snapshot.observedAt)}
                  {copy.snapshotFreshnessPrefix}
                  {formatAdminDate(evaluatedAt)}
                  {copy.snapshotFreshnessNote}
                </p>
              </div>
              <StatusBadge
                label={OVERALL_LABELS[derived.snapshot.overall]}
                tone={OVERALL_TONE[derived.snapshot.overall]}
              />
            </div>

            <DataTable label={copy.dependenciesTable}>
              <caption className="sr-only">{copy.caption}</caption>
              <thead>
                <tr>
                  <th scope="col">{copy.contour}</th>
                  <th scope="col">{copy.state}</th>
                  <th scope="col">{copy.latency}</th>
                  <th scope="col">{copy.observed}</th>
                  <th scope="col">{copy.reason}</th>
                </tr>
              </thead>
              <tbody>
                {derived.snapshot.dependencies.map((dependency) => (
                  <tr key={dependency.id}>
                    <td data-label={copy.contour}>
                      {DEPENDENCY_LABELS[dependency.id]}
                      {dependency.required ? "" : copy.optionalSuffix}
                    </td>
                    <td data-label={copy.state}>
                      <StatusBadge
                        label={STATUS_LABELS[dependency.effectiveStatus]}
                        tone={STATUS_TONE[dependency.effectiveStatus]}
                      />
                    </td>
                    <td data-label={copy.latency}>
                      {dependency.latencyMs === null
                        ? "—"
                        : `${dependency.latencyMs}${copy.latencySuffix}`}
                    </td>
                    <td data-label={copy.observed}>
                      {formatAdminDate(dependency.observedAt)}
                    </td>
                    <td data-label={copy.reason}>
                      {REASON_LABELS[dependency.reasonCode]}
                      {dependency.stale ? copy.staleSuffix : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </section>

          <section className="card" aria-labelledby="observability-alerts">
            <h2 className="card-title" id="observability-alerts">
              {copy.alertsTitle}
            </h2>
            <p className="small muted">{copy.alertsBody}</p>
            {derived.alerts.length === 0 ? (
              <EmptyState message={copy.noAlerts} />
            ) : (
              <ul className="list-simple" aria-label={copy.alertsAria}>
                {derived.alerts.map((alert) => (
                  <li key={`${alert.rule}-${alert.dependencyId}`}>
                    <div className="badge-row">
                      <StatusBadge
                        label={
                          alert.severity === "critical" ? copy.critical : copy.attention
                        }
                        tone={alert.severity === "critical" ? "error" : "warning"}
                      />
                      <span className="badge badge-unknown">
                        {DEPENDENCY_LABELS[alert.dependencyId]}
                      </span>
                    </div>
                    <p>{ALERT_LABELS[alert.rule]}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card" aria-labelledby="observability-log">
            <h2 className="card-title" id="observability-log">
              {copy.logTitle}
            </h2>
            <p className="small muted">{copy.logBody}</p>
            <pre className="code-block" aria-label={copy.logAria}>
              {result.logEvents.map((event) => JSON.stringify(event)).join("\n")}
            </pre>
          </section>
        </>
      ) : null}

      <p className="footer-note">{copy.footer}</p>
    </div>
  );
}
