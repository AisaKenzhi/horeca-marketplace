/**
 * OPS-NOTIFY-01 — pure notification domain rules.
 *
 * Local channel only: these labels describe in-app inbox/outbox records. They
 * never imply an email, SMS, push or messenger message was sent. Nothing here
 * performs I/O, and an unknown value never leaks raw server text into the UI.
 */

export type NotificationEventType =
  | "supplier_suborder.awaiting_supplier"
  | "supplier_suborder.terms_accepted"
  | "supplier_suborder.terms_rejected"
  | "buyer_suborder.awaiting_decision"
  | "buyer_suborder.terms_accepted"
  | "buyer_suborder.terms_rejected"
  | "supplier_profile.moderation_approved"
  | "supplier_profile.moderation_rejected";

export type NotificationState =
  "pending" | "acknowledged" | "dead_letter" | "consent_withheld";

export const NOTIFICATION_EVENT_TYPES: readonly NotificationEventType[] = [
  "supplier_suborder.awaiting_supplier",
  "supplier_suborder.terms_accepted",
  "supplier_suborder.terms_rejected",
  "buyer_suborder.awaiting_decision",
  "buyer_suborder.terms_accepted",
  "buyer_suborder.terms_rejected",
  "supplier_profile.moderation_approved",
  "supplier_profile.moderation_rejected",
];

/** Informational kinds a recipient may opt out of. Nothing is delivered here. */
export const OPTIONAL_NOTIFICATION_EVENT_TYPES: readonly NotificationEventType[] = [
  "supplier_suborder.terms_accepted",
  "buyer_suborder.terms_accepted",
];

const EVENT_LABELS: Readonly<Record<NotificationEventType, string>> = {
  "supplier_suborder.awaiting_supplier": "Новый подзаказ: нужен ответ поставщика",
  "supplier_suborder.terms_accepted": "Покупатель принял условия",
  "supplier_suborder.terms_rejected": "Покупатель отклонил новые условия",
  "buyer_suborder.awaiting_decision": "Поставщик предложил новые условия",
  "buyer_suborder.terms_accepted": "Поставщик принял условия",
  "buyer_suborder.terms_rejected": "Поставщик отклонил подзаказ",
  "supplier_profile.moderation_approved": "Профиль поставщика одобрен",
  "supplier_profile.moderation_rejected": "Профиль поставщика отклонён",
};

const STATE_LABELS: Readonly<Record<NotificationState, string>> = {
  pending: "В локальной очереди",
  acknowledged: "Доставлено локально",
  dead_letter: "Ошибка доставки (dead-letter)",
  consent_withheld: "Скрыто по согласию",
};

const EVENT_PREFIXES: readonly string[] = [
  "supplier_suborder.",
  "buyer_suborder.",
  "supplier_profile.",
];

function isOneOf<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (values as readonly string[]).includes(value);
}

export function isNotificationEventType(value: unknown): value is NotificationEventType {
  return isOneOf(NOTIFICATION_EVENT_TYPES, value);
}

export function isNotificationState(value: unknown): value is NotificationState {
  return isOneOf(
    ["pending", "acknowledged", "dead_letter", "consent_withheld"] as const,
    value,
  );
}

export function notificationEventLabel(value: unknown): string {
  return isNotificationEventType(value) ? EVENT_LABELS[value] : "Уведомление";
}

export function notificationStateLabel(value: unknown): string {
  return isNotificationState(value) ? STATE_LABELS[value] : "Состояние неизвестно";
}

export function notificationEventIsOptional(value: unknown): boolean {
  return (
    isNotificationEventType(value) && OPTIONAL_NOTIFICATION_EVENT_TYPES.includes(value)
  );
}

/** Operational events need an action or decision, so consent never gates them. */
export function notificationEventIsOperational(value: unknown): boolean {
  return isNotificationEventType(value) && !notificationEventIsOptional(value);
}

/** In-app anchors only; a server value can never open an external URL. */
export function notificationDeepLinkIsSafe(value: unknown): value is string {
  return typeof value === "string" && /^#[a-z0-9-]{1,118}$/.test(value);
}

export function notificationObjectTypeLabel(value: unknown): string {
  if (value === "supplier_suborder") return "Подзаказ";
  if (value === "supplier_profile") return "Профиль поставщика";
  return "Объект";
}

/** A raw event type is only recognisable when it starts with a known prefix. */
export function notificationEventPrefixIsKnown(value: unknown): boolean {
  return (
    typeof value === "string" && EVENT_PREFIXES.some((prefix) => value.startsWith(prefix))
  );
}
