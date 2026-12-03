/**
 * REL-OBS-01 — local observability screen.
 *
 * Shows the reachability of the local contour from this browser session and a
 * redacted log sample. This is not a hosted health endpoint: no monitoring,
 * alerting, paging or log sink is connected, and no external message is sent.
 */
import { useCallback, useEffect, useState, type ReactNode } from "react";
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
import { localObservability, type ObservabilityRun } from "@/data/observability";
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

export function AdminHealthPage({
  client,
  run = defaultRun,
}: AdminHealthPageProps): ReactNode {
  const [result, setResult] = useState<ObservabilityRun | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void run(client)
      .then((next) => {
        if (active) setResult(next);
      })
      .catch(() => {
        if (!active) return;
        setResult(null);
        setError("Не удалось выполнить локальную проверку наблюдаемости.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [client, refreshKey, run]);

  const reload = useCallback(() => setRefreshKey((value) => value + 1), []);

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Администратор · локальный контур"
        title="Наблюдаемость"
        description="Проверка доступности локального контура из этой сессии и редактированный журнал."
        actions={<Button onClick={reload}>Перепроверить</Button>}
      />

      <Notice tone="demo">
        Внешний мониторинг, оповещения, пейджер и сбор логов не подключены. Экран
        показывает только доступность локальных вызовов из текущей сессии; это не
        health-эндпоинт staging или production и не доказательство их работы.
      </Notice>

      {error ? <ErrorState message={error} /> : null}
      {loading ? (
        <p className="loading" role="status">
          Выполняем локальную проверку…
        </p>
      ) : null}

      {!loading && result ? (
        <>
          <section className="card" aria-labelledby="observability-overall">
            <div className="account-section-heading">
              <div>
                <h2 className="card-title" id="observability-overall">
                  Состояние локального контура
                </h2>
                <p className="small muted">
                  Снимок: {formatAdminDate(result.snapshot.observedAt)}. Свежесть
                  ограничена: старое наблюдение не считается текущим.
                </p>
              </div>
              <StatusBadge
                label={OVERALL_LABELS[result.snapshot.overall]}
                tone={OVERALL_TONE[result.snapshot.overall]}
              />
            </div>

            <DataTable label="Состояние зависимостей локального контура">
              <caption className="sr-only">
                Доступность зависимостей и безопасная причина
              </caption>
              <thead>
                <tr>
                  <th scope="col">Контур</th>
                  <th scope="col">Состояние</th>
                  <th scope="col">Задержка</th>
                  <th scope="col">Наблюдение</th>
                  <th scope="col">Причина</th>
                </tr>
              </thead>
              <tbody>
                {result.snapshot.dependencies.map((dependency) => (
                  <tr key={dependency.id}>
                    <td data-label="Контур">
                      {DEPENDENCY_LABELS[dependency.id]}
                      {dependency.required ? "" : " · необязательный"}
                    </td>
                    <td data-label="Состояние">
                      <StatusBadge
                        label={STATUS_LABELS[dependency.effectiveStatus]}
                        tone={STATUS_TONE[dependency.effectiveStatus]}
                      />
                    </td>
                    <td data-label="Задержка">
                      {dependency.latencyMs === null ? "—" : `${dependency.latencyMs} мс`}
                    </td>
                    <td data-label="Наблюдение">
                      {formatAdminDate(dependency.observedAt)}
                    </td>
                    <td data-label="Причина">
                      {REASON_LABELS[dependency.reasonCode]}
                      {dependency.stale ? " · устарело" : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </section>

          <section className="card" aria-labelledby="observability-alerts">
            <h2 className="card-title" id="observability-alerts">
              Локальные предупреждения
            </h2>
            <p className="small muted">
              Правила вычисляются на этой странице. Уведомления никому не отправляются.
            </p>
            {result.alerts.length === 0 ? (
              <EmptyState message="Локальных предупреждений нет." />
            ) : (
              <ul className="list-simple" aria-label="Локальные предупреждения">
                {result.alerts.map((alert) => (
                  <li key={`${alert.rule}-${alert.dependencyId}`}>
                    <div className="badge-row">
                      <StatusBadge
                        label={alert.severity === "critical" ? "Критично" : "Внимание"}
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
              Редактированный локальный журнал
            </h2>
            <p className="small muted">
              Только разрешённые поля: уровень, событие, correlation id, маршрут,
              безопасный код ошибки, длительность и счётчик. Почта, токены, payload и
              свободный текст отбрасываются до отображения.
            </p>
            <pre
              className="code-block"
              aria-label="Редактированные события локального журнала"
            >
              {result.logEvents.map((event) => JSON.stringify(event)).join("\n")}
            </pre>
          </section>
        </>
      ) : null}

      <p className="footer-note">
        Экран не заменяет мониторинг, дежурство, retention и оповещения. Подключение
        реального провайдера требует отдельного решения владельца и проверки на
        staging/pilot.
      </p>
    </div>
  );
}
