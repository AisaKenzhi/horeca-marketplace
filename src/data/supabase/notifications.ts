/**
 * Client adapter for the local OPS-NOTIFY inbox/outbox.
 *
 * This is a local channel: the server records an in-app notification from an
 * existing workflow/moderation fact and never sends email, SMS, push or a
 * message. Recipients, consent, dedupe, retry and read state are decided by
 * trusted RPCs; this module only validates inputs and maps PostgREST errors to
 * typed codes. It cannot widen access or choose a recipient.
 */
import {
  isNotificationEventType,
  isNotificationState,
  notificationDeepLinkIsSafe,
  type NotificationEventType,
  type NotificationState,
} from "@/domain/notifications";
import type { WorkspaceClient } from "./workspace";

export type NotificationErrorCode =
  | "forbidden"
  | "account_closed"
  | "invalid_input"
  | "not_found"
  | "notification_changed"
  | "notification_not_pending"
  | "operation_failed";

export class NotificationError extends Error {
  constructor(readonly code: NotificationErrorCode) {
    super(code);
    this.name = "NotificationError";
  }
}

type NotificationObjectType = "supplier_suborder" | "supplier_profile";

export interface NotificationRow {
  readonly notificationId: string;
  readonly tenantId: string;
  readonly tenantName: string;
  readonly eventType: NotificationEventType;
  readonly objectType: NotificationObjectType;
  readonly objectId: string;
  readonly objectVersion: number;
  readonly deepLink: string;
  readonly optional: boolean;
  readonly state: NotificationState;
  readonly attempts: number;
  readonly readAt: string | null;
  readonly createdAt: string;
}

/**
 * Opaque keyset cursor: the last row of the previous page. Requesting again with
 * this cursor returns only strictly older rows, so a long queue stays reachable.
 */
export interface NotificationCursor {
  readonly beforeCreatedAt: string;
  readonly beforeId: string;
}

export interface NotificationOutboxOptions {
  readonly activeOnly?: boolean;
  readonly before?: NotificationCursor | null;
}

export interface NotificationOutboxRow {
  readonly notificationId: string;
  readonly tenantId: string;
  readonly eventType: NotificationEventType;
  readonly objectType: NotificationObjectType;
  readonly objectId: string;
  readonly objectVersion: number;
  readonly recipientRole: string;
  readonly optional: boolean;
  readonly state: NotificationState;
  readonly attempts: number;
  readonly nextAttemptDelayMs: number | null;
  readonly lastError: string | null;
  readonly createdAt: string;
}

export interface NotificationFailureResult {
  readonly state: NotificationState;
  readonly attempts: number;
}

export interface NotificationsAdapter {
  list(
    client: WorkspaceClient,
    cursor?: NotificationCursor | null,
  ): Promise<readonly NotificationRow[]>;
  unreadCount(client: WorkspaceClient): Promise<number>;
  markRead(client: WorkspaceClient, notificationId: string): Promise<boolean>;
  markAllRead(client: WorkspaceClient): Promise<number>;
  listOutbox(
    client: WorkspaceClient,
    options?: NotificationOutboxOptions,
  ): Promise<readonly NotificationOutboxRow[]>;
  acknowledgeDelivery(
    client: WorkspaceClient,
    notificationId: string,
    expectedAttempts: number,
  ): Promise<boolean>;
  recordFailure(
    client: WorkspaceClient,
    notificationId: string,
    expectedAttempts: number,
    reason: string,
  ): Promise<NotificationFailureResult>;
}

function errorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) return null;
  return typeof error.code === "string" ? error.code : null;
}

function errorMessage(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("message" in error)) return null;
  return typeof error.message === "string" ? error.message : null;
}

function mapError(error: unknown): NotificationError {
  switch (errorCode(error)) {
    case "42501":
      return new NotificationError(
        errorMessage(error) === "account_closed" ? "account_closed" : "forbidden",
      );
    case "P0002":
    case "PGRST116":
      return new NotificationError("not_found");
    case "23514":
    case "22P02":
      return new NotificationError("invalid_input");
    case "40001":
      return new NotificationError("notification_changed");
    case "55000": {
      const message = errorMessage(error) ?? "";
      if (message === "notification_changed") {
        return new NotificationError("notification_changed");
      }
      if (message === "notification_not_pending") {
        return new NotificationError("notification_not_pending");
      }
      if (message === "notification_not_found") {
        return new NotificationError("not_found");
      }
      return new NotificationError("operation_failed");
    }
    default:
      return new NotificationError("operation_failed");
  }
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

function isCounter(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function requiredString(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new NotificationError("operation_failed");
  }
  return value;
}

function optionalTimestamp(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return requiredString(value);
}

function objectType(value: unknown): NotificationObjectType {
  if (value === "supplier_suborder" || value === "supplier_profile") return value;
  throw new NotificationError("operation_failed");
}

function eventType(value: unknown): NotificationEventType {
  if (!isNotificationEventType(value)) throw new NotificationError("operation_failed");
  return value;
}

function state(value: unknown): NotificationState {
  if (!isNotificationState(value)) throw new NotificationError("operation_failed");
  return value;
}

function deepLink(value: unknown): string {
  if (!notificationDeepLinkIsSafe(value)) throw new NotificationError("operation_failed");
  return value;
}

function requireNotificationId(value: string): string {
  if (!isUuid(value)) throw new NotificationError("invalid_input");
  return value;
}

function requireAttempts(value: number): number {
  if (!isCounter(value)) throw new NotificationError("invalid_input");
  return value;
}

function requireReason(value: string): string {
  const normalized = value.trim();
  if (normalized.length < 1 || normalized.length > 160) {
    throw new NotificationError("invalid_input");
  }
  return normalized;
}

function requireCursor(cursor: NotificationCursor): NotificationCursor {
  if (!isUuid(cursor.beforeId)) throw new NotificationError("invalid_input");
  return {
    beforeCreatedAt: requiredString(cursor.beforeCreatedAt),
    beforeId: cursor.beforeId,
  };
}

function decodeNotification(row: {
  notification_id: unknown;
  tenant_id: unknown;
  tenant_name: unknown;
  event_type: unknown;
  object_type: unknown;
  object_id: unknown;
  object_version: unknown;
  deep_link: unknown;
  optional: unknown;
  state: unknown;
  attempts: unknown;
  read_at: unknown;
  created_at: unknown;
}): NotificationRow {
  if (!isUuid(row.notification_id) || !isUuid(row.tenant_id) || !isUuid(row.object_id)) {
    throw new NotificationError("operation_failed");
  }
  if (!isCounter(row.object_version) || !isCounter(row.attempts)) {
    throw new NotificationError("operation_failed");
  }
  if (typeof row.optional !== "boolean") {
    throw new NotificationError("operation_failed");
  }
  return {
    notificationId: row.notification_id,
    tenantId: row.tenant_id,
    tenantName: requiredString(row.tenant_name),
    eventType: eventType(row.event_type),
    objectType: objectType(row.object_type),
    objectId: row.object_id,
    objectVersion: row.object_version,
    deepLink: deepLink(row.deep_link),
    optional: row.optional,
    state: state(row.state),
    attempts: row.attempts,
    readAt: optionalTimestamp(row.read_at),
    createdAt: requiredString(row.created_at),
  };
}

function decodeOutboxRow(row: {
  notification_id: unknown;
  tenant_id: unknown;
  event_type: unknown;
  object_type: unknown;
  object_id: unknown;
  object_version: unknown;
  recipient_role: unknown;
  optional: unknown;
  state: unknown;
  attempts: unknown;
  next_attempt_delay_ms: unknown;
  last_error: unknown;
  created_at: unknown;
}): NotificationOutboxRow {
  if (!isUuid(row.notification_id) || !isUuid(row.tenant_id)) {
    throw new NotificationError("operation_failed");
  }
  if (!isUuid(row.object_id) || !isCounter(row.object_version)) {
    throw new NotificationError("operation_failed");
  }
  if (!isCounter(row.attempts) || typeof row.optional !== "boolean") {
    throw new NotificationError("operation_failed");
  }
  const delay =
    row.next_attempt_delay_ms === null
      ? null
      : isCounter(row.next_attempt_delay_ms)
        ? row.next_attempt_delay_ms
        : (() => {
            throw new NotificationError("operation_failed");
          })();
  return {
    notificationId: row.notification_id,
    tenantId: row.tenant_id,
    eventType: eventType(row.event_type),
    objectType: objectType(row.object_type),
    objectId: row.object_id,
    objectVersion: row.object_version,
    recipientRole: requiredString(row.recipient_role),
    optional: row.optional,
    state: state(row.state),
    attempts: row.attempts,
    nextAttemptDelayMs: delay,
    lastError:
      typeof row.last_error === "string" && row.last_error.length > 0
        ? row.last_error
        : null,
    createdAt: requiredString(row.created_at),
  };
}

export function notificationErrorMessage(error: unknown): string {
  if (error instanceof NotificationError) {
    switch (error.code) {
      case "forbidden":
        return "У этой учётной записи нет прав на действие с уведомлениями.";
      case "account_closed":
        return "Аккаунт закрыт: уведомления и их состояние недоступны.";
      case "invalid_input":
        return "Проверьте данные действия и повторите попытку.";
      case "not_found":
        return "Уведомление больше недоступно. Обновите список.";
      case "notification_changed":
        return "Состояние уведомления изменилось. Данные обновлены — проверьте перед повтором.";
      case "notification_not_pending":
        return "Уведомление уже доставлено или закрыто: повтор не требуется.";
      case "operation_failed":
        return "Не удалось выполнить действие с уведомлением. Обновите данные.";
    }
  }
  return "Не удалось выполнить действие с уведомлением. Обновите данные.";
}

export const notificationsAdapter: NotificationsAdapter = {
  async list(client, cursor) {
    const page = cursor ? requireCursor(cursor) : null;
    const { data, error } = await client.rpc("list_my_notifications", {
      p_before_created_at: page?.beforeCreatedAt ?? null,
      p_before_id: page?.beforeId ?? null,
      p_limit: 50,
    });
    if (error) throw mapError(error);
    if (!Array.isArray(data)) throw new NotificationError("operation_failed");
    return data.map(decodeNotification);
  },

  async unreadCount(client) {
    const { data, error } = await client.rpc("my_notification_unread_count");
    if (error) throw mapError(error);
    if (!isCounter(data)) throw new NotificationError("operation_failed");
    return data;
  },

  async markRead(client, notificationId) {
    const id = requireNotificationId(notificationId);
    const { data, error } = await client.rpc("mark_my_notification_read", {
      p_notification_id: id,
    });
    if (error) throw mapError(error);
    if (typeof data !== "boolean") throw new NotificationError("operation_failed");
    return data;
  },

  async markAllRead(client) {
    const { data, error } = await client.rpc("mark_all_my_notifications_read");
    if (error) throw mapError(error);
    if (!isCounter(data)) throw new NotificationError("operation_failed");
    return data;
  },

  async listOutbox(client, options) {
    const page = options?.before ? requireCursor(options.before) : null;
    const { data, error } = await client.rpc("list_notification_outbox", {
      p_active_only: options?.activeOnly ?? false,
      p_before_created_at: page?.beforeCreatedAt ?? null,
      p_before_id: page?.beforeId ?? null,
      p_limit: 50,
    });
    if (error) throw mapError(error);
    if (!Array.isArray(data)) throw new NotificationError("operation_failed");
    return data.map(decodeOutboxRow);
  },

  async acknowledgeDelivery(client, notificationId, expectedAttempts) {
    const id = requireNotificationId(notificationId);
    const attempts = requireAttempts(expectedAttempts);
    const { data, error } = await client.rpc("acknowledge_notification_delivery", {
      p_notification_id: id,
      p_expected_attempts: attempts,
    });
    if (error) throw mapError(error);
    if (typeof data !== "boolean") throw new NotificationError("operation_failed");
    return data;
  },

  async recordFailure(client, notificationId, expectedAttempts, reason) {
    const id = requireNotificationId(notificationId);
    const attempts = requireAttempts(expectedAttempts);
    const normalizedReason = requireReason(reason);
    const { data, error } = await client.rpc("record_notification_failure", {
      p_notification_id: id,
      p_expected_attempts: attempts,
      p_reason: normalizedReason,
    });
    if (error) throw mapError(error);
    if (typeof data !== "object" || data === null || Array.isArray(data)) {
      throw new NotificationError("operation_failed");
    }
    const record = data as Record<string, unknown>;
    if (!isCounter(record.attempts) || !isNotificationState(record.state)) {
      throw new NotificationError("operation_failed");
    }
    return { state: record.state, attempts: record.attempts };
  },
};
