/**
 * DESIGN-ADMIN-01 overview: queues, not decorative revenue.
 *
 * Every number is a count over rows the server already returned to this trusted
 * moderator. The screen never claims GMV, real transactions or a production
 * connection, and it links to the synthetic demo queue separately.
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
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
        eyebrow="Администратор · локальный контур"
        title="Платформа под контролем"
        description="Очереди решений, а не декоративные показатели выручки."
        actions={
          <ButtonLink to="/operator/audit" variant="outline">
            Журнал действий
          </ButtonLink>
        }
      />

      {error ? <AdminDataError message={error} onRetry={onRetry} /> : null}
      {loading ? (
        <p className="loading" role="status">
          Загружаем доступные данные…
        </p>
      ) : null}

      <div className="summary four" role="group" aria-label="Сводка платформы">
        <div
          className={`stat ${summary && summary.pendingProfiles > 0 ? "highlight" : ""}`}
        >
          <p className="eyebrow">Проверка поставщиков</p>
          <p className="value">{summary ? summary.pendingProfiles : "—"}</p>
          <p className="label">Ожидают решения</p>
        </div>
        <div className="stat">
          <p className="eyebrow">Каталог</p>
          <p className="value">{summary ? summary.offers : "—"}</p>
          <p className="label">Видимые предложения</p>
        </div>
        <div className="stat">
          <p className="eyebrow">Видимые заявки</p>
          <p className="value">{summary ? summary.requests : "—"}</p>
          <p className="label">Не реальные сделки</p>
        </div>
        <div className="stat">
          <p className="eyebrow">Внешние операции</p>
          <p className="value">0</p>
          <p className="label">Не подключены</p>
        </div>
      </div>

      <div className="two-col">
        <div className="stack">
          <AdminModerationQueue client={client} adapter={moderation} />

          <section className="card" aria-labelledby="admin-recent-title">
            <div className="between mb">
              <h2 className="card-title" id="admin-recent-title">
                Последние видимые заявки
              </h2>
              <Link to="/admin/requests" className="textlink">
                Все заявки →
              </Link>
            </div>
            {!overview ? (
              <EmptyState message="Данные ещё не загружены." />
            ) : recent.length === 0 ? (
              <EmptyState message="Видимых заявок нет." />
            ) : (
              <div className="timeline">
                {recent.map((request) => (
                  <div className="timeline-item" key={request.id}>
                    <span className="timeline-dot" aria-hidden="true" />
                    <div>
                      <strong>{request.organizationName}</strong>
                      <p>
                        {requestStatusLabel(request.status)} ·{" "}
                        {formatAdminDate(request.submittedAt)} · строк:{" "}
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
              Операционные допуски
            </h2>
            {ADMIN_GATES.filter((gate) =>
              ["payments", "delivery", "messages"].includes(gate.id),
            ).map((gate) => (
              <div className="costrow" key={gate.id}>
                <span>{gate.area}</span>
                <StatusBadge
                  label={gate.stateLabel}
                  tone={gate.state === "off" ? "neutral" : "demo"}
                />
              </div>
            ))}
            <Link to="/admin/gates" className="textlink">
              Все допуски →
            </Link>
          </section>

          <section className="card">
            <h2 className="card-title">Демо-инструменты</h2>
            <p className="small muted">
              Синтетическая очередь оператора не использует серверный контур и не
              показывает чужие организации.
            </p>
            <Link to="/operator" className="textlink">
              Демо-очередь оператора →
            </Link>
          </section>

          <Notice tone="info">
            Доступ выдаётся доверенной серверной ролью. Выбор «Администратор» в панели
            демо-ролей не является авторизацией.
          </Notice>
        </aside>
      </div>
    </div>
  );
}
