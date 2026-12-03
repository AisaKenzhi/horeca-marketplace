/**
 * OPS-NOTIFY-01 local delivery queue.
 *
 * This screen shows only the allow-listed moderator projection returned by the
 * trusted RPC: no recipient user id, no payload. "Доставить локально" and
 * "Ошибка" are local queue operations that record an attempt; they never send
 * email, SMS, push or a messenger message and never change a procurement
 * decision. Every mutation carries the observed attempt count, so a stale row
 * is rejected instead of overwritten.
 */
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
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
  notificationErrorMessage,
  notificationsAdapter,
  type NotificationCursor,
  type NotificationOutboxRow,
  type NotificationsAdapter,
} from "@/data/supabase/notifications";
import type { WorkspaceClient } from "@/data/supabase/workspace";
import {
  notificationEventLabel,
  notificationObjectTypeLabel,
  notificationStateLabel,
  type NotificationState,
} from "@/domain/notifications";
import { formatAdminDate } from "./adminData";

const STATE_TONE: Readonly<Record<NotificationState, StatusTone>> = {
  pending: "warning",
  acknowledged: "success",
  dead_letter: "error",
  consent_withheld: "neutral",
};

/** Matches the server page size; a full page may have older rows after it. */
const PAGE_SIZE = 50;

interface OutboxState {
  readonly rows: readonly NotificationOutboxRow[];
  readonly loading: boolean;
  readonly loadingMore: boolean;
  readonly hasMore: boolean;
  readonly error: string;
  readonly reload: () => void;
  readonly loadMore: () => void;
}

function cursorOf(row: NotificationOutboxRow): NotificationCursor {
  return { beforeCreatedAt: row.createdAt, beforeId: row.notificationId };
}

function useNotificationOutbox(
  client: WorkspaceClient,
  adapter: NotificationsAdapter,
  activeOnly: boolean,
): OutboxState {
  const [rows, setRows] = useState<readonly NotificationOutboxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [cursor, setCursor] = useState<NotificationCursor | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setRows([]);
    setCursor(null);
    setHasMore(false);
    void adapter
      .listOutbox(client, { activeOnly })
      .then((data) => {
        if (!active) return;
        setRows(data);
        setCursor(data.length === PAGE_SIZE ? cursorOf(data[data.length - 1]!) : null);
        setHasMore(data.length === PAGE_SIZE);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setRows([]);
        setError(notificationErrorMessage(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adapter, client, activeOnly, refreshKey]);

  const reload = useCallback(() => setRefreshKey((value) => value + 1), []);
  const loadMore = useCallback(() => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    void adapter
      .listOutbox(client, { activeOnly, before: cursor })
      .then((data) => {
        setRows((current) => [...current, ...data]);
        setCursor(data.length === PAGE_SIZE ? cursorOf(data[data.length - 1]!) : null);
        setHasMore(data.length === PAGE_SIZE);
      })
      .catch((caught: unknown) => {
        setError(notificationErrorMessage(caught));
      })
      .finally(() => setLoadingMore(false));
  }, [adapter, activeOnly, client, cursor, loadingMore]);

  return { rows, loading, loadingMore, hasMore, error, reload, loadMore };
}

export function AdminNotificationsPage({
  client,
  adapter = notificationsAdapter,
}: {
  readonly client: WorkspaceClient;
  readonly adapter?: NotificationsAdapter | undefined;
}): ReactNode {
  const [activeOnly, setActiveOnly] = useState(false);
  const { rows, loading, loadingMore, hasMore, error, reload, loadMore } =
    useNotificationOutbox(client, adapter, activeOnly);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [failureId, setFailureId] = useState<string | null>(null);
  const [failureReason, setFailureReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");

  async function deliver(row: NotificationOutboxRow): Promise<void> {
    if (busyId) return;
    setBusyId(row.notificationId);
    setActionError("");
    setMessage("");
    try {
      await adapter.acknowledgeDelivery(client, row.notificationId, row.attempts);
      setMessage("Попытка доставки записана локально. Внешних отправок не было.");
      setFailureId(null);
      setFailureReason("");
      reload();
    } catch (caught: unknown) {
      setActionError(notificationErrorMessage(caught));
      // A stale attempt count means somebody changed the row: show the queue as
      // it is now instead of retrying with the old count.
      reload();
    } finally {
      setBusyId(null);
    }
  }

  async function recordFailure(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!failureId || !failureReason.trim() || busyId) return;
    const row = rows.find((candidate) => candidate.notificationId === failureId);
    if (!row) {
      setActionError(notificationErrorMessage(undefined));
      setFailureId(null);
      reload();
      return;
    }
    setBusyId(row.notificationId);
    setActionError("");
    setMessage("");
    try {
      const result = await adapter.recordFailure(
        client,
        row.notificationId,
        row.attempts,
        failureReason,
      );
      setMessage(
        result.state === "dead_letter"
          ? "Предел попыток достигнут: запись переведена в dead-letter."
          : `Ошибка записана локально. Попыток: ${result.attempts}.`,
      );
      setFailureId(null);
      setFailureReason("");
      reload();
    } catch (caught: unknown) {
      setActionError(notificationErrorMessage(caught));
      reload();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Администратор · локальный контур"
        title="Уведомления"
        description="Локальная очередь доставки in-app уведомлений. Внешних каналов нет."
      />

      <Notice tone="info">
        Это локальная очередь: email, SMS, push и мессенджеры не подключены. Доставка и
        ошибка лишь фиксируют попытку в локальном контуре. Получатель показан ролью, без
        идентификатора пользователя и без содержимого события.
      </Notice>

      <label className="field field-inline" htmlFor="notification-active-only">
        <input
          id="notification-active-only"
          type="checkbox"
          checked={activeOnly}
          onChange={(event) => setActiveOnly(event.target.checked)}
        />
        Только требующие действия
      </label>

      {actionError ? <ErrorState message={actionError} /> : null}
      {message ? (
        <p className="ok" role="status" aria-live="polite">
          {message}
        </p>
      ) : null}

      {loading ? (
        <p className="loading" role="status">
          Загружаем локальную очередь уведомлений…
        </p>
      ) : null}
      {error && !loading ? <ErrorState message={error} /> : null}
      {!loading && !error && rows.length === 0 ? (
        <EmptyState message="Локальная очередь уведомлений пуста." />
      ) : null}

      {rows.length > 0 ? (
        <DataTable label="Локальная очередь уведомлений">
          <caption className="sr-only">Локальная очередь уведомлений</caption>
          <thead>
            <tr>
              <th scope="col">Событие</th>
              <th scope="col">Объект</th>
              <th scope="col">Получатель</th>
              <th scope="col">Состояние</th>
              <th scope="col">Попытки</th>
              <th scope="col">Ошибка</th>
              <th scope="col">Создано</th>
              <th scope="col">Действие</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const pending = row.state === "pending";
              return (
                <tr key={row.notificationId}>
                  <td data-label="Событие">{notificationEventLabel(row.eventType)}</td>
                  <td data-label="Объект">
                    {notificationObjectTypeLabel(row.objectType)} · версия{" "}
                    {row.objectVersion}
                  </td>
                  <td data-label="Получатель">{row.recipientRole}</td>
                  <td data-label="Состояние">
                    <StatusBadge
                      label={notificationStateLabel(row.state)}
                      tone={STATE_TONE[row.state]}
                    />
                  </td>
                  <td data-label="Попытки">{row.attempts}</td>
                  <td data-label="Ошибка">{row.lastError ?? "—"}</td>
                  <td data-label="Создано">{formatAdminDate(row.createdAt)}</td>
                  <td data-label="Действие">
                    {pending ? (
                      <div className="action-row">
                        <Button
                          onClick={() => void deliver(row)}
                          disabled={busyId === row.notificationId}
                        >
                          Доставить локально
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => {
                            setFailureId(row.notificationId);
                            setFailureReason("");
                            setActionError("");
                            setMessage("");
                          }}
                          disabled={busyId === row.notificationId}
                        >
                          Ошибка
                        </Button>
                      </div>
                    ) : (
                      <span className="small muted">Попыток больше нет</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      ) : null}

      {!loading && !error && hasMore ? (
        <Button onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? "Загружаем ещё…" : "Показать ещё"}
        </Button>
      ) : null}

      {failureId ? (
        <section className="card" aria-labelledby="admin-notification-failure-title">
          <h2 className="card-title" id="admin-notification-failure-title">
            Записать локальную ошибку доставки
          </h2>
          <p className="small muted">
            Причина нужна для локального журнала. После третьей ошибки запись переходит в
            dead-letter; получатель и решение по закупке не меняются.
          </p>
          <form
            className="account-form"
            onSubmit={(event) => {
              void recordFailure(event);
            }}
          >
            <label className="field" htmlFor="notification-failure-reason">
              Причина ошибки
              <input
                id="notification-failure-reason"
                type="text"
                maxLength={160}
                required
                placeholder="Например, локальная проверка не пройдена"
                value={failureReason}
                onChange={(event) => setFailureReason(event.target.value)}
              />
            </label>
            <div className="action-row mt16">
              <Button
                type="submit"
                variant="primary"
                disabled={!failureReason.trim() || busyId !== null}
              >
                Записать ошибку
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setFailureId(null);
                  setFailureReason("");
                }}
              >
                Отмена
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      <p className="footer-note">
        Очередь не отправляет сообщения, не подтверждает закупку, не оплачивает и не
        планирует доставку. Ретраи ограничены локальным контуром.
      </p>
    </div>
  );
}
