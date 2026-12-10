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
import { useApp } from "@/app/store";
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
  const { messages } = useApp();
  const m = messages.adminScreens;
  const copy = m.cases;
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
      setMessage(copy.openSuccess);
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
        eyebrow={m.shared.eyebrow}
        title={copy.title}
        description={copy.description}
      />

      <Notice tone="info">{copy.notice}</Notice>

      {loading ? (
        <p className="loading" role="status">
          {copy.loading}
        </p>
      ) : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && !error && rows.length === 0 ? (
        <EmptyState message={copy.empty} />
      ) : null}
      {rows.length > 0 ? (
        <DataTable label={copy.tableLabel}>
          <caption className="sr-only">{copy.caption}</caption>
          <thead>
            <tr>
              <th scope="col">{copy.reference}</th>
              <th scope="col">{m.shared.category}</th>
              <th scope="col">{m.shared.state}</th>
              <th scope="col">{copy.summary}</th>
              <th scope="col">{copy.updated}</th>
              <th scope="col">{m.shared.action}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((supportCase) => (
              <tr key={supportCase.caseId}>
                <td data-label={copy.reference}>{supportCase.reference}</td>
                <td data-label={m.shared.category}>
                  {supportCaseCategoryLabel(supportCase.category)}
                </td>
                <td data-label={m.shared.state}>
                  <StatusBadge
                    label={supportCaseStatusLabel(supportCase.status)}
                    tone={supportCaseStatusTone(supportCase.status)}
                  />
                </td>
                <td data-label={copy.summary}>{supportCase.summary}</td>
                <td data-label={copy.updated}>
                  {formatAdminDate(supportCase.updatedAt)}
                </td>
                <td data-label={m.shared.action}>
                  <Link
                    className="btn btn-outline"
                    to={`/admin/cases/${supportCase.caseId}`}
                  >
                    {copy.review}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      ) : null}

      <section className="card" aria-labelledby="admin-case-open-title">
        <h2 className="card-title" id="admin-case-open-title">
          {copy.openTitle}
        </h2>
        <p className="small muted">{copy.openBody}</p>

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
            {copy.referenceLabel}
            <input
              id="case-reference"
              type="text"
              maxLength={120}
              required
              placeholder={copy.referencePlaceholder}
              value={reference}
              onChange={(event) => setReference(event.target.value)}
            />
          </label>
          <label className="field" htmlFor="case-category">
            {m.shared.category}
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
            {copy.summaryLabel}
            <textarea
              id="case-summary"
              rows={2}
              maxLength={500}
              required
              placeholder={copy.summaryPlaceholder}
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
            />
          </label>
          <label className="field" htmlFor="case-open-reason">
            {copy.reasonLabel}
            <textarea
              id="case-open-reason"
              rows={2}
              maxLength={2000}
              required
              placeholder={copy.reasonPlaceholder}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <div className="action-row mt16">
            <Button type="submit" variant="primary" disabled={!canOpen}>
              {copy.openAction}
            </Button>
          </div>
        </form>
        <p className="footer-note">{copy.footer}</p>
      </section>
    </div>
  );
}
