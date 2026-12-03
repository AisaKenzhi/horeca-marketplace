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

function verificationStatusLabel(status: string): string {
  if (status === "pending") return "На рассмотрении";
  if (status === "approved") return "Одобрен";
  if (status === "rejected") return "Отклонён";
  return status;
}

export function AdminModerationQueue({
  client,
  adapter = moderationAdapter,
}: {
  readonly client: WorkspaceClient;
  readonly adapter?: ModerationAdapter | undefined;
}): ReactNode {
  const { rows, allowed, loading, error } = usePendingProfiles(client, adapter);

  // A denied verdict renders nothing: the queue itself is not a public screen.
  if (allowed === false && !error) return null;

  return (
    <section className="card" aria-labelledby="admin-moderation-title">
      <div className="between wrap">
        <div>
          <h2 className="card-title" id="admin-moderation-title">
            Очередь модерации
          </h2>
          <p className="small muted">
            Профили, ожидающие решения. Доступ подтверждает доверенная серверная роль, а
            не клиентский флаг.
          </p>
        </div>
        <StatusPill label="Доступ по серверной роли" tone="info" />
      </div>

      {loading ? (
        <p className="loading" role="status">
          Проверяем полномочия…
        </p>
      ) : null}
      {error ? <ErrorState message={error} /> : null}
      {allowed && !loading && rows.length === 0 ? (
        <EmptyState message="Ожидающих проверки профилей нет." />
      ) : null}
      {allowed && rows.length > 0 ? (
        <DataTable label="Очередь проверки поставщиков">
          <caption className="sr-only">Очередь проверки поставщиков</caption>
          <thead>
            <tr>
              <th scope="col">Организация</th>
              <th scope="col">Тип</th>
              <th scope="col">Состояние</th>
              <th scope="col">Подана</th>
              <th scope="col">Действие</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((profile) => (
              <tr key={profile.organizationId}>
                <td data-label="Организация">{profile.displayName}</td>
                <td data-label="Тип">Поставщик</td>
                <td data-label="Состояние">
                  <StatusBadge label="На рассмотрении" tone="warning" />
                </td>
                <td data-label="Подана">{formatAdminDate(profile.createdAt)}</td>
                <td data-label="Действие">
                  <Link
                    className="btn btn-outline"
                    to={`/admin/moderation/${profile.organizationId}`}
                  >
                    Проверить
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      ) : null}
      {allowed ? (
        <p className="footer-note">
          Решение — внутренний статус локального прототипа. Оно не является юридической
          верификацией, сертификацией качества или разрешением на реальные закупки.
        </p>
      ) : null}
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
          eyebrow="Модерация / профиль"
          title="Профиль рассмотрен"
          description="Решение записано в append-only журнал локального контура."
        />
        <Notice tone="success">
          {receipt.decision === "approve" ? "Профиль одобрен" : "Профиль отклонён"}:
          решение записано (событие {receipt.eventId.slice(-8)}).
        </Notice>
        <div className="action-row">
          <Link className="btn btn-primary" to="/admin">
            К обзору платформы
          </Link>
          <Link className="btn btn-ghost" to="/admin/organizations">
            Все организации
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="stack">
        <PageHeader eyebrow="Модерация / профиль" title="Проверка поставщика" />
        <p className="loading" role="status">
          Загружаем профиль…
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="stack">
        <PageHeader eyebrow="Модерация / профиль" title="Проверка поставщика" />
        <ErrorState message={error} />
        <Link className="btn btn-ghost" to="/admin">
          К обзору платформы
        </Link>
      </div>
    );
  }

  if (allowed === false) {
    return (
      <div className="stack">
        <PageHeader eyebrow="Модерация / профиль" title="Проверка поставщика" />
        <Notice tone="warn">
          Доступ к проверке профиля ограничен: у этой учётной записи нет доверенной роли
          модератора.
        </Notice>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="stack">
        <PageHeader
          eyebrow="Модерация / профиль"
          title="Профиль недоступен"
          description="Профиль не найден, уже рассмотрен или находится вне вашего доступа."
        />
        <EmptyState
          message="Профиль недоступен или уже рассмотрен."
          action={
            <Link className="btn btn-ghost" to="/admin">
              К обзору платформы
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Модерация / профиль"
        title={`Проверка · ${profile.displayName}`}
        description={`Организация ${profile.organizationId.slice(-8)} · заявка профиля локального демо-контура`}
        actions={
          <Link className="btn btn-ghost" to="/admin/organizations">
            Все организации
          </Link>
        }
      />

      <Notice tone="warn">
        В локальном контуре нет реальной бизнес-проверки, документов или реестров. Ни одно
        действие здесь не удостоверяет качество товара и не разрешает реальные закупки.
      </Notice>

      <div className="two-col">
        <section className="card" aria-labelledby="admin-moderation-data-title">
          <div className="between wrap">
            <h2 className="card-title" id="admin-moderation-data-title">
              Данные на рассмотрении
            </h2>
            <StatusBadge
              label={verificationStatusLabel(profile.verificationStatus)}
              tone="warning"
            />
          </div>
          <div className="costrow mt16">
            <span>Тип</span>
            <strong>Поставщик</strong>
          </div>
          <div className="costrow">
            <span>Организация</span>
            <strong>{profile.organizationId.slice(-8)}</strong>
          </div>
          <div className="costrow">
            <span>Город</span>
            <span className="muted">Не указан в локальном профиле</span>
          </div>
          <div className="costrow">
            <span>Категории</span>
            <span className="muted">Не указаны в локальном профиле</span>
          </div>
          <div className="costrow">
            <span>Документы</span>
            <span className="muted">Не загружались</span>
          </div>
          <div className="divider" />

          {actionError ? (
            <p className="error" role="alert">
              {actionError}
            </p>
          ) : null}

          <form className="account-form" onSubmit={submit}>
            <label className="field" htmlFor="moderation-reason">
              Причина решения
              <textarea
                id="moderation-reason"
                rows={3}
                maxLength={1000}
                required
                placeholder="Причина обязательна для одобрения и отклонения"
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
                Одобрить
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={busy || reason.trim().length === 0}
                onClick={() => void decide("reject")}
              >
                Отклонить
              </Button>
              <DisabledAction
                label="Запросить сведения"
                reason="В локальном демо адаптер поддерживает только одобрение и отклонение: запрос сведений не подключён."
              />
            </div>
            <p className="small muted mt16">
              Причина обязательна и записывается в append-only журнал. Исправление —
              только новым компенсирующим событием.
            </p>
          </form>
        </section>

        <aside className="card">
          <h2 className="card-title">История проверки</h2>
          <div className="timeline">
            <div className="timeline-item">
              <span className="timeline-dot" aria-hidden="true" />
              <div>
                <strong>Заявка профиля создана</strong>
                <p>{formatAdminDate(profile.createdAt)} · поставщик</p>
              </div>
            </div>
            <div className="timeline-item">
              <span className="timeline-dot" aria-hidden="true" />
              <div>
                <strong>Ожидает решения модератора</strong>
                <p>
                  {verificationStatusLabel(profile.verificationStatus)} · синтетический
                  локальный пример
                </p>
              </div>
            </div>
          </div>
          <p className="footer-note">
            Реальная история решений хранится в приватной append-only схеме; экран
            показывает только безопасный статус.
          </p>
        </aside>
      </div>
    </div>
  );
}
