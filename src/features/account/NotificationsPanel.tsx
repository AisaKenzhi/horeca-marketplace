/**
 * OPS-NOTIFY-01 — local in-app notification inbox.
 *
 * The list is an allow-listed projection of the caller's own rows returned by
 * a trusted RPC. This is a local channel: nothing is emailed, texted, pushed or
 * messaged. A read marker is not a business decision. Optional informational
 * notices are hidden when the member declines the optional contact consent;
 * operational notices that need a decision are always kept.
 */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  StatusBadge,
} from "@/components/primitives";
import {
  notificationEventLabel,
  notificationObjectTypeLabel,
  notificationStateLabel,
  type NotificationState,
} from "@/domain/notifications";
import {
  notificationErrorMessage,
  notificationsAdapter,
  type NotificationRow,
  type NotificationsAdapter,
} from "@/data/supabase/notifications";
import type { WorkspaceClient } from "@/data/supabase/workspace";

const STATE_TONE: Readonly<Record<NotificationState, "success" | "warning" | "error">> = {
  pending: "warning",
  acknowledged: "success",
  dead_letter: "error",
  consent_withheld: "warning",
};

function formatTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "время не указано";
  return date.toLocaleString("ru-KZ", { dateStyle: "short", timeStyle: "short" });
}

export interface NotificationsPanelProps {
  readonly client: WorkspaceClient;
  readonly adapter?: NotificationsAdapter;
  /** Reports the unread count so the section nav can show a badge. */
  readonly onUnreadChange?: (count: number) => void;
}

export function NotificationsPanel({
  client,
  adapter = notificationsAdapter,
  onUnreadChange,
}: NotificationsPanelProps): ReactNode {
  const [rows, setRows] = useState<readonly NotificationRow[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    void Promise.all([adapter.list(client), adapter.unreadCount(client)])
      .then(([nextRows, nextUnread]) => {
        if (!active) return;
        setRows(nextRows);
        setUnread(nextUnread);
        onUnreadChange?.(nextUnread);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setRows([]);
        setUnread(0);
        onUnreadChange?.(0);
        setLoadError(notificationErrorMessage(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adapter, client, onUnreadChange, refreshKey]);

  const refresh = useCallback(() => {
    setRefreshKey((value) => value + 1);
  }, []);

  async function markRead(notificationId: string): Promise<void> {
    if (busy) return;
    setBusy(true);
    setActionError("");
    setMessage("");
    try {
      await adapter.markRead(client, notificationId);
      setMessage("Уведомление отмечено прочитанным. Это не решение по закупке.");
      refresh();
    } catch (caught: unknown) {
      setActionError(notificationErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function markAll(): Promise<void> {
    if (busy || unread === 0) return;
    setBusy(true);
    setActionError("");
    setMessage("");
    try {
      const changed = await adapter.markAllRead(client);
      setMessage(
        changed > 0
          ? `Прочитано уведомлений: ${changed}. Это не решение по закупке.`
          : "Непрочитанных уведомлений нет.",
      );
      refresh();
    } catch (caught: unknown) {
      setActionError(notificationErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="workspace-notifications"
      className="card account-section"
      aria-labelledby="workspace-notifications-title"
    >
      <div className="account-section-heading">
        <div>
          <h2 id="workspace-notifications-title" className="card-title">
            Уведомления
          </h2>
          <p className="small muted">Локальный in-app inbox. Непрочитанных: {unread}.</p>
        </div>
        <Button onClick={() => void markAll()} disabled={busy || unread === 0}>
          Отметить все прочитанными
        </Button>
      </div>

      <Notice tone="info">
        Это локальный канал: email, SMS, push и мессенджеры не подключены. Наличие
        уведомления не означает подтверждение, оплату или доставку.{" "}
        <a className="textlink" href="#workspace-privacy">
          Настроить необязательные контакты
        </a>
        .
      </Notice>

      {actionError ? <ErrorState message={actionError} /> : null}
      {message ? (
        <p className="small" role="status" aria-live="polite">
          {message}
        </p>
      ) : null}

      {loading ? <LoadingState message="Загружаем локальные уведомления…" /> : null}
      {loadError && !loading ? (
        <>
          <ErrorState message={loadError} />
          <Button onClick={refresh}>Повторить загрузку</Button>
        </>
      ) : null}

      {!loading && !loadError && rows.length === 0 ? (
        <EmptyState message="Локальных уведомлений нет." />
      ) : null}

      {!loading && !loadError && rows.length > 0 ? (
        <ul className="list-simple" aria-label="Локальные уведомления">
          {rows.map((row) => {
            const unreadRow = row.readAt === null;
            return (
              <li key={row.notificationId}>
                <article className="account-offer">
                  <div className="badge-row">
                    <StatusBadge
                      label={notificationStateLabel(row.state)}
                      tone={STATE_TONE[row.state]}
                    />
                    <span className="badge badge-unknown">
                      {notificationObjectTypeLabel(row.objectType)} · версия{" "}
                      {row.objectVersion}
                    </span>
                    <span
                      className={unreadRow ? "badge badge-stale" : "badge badge-fresh"}
                    >
                      {unreadRow ? "Не прочитано" : "Прочитано"}
                    </span>
                    {row.optional ? (
                      <span className="badge badge-unknown">Информационное</span>
                    ) : null}
                  </div>
                  <h3 className="offer-title">{notificationEventLabel(row.eventType)}</h3>
                  <p className="small muted">
                    Создано: {formatTimestamp(row.createdAt)} · попыток локальной
                    доставки: {row.attempts}
                  </p>
                  <div className="action-row">
                    <a className="textlink" href={row.deepLink}>
                      Открыть раздел →
                    </a>
                    {unreadRow ? (
                      <Button
                        onClick={() => void markRead(row.notificationId)}
                        disabled={busy}
                      >
                        Отметить прочитанным
                      </Button>
                    ) : null}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      ) : null}

      <p className="small muted">
        Отметка «прочитано» меняет только локальное состояние inbox. Она не является
        решением по закупке, подтверждением, оплатой или доставкой.
      </p>
    </section>
  );
}
