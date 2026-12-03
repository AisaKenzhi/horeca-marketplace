/**
 * OPS-SUPPORT-01 case review.
 *
 * The detail screen reads the allow-listed case and its append-only timeline
 * through trusted RPCs. Notes, status changes and compensations always create a
 * new event with a reason; nothing here edits or deletes history and nothing
 * issues a refund, payout or external message. Every mutation sends the case
 * version, so a concurrent update is rejected instead of overwritten.
 */
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Button,
  EmptyState,
  ErrorState,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import {
  supportCaseErrorMessage,
  SupportCaseError,
  supportCasesAdapter,
  type SupportCase,
  type SupportCaseEvent,
  type SupportCasesAdapter,
} from "@/data/supabase/supportCases";
import type { WorkspaceClient } from "@/data/supabase/workspace";
import {
  nextSupportCaseStatuses,
  supportCaseCategoryLabel,
  supportCaseEventTypeLabel,
  supportCaseStatusLabel,
  type SupportCaseStatus,
} from "@/domain/supportCases";
import { formatAdminDate } from "./adminData";
import { supportCaseStatusTone } from "./supportCaseView";

interface CaseState {
  readonly supportCase: SupportCase | null;
  readonly events: readonly SupportCaseEvent[];
  readonly loading: boolean;
  readonly error: string;
  readonly notFound: boolean;
  readonly reload: () => void;
}

function useSupportCase(
  client: WorkspaceClient,
  adapter: SupportCasesAdapter,
  caseId: string,
): CaseState {
  const [supportCase, setSupportCase] = useState<SupportCase | null>(null);
  const [events, setEvents] = useState<readonly SupportCaseEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setNotFound(false);
    void Promise.all([adapter.get(client, caseId), adapter.listEvents(client, caseId)])
      .then(([row, timeline]) => {
        if (!active) return;
        setSupportCase(row);
        setEvents(timeline);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setSupportCase(null);
        setEvents([]);
        setNotFound(caught instanceof SupportCaseError && caught.code === "not_found");
        setError(supportCaseErrorMessage(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adapter, client, caseId, refreshKey]);

  const reload = useCallback(() => setRefreshKey((value) => value + 1), []);
  return { supportCase, events, loading, error, notFound, reload };
}

export function AdminCaseDetail({
  client,
  adapter = supportCasesAdapter,
}: {
  readonly client: WorkspaceClient;
  readonly adapter?: SupportCasesAdapter | undefined;
}): ReactNode {
  const { caseId = "" } = useParams();
  const { supportCase, events, loading, error, notFound, reload } = useSupportCase(
    client,
    adapter,
    caseId,
  );

  const [note, setNote] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<SupportCaseStatus | "">("");
  const [statusReason, setStatusReason] = useState("");
  const [compensationTarget, setCompensationTarget] = useState("");
  const [compensationReason, setCompensationReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");

  const version = supportCase?.version ?? null;
  const caseIdKey = supportCase?.caseId ?? null;
  const caseStatus = supportCase?.status ?? null;

  // Drafts belong to one version of the record: a reload after a note or a
  // concurrent change must not let an old reason be sent with the new state.
  useEffect(() => {
    if (caseStatus === null) return;
    setSelectedStatus(nextSupportCaseStatuses(caseStatus)[0] ?? "");
    setStatusReason("");
    setCompensationTarget("");
    setCompensationReason("");
  }, [caseIdKey, version, caseStatus]);

  const compensatedIds = new Set(
    events
      .map((event) => event.correctsEventId)
      .filter((value): value is string => value !== null),
  );
  const compensatable = events.filter((event) => !compensatedIds.has(event.eventId));
  const seqById = new Map(events.map((event) => [event.eventId, event.eventSeq]));

  const allowedStatuses = supportCase ? nextSupportCaseStatuses(supportCase.status) : [];

  const canAddNote = !busy && version !== null && note.trim().length > 0;
  const canChangeStatus =
    !busy && version !== null && selectedStatus !== "" && statusReason.trim().length > 0;
  const canCompensate =
    !busy &&
    version !== null &&
    compensationTarget !== "" &&
    compensationReason.trim().length > 0;

  async function run(action: () => Promise<unknown>, success: string): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setActionError("");
    setMessage("");
    try {
      await action();
      setMessage(success);
      reload();
      return true;
    } catch (caught) {
      setActionError(supportCaseErrorMessage(caught));
      // A changed record, a raced transition or a vanished case means this
      // screen is stale: reload instead of retrying against old state.
      if (
        caught instanceof SupportCaseError &&
        (caught.code === "case_changed" ||
          caught.code === "invalid_transition" ||
          caught.code === "not_found")
      ) {
        reload();
      }
      return false;
    } finally {
      setBusy(false);
    }
  }

  function addNote(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!supportCase || version === null || !canAddNote) return;
    void run(
      () => adapter.addNote(client, supportCase.caseId, note, version),
      "Заметка добавлена в append-only журнал.",
    ).then((saved) => {
      if (saved) setNote("");
    });
  }

  function changeStatus(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!supportCase || version === null || selectedStatus === "" || !canChangeStatus)
      return;
    void run(
      () =>
        adapter.changeStatus(
          client,
          supportCase.caseId,
          selectedStatus,
          statusReason,
          version,
        ),
      "Статус изменён новой записью с причиной.",
    ).then((saved) => {
      if (saved) setStatusReason("");
    });
  }

  function compensate(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!supportCase || version === null || !canCompensate) return;
    void run(
      () =>
        adapter.compensate(
          client,
          supportCase.caseId,
          compensationTarget,
          compensationReason,
          version,
        ),
      "Компенсирующая запись добавлена. История не изменялась.",
    ).then((saved) => {
      if (saved) setCompensationReason("");
    });
  }

  if (loading) {
    return (
      <div className="stack">
        <PageHeader eyebrow="Обращения / разбор" title="Разбор обращения" />
        <p className="loading" role="status">
          Загружаем обращение…
        </p>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="stack">
        <PageHeader
          eyebrow="Обращения / разбор"
          title="Обращение недоступно"
          description="Запись не найдена или находится вне вашего доступа."
        />
        <EmptyState
          message="Обращение недоступно."
          action={
            <Link className="btn btn-ghost" to="/admin/cases">
              Все обращения
            </Link>
          }
        />
      </div>
    );
  }

  if (error || !supportCase) {
    return (
      <div className="stack">
        <PageHeader eyebrow="Обращения / разбор" title="Разбор обращения" />
        <ErrorState message={error || "Не удалось загрузить обращение."} />
        <div className="action-row">
          <Button onClick={reload}>Повторить загрузку</Button>
          <Link className="btn btn-ghost" to="/admin/cases">
            Все обращения
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Обращения / разбор"
        title={`Обращение · ${supportCase.reference}`}
        description={`${supportCaseCategoryLabel(supportCase.category)} · локальная запись без финансовых последствий`}
        actions={
          <Link className="btn btn-ghost" to="/admin/cases">
            Все обращения
          </Link>
        }
      />

      <Notice tone="warn">
        Локальный разбор не выполняет возвраты, выплаты, списания и сообщения вовне.
        Исправление ошибки — только новое компенсирующее событие с причиной.
      </Notice>

      <div className="two-col">
        <section className="card" aria-labelledby="admin-case-context-title">
          <div className="between wrap">
            <h2 className="card-title" id="admin-case-context-title">
              Контекст
            </h2>
            <StatusBadge
              label={supportCaseStatusLabel(supportCase.status)}
              tone={supportCaseStatusTone(supportCase.status)}
            />
          </div>
          <div className="costrow mt16">
            <span>Ссылка</span>
            <strong>{supportCase.reference}</strong>
          </div>
          <div className="costrow">
            <span>Категория</span>
            <strong>{supportCaseCategoryLabel(supportCase.category)}</strong>
          </div>
          <div className="costrow">
            <span>Описание</span>
            <span>{supportCase.summary}</span>
          </div>
          <div className="costrow">
            <span>Открыто</span>
            <span>{formatAdminDate(supportCase.createdAt)}</span>
          </div>
          <div className="costrow">
            <span>Обновлено</span>
            <span>{formatAdminDate(supportCase.updatedAt)}</span>
          </div>
          <p className="footer-note">
            Версия записи {supportCase.version}. Каждое действие требует актуальной
            версии, иначе сервер отклоняет запись как устаревшую.
          </p>
        </section>

        <aside className="card" aria-labelledby="admin-case-timeline-title">
          <h2 className="card-title" id="admin-case-timeline-title">
            История обращения
          </h2>
          <div className="timeline">
            {events.map((event) => (
              <div className="timeline-item" key={event.eventId}>
                <span className="timeline-dot" aria-hidden="true" />
                <div>
                  <strong>
                    {supportCaseEventTypeLabel(event.eventType)}
                    {event.status ? ` · ${supportCaseStatusLabel(event.status)}` : ""}
                  </strong>
                  <p className="small muted">
                    {formatAdminDate(event.createdAt)} ·{" "}
                    {event.actorRole === "platform_moderator"
                      ? "модератор платформы"
                      : "серверная роль"}
                  </p>
                  <p>{event.reason}</p>
                  {event.correctsEventId ? (
                    <p className="small muted">
                      Исправление к событию №{seqById.get(event.correctsEventId) ?? "—"}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
          <p className="footer-note">
            Журнал append-only: записи не редактируются и не удаляются. Время показано в
            локальной демо-зоне.
          </p>
        </aside>
      </div>

      {actionError ? <ErrorState message={actionError} /> : null}
      {message ? (
        <p className="ok" role="status" aria-live="polite">
          {message}
        </p>
      ) : null}

      <section className="card" aria-labelledby="admin-case-note-title">
        <h2 className="card-title" id="admin-case-note-title">
          Внутренняя заметка
        </h2>
        <form className="account-form" onSubmit={addNote}>
          <label className="field" htmlFor="case-note">
            Заметка
            <textarea
              id="case-note"
              rows={3}
              maxLength={2000}
              required
              placeholder="Что проверили и что известно. Не содержит платёжных данных."
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          <div className="action-row mt16">
            <Button type="submit" variant="primary" disabled={!canAddNote}>
              Добавить заметку
            </Button>
          </div>
        </form>
      </section>

      <section className="card" aria-labelledby="admin-case-status-title">
        <h2 className="card-title" id="admin-case-status-title">
          Изменить статус
        </h2>
        <p className="small muted">
          Допустимые переходы: вперёд по разбору или возврат в работу с причиной. Закрытое
          обращение нельзя перепрыгнуть в другой статус.
        </p>
        <form className="account-form" onSubmit={changeStatus}>
          <label className="field" htmlFor="case-status">
            Новый статус
            <select
              id="case-status"
              value={selectedStatus}
              onChange={(event) =>
                setSelectedStatus(event.target.value as SupportCaseStatus | "")
              }
            >
              {allowedStatuses.map((value) => (
                <option key={value} value={value}>
                  {supportCaseStatusLabel(value)}
                </option>
              ))}
            </select>
          </label>
          <label className="field" htmlFor="case-status-reason">
            Причина изменения
            <textarea
              id="case-status-reason"
              rows={2}
              maxLength={2000}
              required
              placeholder="Почему статус меняется"
              value={statusReason}
              onChange={(event) => setStatusReason(event.target.value)}
            />
          </label>
          <div className="action-row mt16">
            <Button type="submit" variant="primary" disabled={!canChangeStatus}>
              Изменить статус
            </Button>
          </div>
        </form>
      </section>

      <section className="card" aria-labelledby="admin-case-compensation-title">
        <h2 className="card-title" id="admin-case-compensation-title">
          Компенсирующая запись
        </h2>
        <p className="small muted">
          Исправляет конкретную запись журнала, не меняя её. Одно событие можно
          компенсировать один раз; ошибочную компенсацию исправляют новой записью.
        </p>
        <form className="account-form" onSubmit={compensate}>
          <label className="field" htmlFor="case-compensation-target">
            Какое событие исправляем
            <select
              id="case-compensation-target"
              value={compensationTarget}
              onChange={(event) => setCompensationTarget(event.target.value)}
            >
              <option value="">Выберите событие</option>
              {compensatable.map((event) => (
                <option key={event.eventId} value={event.eventId}>
                  №{event.eventSeq} · {supportCaseEventTypeLabel(event.eventType)} ·{" "}
                  {formatAdminDate(event.createdAt)}
                </option>
              ))}
            </select>
          </label>
          <label className="field" htmlFor="case-compensation-reason">
            Причина исправления
            <textarea
              id="case-compensation-reason"
              rows={2}
              maxLength={2000}
              required
              placeholder="Что было неверно и что подтверждает исправление"
              value={compensationReason}
              onChange={(event) => setCompensationReason(event.target.value)}
            />
          </label>
          <div className="action-row mt16">
            <Button type="submit" variant="primary" disabled={!canCompensate}>
              Записать компенсацию
            </Button>
          </div>
          {compensatable.length === 0 ? (
            <p className="small muted mt16">
              Все записи уже компенсированы. Новую запись можно исправить после её
              добавления.
            </p>
          ) : null}
        </form>
      </section>
    </div>
  );
}
