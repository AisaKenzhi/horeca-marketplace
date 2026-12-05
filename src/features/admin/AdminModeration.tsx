/**
 * DESIGN-ADMIN-01 moderation queue and profile review.
 *
 * The queue is reachable only through the trusted `is_platform_moderator` RPC
 * and the decision RPC stays the authority for role, transition and audit. This
 * screen can only approve or reject with a reason; "request more information"
 * is not wired in the local contour and is shown disabled with that exact
 * reason instead of pretending to call a server function.
 */
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Link, useParams } from "react-router-dom";
import type { AdminMessages } from "@/app/i18n/admin";
import { useApp } from "@/app/store";
import {
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  Notice,
  PageHeader,
  StatusBadge,
  StatusPill,
} from "@/components/primitives";
import {
  moderationAdapter,
  moderationErrorMessage,
  ModerationError,
  type ModerationAdapter,
  type PendingSupplierProfile,
} from "@/data/supabase/moderation";
import type { WorkspaceClient } from "@/data/supabase/workspace";
import { formatAdminDate } from "./adminData";
import { DisabledAction } from "./AdminStates";

interface PendingProfilesState {
  readonly rows: readonly PendingSupplierProfile[];
  readonly allowed: boolean | null;
  readonly loading: boolean;
  readonly error: string;
  readonly reload: () => void;
}

/** Shared load state for the queue and the per-profile review screen. */
function usePendingProfiles(
  client: WorkspaceClient,
  adapter: ModerationAdapter,
): PendingProfilesState {
  const [rows, setRows] = useState<readonly PendingSupplierProfile[]>([]);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void adapter
      .isModerator(client)
      .then((verdict) => {
        if (!active) return;
        setAllowed(verdict);
        if (!verdict) {
          setRows([]);
          setLoading(false);
          return;
        }
        return adapter.listPending(client).then((pending) => {
          if (active) setRows(pending);
        });
      })
      .catch((caught: unknown) => {
        if (active) {
          setAllowed(false);
          setRows([]);
          setError(moderationErrorMessage(caught));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adapter, client, refreshKey]);

  const reload = useCallback(() => setRefreshKey((value) => value + 1), []);
  return { rows, allowed, loading, error, reload };
}

function verificationStatusLabel(status: string, messages: AdminMessages): string {
  if (status === "pending") return messages.shared.verification.pending;
  if (status === "approved") return messages.shared.verification.approved;
  if (status === "rejected") return messages.shared.verification.rejected;
  return status;
}

export function AdminModerationQueue({
  client,
  adapter = moderationAdapter,
}: {
  readonly client: WorkspaceClient;
  readonly adapter?: ModerationAdapter | undefined;
}): ReactNode {
  const { messages } = useApp();
  const m = messages.adminScreens;
  const copy = m.moderation;
  const { rows, allowed, loading, error } = usePendingProfiles(client, adapter);

  // A denied verdict renders nothing: the queue itself is not a public screen.
  if (allowed === false && !error) return null;

  return (
    <section className="card" aria-labelledby="admin-moderation-title">
      <div className="between wrap">
        <div>
          <h2 className="card-title" id="admin-moderation-title">
            {copy.queueTitle}
          </h2>
          <p className="small muted">{copy.queueBody}</p>
        </div>
        <StatusPill label={copy.serverRolePill} tone="info" />
      </div>

      {loading ? (
        <p className="loading" role="status">
          {copy.checkingAccess}
        </p>
      ) : null}
      {error ? <ErrorState message={error} /> : null}
      {allowed && !loading && rows.length === 0 ? (
        <EmptyState message={copy.queueEmpty} />
      ) : null}
      {allowed && rows.length > 0 ? (
        <DataTable label={copy.queueTable}>
          <caption className="sr-only">{copy.queueTable}</caption>
          <thead>
            <tr>
              <th scope="col">{m.shared.organization}</th>
              <th scope="col">{m.shared.type}</th>
              <th scope="col">{m.shared.state}</th>
              <th scope="col">{copy.submitted}</th>
              <th scope="col">{m.shared.action}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((profile) => (
              <tr key={profile.organizationId}>
                <td data-label={m.shared.organization}>{profile.displayName}</td>
                <td data-label={m.shared.type}>{m.shared.typeSupplier}</td>
                <td data-label={m.shared.state}>
                  <StatusBadge label={m.shared.verification.pending} tone="warning" />
                </td>
                <td data-label={copy.submitted}>{formatAdminDate(profile.createdAt)}</td>
                <td data-label={m.shared.action}>
                  <Link
                    className="btn btn-outline"
                    to={`/admin/moderation/${profile.organizationId}`}
                  >
                    {m.shared.verify}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      ) : null}
      {allowed ? <p className="footer-note">{copy.queueFooter}</p> : null}
    </section>
  );
}

interface DecisionOutcome {
  readonly decision: "approve" | "reject";
  readonly eventId: string;
  /** The reviewed organization; the receipt does not follow navigation. */
  readonly organizationId: string;
}

export function AdminModerationDetail({
  client,
  adapter = moderationAdapter,
}: {
  readonly client: WorkspaceClient;
  readonly adapter?: ModerationAdapter | undefined;
}): ReactNode {
  const { messages } = useApp();
  const m = messages.adminScreens;
  const copy = m.moderation;
  const { organizationId = "" } = useParams();
  const { rows, allowed, loading, error, reload } = usePendingProfiles(client, adapter);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [outcome, setOutcome] = useState<DecisionOutcome | null>(null);

  const profile = rows.find((row) => row.organizationId === organizationId) ?? null;
  const profileSubmissionId = profile?.submissionId ?? null;

  // The draft reason belongs to the application it was written for. When the
  // supplier resubmits and the queue returns a new application id, clear it so
  // the old text is never sent against the replacement. The saved receipt is
  // kept: a successful decision removes the profile from the pending queue.
  const reasonApplicationRef = useRef<string | null>(null);
  useEffect(() => {
    if (reasonApplicationRef.current === profileSubmissionId) return;
    reasonApplicationRef.current = profileSubmissionId;
    setReason("");
  }, [profileSubmissionId]);

  // A receipt is shown only for the organization it was recorded for, so it
  // cannot follow navigation to another profile.
  const receipt = outcome?.organizationId === organizationId ? outcome : null;

  async function decide(decision: "approve" | "reject"): Promise<void> {
    if (!profile || busy || reason.trim().length === 0) return;
    setBusy(true);
    setActionError("");
    try {
      const eventId = await adapter.decide(
        client,
        profile.organizationId,
        decision,
        reason,
        profile.submissionId,
      );
      setOutcome({ decision, eventId, organizationId: profile.organizationId });
      reload();
    } catch (caught) {
      setActionError(moderationErrorMessage(caught));
      // A changed application means this page is stale; reload the queue.
      if (
        caught instanceof ModerationError &&
        (caught.code === "stale_application" || caught.code === "invalid_transition")
      ) {
        reload();
      }
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void decide("approve");
  }

  if (receipt) {
    return (
      <div className="stack">
        <PageHeader
          eyebrow={copy.eyebrow}
          title={copy.receiptTitle}
          description={copy.receiptDescription}
        />
        <Notice tone="success">
          {receipt.decision === "approve" ? copy.receiptApproved : copy.receiptRejected}
          {copy.receiptSuffixPrefix}
          {receipt.eventId.slice(-8)}
          {copy.receiptSuffixEnd}
        </Notice>
        <div className="action-row">
          <Link className="btn btn-primary" to="/admin">
            {m.shared.toOverview}
          </Link>
          <Link className="btn btn-ghost" to="/admin/organizations">
            {m.shared.allOrganizations}
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="stack">
        <PageHeader eyebrow={copy.eyebrow} title={copy.detailTitle} />
        <p className="loading" role="status">
          {copy.detailLoading}
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="stack">
        <PageHeader eyebrow={copy.eyebrow} title={copy.detailTitle} />
        <ErrorState message={error} />
        <Link className="btn btn-ghost" to="/admin">
          {m.shared.toOverview}
        </Link>
      </div>
    );
  }

  if (allowed === false) {
    return (
      <div className="stack">
        <PageHeader eyebrow={copy.eyebrow} title={copy.detailTitle} />
        <Notice tone="warn">{copy.accessRestricted}</Notice>
      </div>
    );
  }

  if (!profile) {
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
            <Link className="btn btn-ghost" to="/admin">
              {m.shared.toOverview}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={`${copy.headingPrefix}${profile.displayName}`}
        description={`${copy.descriptionPrefix}${profile.organizationId.slice(-8)}${copy.descriptionSuffix}`}
        actions={
          <Link className="btn btn-ghost" to="/admin/organizations">
            {m.shared.allOrganizations}
          </Link>
        }
      />

      <Notice tone="warn">{copy.orgNotice}</Notice>

      <div className="two-col">
        <section className="card" aria-labelledby="admin-moderation-data-title">
          <div className="between wrap">
            <h2 className="card-title" id="admin-moderation-data-title">
              {copy.dataTitle}
            </h2>
            <StatusBadge
              label={verificationStatusLabel(profile.verificationStatus, m)}
              tone="warning"
            />
          </div>
          <div className="costrow mt16">
            <span>{m.shared.type}</span>
            <strong>{m.shared.typeSupplier}</strong>
          </div>
          <div className="costrow">
            <span>{m.shared.organization}</span>
            <strong>{profile.organizationId.slice(-8)}</strong>
          </div>
          <div className="costrow">
            <span>{copy.cityLabel}</span>
            <span className="muted">{copy.cityUnknown}</span>
          </div>
          <div className="costrow">
            <span>{copy.categoriesLabel}</span>
            <span className="muted">{copy.categoriesUnknown}</span>
          </div>
          <div className="costrow">
            <span>{copy.documentsLabel}</span>
            <span className="muted">{copy.documentsUnknown}</span>
          </div>
          <div className="divider" />

          {actionError ? (
            <p className="error" role="alert">
              {actionError}
            </p>
          ) : null}

          <form className="account-form" onSubmit={submit}>
            <label className="field" htmlFor="moderation-reason">
              {copy.reasonLabel}
              <textarea
                id="moderation-reason"
                rows={3}
                maxLength={1000}
                required
                placeholder={copy.reasonPlaceholder}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
            <div className="action-row mt16">
              <Button
                type="submit"
                variant="primary"
                disabled={busy || reason.trim().length === 0}
              >
                {copy.approve}
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={busy || reason.trim().length === 0}
                onClick={() => void decide("reject")}
              >
                {copy.reject}
              </Button>
              <DisabledAction label={copy.requestInfo} reason={copy.requestInfoReason} />
            </div>
            <p className="small muted mt16">{copy.reasonNote}</p>
          </form>
        </section>

        <aside className="card">
          <h2 className="card-title">{copy.historyTitle}</h2>
          <div className="timeline">
            <div className="timeline-item">
              <span className="timeline-dot" aria-hidden="true" />
              <div>
                <strong>{copy.historyCreated}</strong>
                <p>
                  {formatAdminDate(profile.createdAt)}
                  {copy.historyCreatedSuffix}
                </p>
              </div>
            </div>
            <div className="timeline-item">
              <span className="timeline-dot" aria-hidden="true" />
              <div>
                <strong>{copy.historyWaiting}</strong>
                <p>
                  {verificationStatusLabel(profile.verificationStatus, m)}
                  {copy.historyWaitingSuffix}
                </p>
              </div>
            </div>
          </div>
          <p className="footer-note">{copy.historyFooter}</p>
        </aside>
      </div>
    </div>
  );
}
