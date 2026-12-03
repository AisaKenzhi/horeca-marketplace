/**
 * Pure support-case rules for the local platform contour.
 *
 * A case has no approval or money semantics: it records an exception, an
 * internal note, a status change or a compensating correction. The database is
 * the authority; these helpers mirror its allowed transitions so the UI cannot
 * offer an impossible action and tests can pin both sides.
 */

export type SupportCaseStatus = "open" | "in_review" | "resolved" | "cancelled";
export type SupportCaseCategory = "shortage" | "delivery" | "terms" | "other";
export type SupportCaseEventType =
  "opened" | "note_added" | "status_changed" | "compensated";

export const SUPPORT_CASE_STATUSES: readonly SupportCaseStatus[] = [
  "open",
  "in_review",
  "resolved",
  "cancelled",
];

export const SUPPORT_CASE_CATEGORIES: readonly SupportCaseCategory[] = [
  "shortage",
  "delivery",
  "terms",
  "other",
];

export function isSupportCaseStatus(value: string): value is SupportCaseStatus {
  return (SUPPORT_CASE_STATUSES as readonly string[]).includes(value);
}

export function isSupportCaseCategory(value: string): value is SupportCaseCategory {
  return (SUPPORT_CASE_CATEGORIES as readonly string[]).includes(value);
}

export function isSupportCaseEventType(value: string): value is SupportCaseEventType {
  return (
    value === "opened" ||
    value === "note_added" ||
    value === "status_changed" ||
    value === "compensated"
  );
}

/**
 * Forward moves plus a reasoned reopen. Resolved and cancelled cases return to
 * review before any other status, so a mistaken closure is corrected by a new
 * event instead of a silent jump.
 */
export function nextSupportCaseStatuses(
  from: SupportCaseStatus,
): readonly SupportCaseStatus[] {
  switch (from) {
    case "open":
      return ["in_review", "resolved", "cancelled"];
    case "in_review":
      return ["resolved", "cancelled"];
    case "resolved":
    case "cancelled":
      return ["in_review"];
  }
}

export function canTransitionSupportCase(
  from: SupportCaseStatus,
  to: SupportCaseStatus,
): boolean {
  return from !== to && nextSupportCaseStatuses(from).includes(to);
}

export function supportCaseStatusLabel(status: SupportCaseStatus): string {
  switch (status) {
    case "open":
      return "Открыто";
    case "in_review":
      return "В работе";
    case "resolved":
      return "Решено";
    case "cancelled":
      return "Отменено";
  }
}

export function supportCaseCategoryLabel(category: SupportCaseCategory): string {
  switch (category) {
    case "shortage":
      return "Недостача";
    case "delivery":
      return "Доставка";
    case "terms":
      return "Условия";
    case "other":
      return "Другое";
  }
}

export function supportCaseEventTypeLabel(eventType: SupportCaseEventType): string {
  switch (eventType) {
    case "opened":
      return "Обращение открыто";
    case "note_added":
      return "Внутренняя заметка";
    case "status_changed":
      return "Статус изменён";
    case "compensated":
      return "Компенсирующая запись";
  }
}
