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
import { useApp } from "@/app/store";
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
  const { messages } = useApp();
  const m = messages.adminScreens;
  const copy = m.caseDetail;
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
      copy.noteSuccess,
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
      copy.statusSuccess,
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
      copy.compensationSuccess,
    ).then((saved) => {
      if (saved) setCompensationReason("");
    });
  }

  if (loading) {
    return (
      <div className="stack">
        <PageHeader eyebrow={copy.eyebrow} title={copy.title} />
        <p className="loading" role="status">
          {copy.loading}
        </p>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="stack">
        <PageHeader
          eyebrow={copy.eyebrow}
          title={copy.notFoundTitle}
          description={copy.notFoundDescription}
        />
        <EmptyState
          message={copy.notFoundMessage}
          action={
            <Link className="btn btn-ghost" to="/admin/cases">
              {m.shared.allCases}
            </Link>
          }
        />
      </div>
    );
  }

  if (error || !supportCase) {
    return (
      <div className="stack">
        <PageHeader eyebrow={copy.eyebrow} title={copy.title} />
        <ErrorState message={error || copy.loadError} />
        <div className="action-row">
          <Button onClick={reload}>{m.shared.retryLoad}</Button>
          <Link className="btn btn-ghost" to="/admin/cases">
            {m.shared.allCases}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={`${copy.headingPrefix}${supportCase.reference}`}
        description={`${supportCaseCategoryLabel(supportCase.category)}${copy.descriptionSuffix}`}
        actions={
          <Link className="btn btn-ghost" to="/admin/cases">
            {m.shared.allCases}
          </Link>
        }
      />

      <Notice tone="warn">{copy.notice}</Notice>

      <div className="two-col">
        <section className="card" aria-labelledby="admin-case-context-title">
          <div className="between wrap">
            <h2 className="card-title" id="admin-case-context-title">
              {copy.contextTitle}
            </h2>
            <StatusBadge
              label={supportCaseStatusLabel(supportCase.status)}
              tone={supportCaseStatusTone(supportCase.status)}
            />
          </div>
          <div className="costrow mt16">
            <span>{copy.reference}</span>
            <strong>{supportCase.reference}</strong>
          </div>
          <div className="costrow">
            <span>{copy.category}</span>
            <strong>{supportCaseCategoryLabel(supportCase.category)}</strong>
          </div>
          <div className="costrow">
            <span>{copy.summary}</span>
            <span>{supportCase.summary}</span>
          </div>
          <div className="costrow">
            <span>{copy.opened}</span>
            <span>{formatAdminDate(supportCase.createdAt)}</span>
          </div>
          <div className="costrow">
            <span>{copy.updated}</span>
            <span>{formatAdminDate(supportCase.updatedAt)}</span>
          </div>
          <p className="footer-note">
            {copy.versionPrefix}
            {supportCase.version}
            {copy.versionSuffix}
          </p>
        </section>

        <aside className="card" aria-labelledby="admin-case-timeline-title">
          <h2 className="card-title" id="admin-case-timeline-title">
            {copy.timelineTitle}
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
                      ? copy.actorModerator
                      : copy.actorServerRole}
                  </p>
                  <p>{event.reason}</p>
                  {event.correctsEventId ? (
                    <p className="small muted">
                      {copy.correctionPrefix}
                      {seqById.get(event.correctsEventId) ?? "—"}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
          <p className="footer-note">{copy.timelineFooter}</p>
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
          {copy.noteTitle}
        </h2>
        <form className="account-form" onSubmit={addNote}>
          <label className="field" htmlFor="case-note">
            {copy.noteLabel}
            <textarea
              id="case-note"
              rows={3}
              maxLength={2000}
              required
              placeholder={copy.notePlaceholder}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          <div className="action-row mt16">
            <Button type="submit" variant="primary" disabled={!canAddNote}>
              {copy.noteAction}
            </Button>
          </div>
        </form>
      </section>

      <section className="card" aria-labelledby="admin-case-status-title">
        <h2 className="card-title" id="admin-case-status-title">
          {copy.statusTitle}
        </h2>
        <p className="small muted">{copy.statusBody}</p>
        <form className="account-form" onSubmit={changeStatus}>
          <label className="field" htmlFor="case-status">
            {copy.statusLabel}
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
            {copy.statusReasonLabel}
            <textarea
              id="case-status-reason"
              rows={2}
              maxLength={2000}
              required
              placeholder={copy.statusReasonPlaceholder}
              value={statusReason}
              onChange={(event) => setStatusReason(event.target.value)}
            />
          </label>
          <div className="action-row mt16">
            <Button type="submit" variant="primary" disabled={!canChangeStatus}>
              {copy.statusAction}
            </Button>
          </div>
        </form>
      </section>

      <section className="card" aria-labelledby="admin-case-compensation-title">
        <h2 className="card-title" id="admin-case-compensation-title">
          {copy.compensationTitle}
        </h2>
        <p className="small muted">{copy.compensationBody}</p>
        <form className="account-form" onSubmit={compensate}>
          <label className="field" htmlFor="case-compensation-target">
            {copy.compensationTargetLabel}
            <select
              id="case-compensation-target"
              value={compensationTarget}
              onChange={(event) => setCompensationTarget(event.target.value)}
            >
              <option value="">{copy.compensationTargetPlaceholder}</option>
              {compensatable.map((event) => (
                <option key={event.eventId} value={event.eventId}>
                  {copy.eventOptionPrefix}
                  {event.eventSeq} · {supportCaseEventTypeLabel(event.eventType)} ·{" "}
                  {formatAdminDate(event.createdAt)}
                </option>
              ))}
            </select>
          </label>
          <label className="field" htmlFor="case-compensation-reason">
            {copy.compensationReasonLabel}
            <textarea
              id="case-compensation-reason"
              rows={2}
              maxLength={2000}
              required
              placeholder={copy.compensationReasonPlaceholder}
              value={compensationReason}
              onChange={(event) => setCompensationReason(event.target.value)}
            />
          </label>
          <div className="action-row mt16">
            <Button type="submit" variant="primary" disabled={!canCompensate}>
              {copy.compensationAction}
            </Button>
          </div>
          {compensatable.length === 0 ? (
            <p className="small muted mt16">{copy.allCompensated}</p>
          ) : null}
        </form>
      </section>
    </div>
  );
}
