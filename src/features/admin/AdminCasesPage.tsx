/**
 * OPS-SUPPORT-01 local support cases.
 *
 * This screen lists only the allow-listed case projection returned by the
 * trusted RPC. A moderator opens a local case with a reason; the queue, notes,
 * status and compensations are append-only and authorised server-side. The
 * screen performs no refund, payout or external message and says so.
 */
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Button,
  DataTable,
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
  newSupportCaseIdempotencyKey,
} from "@/data/supabase/supportCases";
import type { SupportCasesAdapter } from "@/data/supabase/supportCases";
import type { SupportCase } from "@/data/supabase/supportCases";
import type { WorkspaceClient } from "@/data/supabase/workspace";
import {
  SUPPORT_CASE_CATEGORIES,
  supportCaseCategoryLabel,
  supportCaseStatusLabel,
  type SupportCaseCategory,
} from "@/domain/supportCases";
import { formatAdminDate } from "./adminData";
import { supportCaseStatusTone } from "./supportCaseView";

interface CasesState {
  readonly rows: readonly SupportCase[];
  readonly loading: boolean;
  readonly error: string;
  readonly reload: () => void;
}

function useSupportCases(
  client: WorkspaceClient,
  adapter: SupportCasesAdapter,
): CasesState {
  const [rows, setRows] = useState<readonly SupportCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void adapter
      .list(client)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setRows([]);
        setError(supportCaseErrorMessage(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adapter, client, refreshKey]);

  const reload = useCallback(() => setRefreshKey((value) => value + 1), []);
  return { rows, loading, error, reload };
}

export function AdminCasesPage({
  client,
  adapter = supportCasesAdapter,
}: {
  readonly client: WorkspaceClient;
  readonly adapter?: SupportCasesAdapter | undefined;
}): ReactNode {
  const { rows, loading, error, reload } = useSupportCases(client, adapter);
  const [reference, setReference] = useState("");
  const [category, setCategory] = useState<SupportCaseCategory>("shortage");
  const [summary, setSummary] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  // One key per open attempt: an ambiguous failure keeps the key, so a retry
  // replays the original case instead of creating a duplicate. A confirmed
  // open starts a new key for the next case.
  const [idempotencyKey, setIdempotencyKey] = useState(newSupportCaseIdempotencyKey);

  const canOpen =
    !busy &&
    reference.trim().length > 0 &&
    summary.trim().length >= 3 &&
    reason.trim().length > 0;

  async function openCase(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!canOpen) return;
    setBusy(true);
    setActionError("");
    setMessage("");
    try {
      await adapter.open(client, {
        reference,
        category,
        summary,
        reason,
        idempotencyKey,
      });
      setMessage("Обращение открыто: запись добавлена в append-only журнал.");
      setReference("");
      setSummary("");
      setReason("");
      setIdempotencyKey(newSupportCaseIdempotencyKey());
      reload();
    } catch (caught) {
      setActionError(supportCaseErrorMessage(caught));
      if (caught instanceof SupportCaseError && caught.code === "idempotency_conflict") {
        // This key already opened a different case. Keep the draft so the
        // moderator's edits are not lost, start a fresh key for an explicit
        // new attempt and show the queue so the original can be reviewed.
        setIdempotencyKey(newSupportCaseIdempotencyKey());
        reload();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Администратор · локальный контур"
        title="Обращения"
        description="Ручной разбор исключений. Нет автоматических возвратов, выплат и внешних отправок."
      />

      <Notice tone="info">
        Локальный контур: обращения открывает доверенный модератор вручную. Заметки,
        статусы и компенсации добавляются только новыми записями с причиной — история не
        редактируется.
      </Notice>

      {loading ? (
        <p className="loading" role="status">
          Загружаем обращения…
        </p>
      ) : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && !error && rows.length === 0 ? (
        <EmptyState message="Обращений нет. Откройте локальное обращение ниже, чтобы разобрать исключение." />
      ) : null}
      {rows.length > 0 ? (
        <DataTable label="Обращения поддержки">
          <caption className="sr-only">Обращения поддержки</caption>
          <thead>
            <tr>
              <th scope="col">Ссылка</th>
              <th scope="col">Категория</th>
              <th scope="col">Состояние</th>
              <th scope="col">Описание</th>
              <th scope="col">Обновлено</th>
              <th scope="col">Действие</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((supportCase) => (
              <tr key={supportCase.caseId}>
                <td data-label="Ссылка">{supportCase.reference}</td>
                <td data-label="Категория">
                  {supportCaseCategoryLabel(supportCase.category)}
                </td>
                <td data-label="Состояние">
                  <StatusBadge
                    label={supportCaseStatusLabel(supportCase.status)}
                    tone={supportCaseStatusTone(supportCase.status)}
                  />
                </td>
                <td data-label="Описание">{supportCase.summary}</td>
                <td data-label="Обновлено">{formatAdminDate(supportCase.updatedAt)}</td>
                <td data-label="Действие">
                  <Link
                    className="btn btn-outline"
                    to={`/admin/cases/${supportCase.caseId}`}
                  >
                    Разобрать
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      ) : null}

      <section className="card" aria-labelledby="admin-case-open-title">
        <h2 className="card-title" id="admin-case-open-title">
          Открыть локальное обращение
        </h2>
        <p className="small muted">
          Ссылка связывает обращение с синтетической закупкой или приёмкой. Внешние
          уведомления, возвраты и выплаты не отправляются.
        </p>

        {actionError ? <ErrorState message={actionError} /> : null}
        {message ? (
          <p className="ok" role="status" aria-live="polite">
            {message}
          </p>
        ) : null}

        <form
          className="account-form"
          onSubmit={(event) => {
            void openCase(event);
          }}
        >
          <label className="field" htmlFor="case-reference">
            Ссылка на закупку или приёмку
            <input
              id="case-reference"
              type="text"
              maxLength={120}
              required
              placeholder="Например, DEMO-CASE-01"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
            />
          </label>
          <label className="field" htmlFor="case-category">
            Категория
            <select
              id="case-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as SupportCaseCategory)}
            >
              {SUPPORT_CASE_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {supportCaseCategoryLabel(value)}
                </option>
              ))}
            </select>
          </label>
          <label className="field" htmlFor="case-summary">
            Короткое описание
            <textarea
              id="case-summary"
              rows={2}
              maxLength={500}
              required
              placeholder="Что наблюдалось: например, получено 2 из 3 бутылок"
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
            />
          </label>
          <label className="field" htmlFor="case-open-reason">
            Причина открытия
            <textarea
              id="case-open-reason"
              rows={2}
              maxLength={2000}
              required
              placeholder="Почему исключение требует ручного разбора"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <div className="action-row mt16">
            <Button type="submit" variant="primary" disabled={!canOpen}>
              Открыть обращение
            </Button>
          </div>
        </form>
        <p className="footer-note">
          Возвраты, выплаты, списания и сообщения вовне не выполняются. Финансовые и
          юридические последствия требуют отдельного допуска.
        </p>
      </section>
    </div>
  );
}
