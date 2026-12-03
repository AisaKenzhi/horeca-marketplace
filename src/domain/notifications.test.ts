import { describe, expect, it } from "vitest";
import {
  isNotificationEventType,
  isNotificationState,
  notificationDeepLinkIsSafe,
  notificationEventIsOperational,
  notificationEventIsOptional,
  notificationEventLabel,
  notificationEventPrefixIsKnown,
  notificationObjectTypeLabel,
  notificationStateLabel,
} from "@/domain/notifications";

describe("notification domain rules", () => {
  it("labels every known event type without leaking raw values", () => {
    expect(notificationEventLabel("buyer_suborder.awaiting_decision")).toBe(
      "Поставщик предложил новые условия",
    );
    expect(notificationEventLabel("supplier_profile.moderation_approved")).toBe(
      "Профиль поставщика одобрен",
    );
    expect(notificationEventLabel("unknown.event")).toBe("Уведомление");
    expect(notificationEventLabel(null)).toBe("Уведомление");
  });

  it("separates optional informational events from operational ones", () => {
    expect(notificationEventIsOptional("buyer_suborder.terms_accepted")).toBe(true);
    expect(notificationEventIsOptional("supplier_suborder.terms_accepted")).toBe(true);
    expect(notificationEventIsOptional("buyer_suborder.awaiting_decision")).toBe(false);
    expect(notificationEventIsOperational("buyer_suborder.awaiting_decision")).toBe(true);
    expect(notificationEventIsOperational("supplier_profile.moderation_rejected")).toBe(
      true,
    );
    expect(notificationEventIsOptional("not.an.event")).toBe(false);
    expect(notificationEventIsOperational("not.an.event")).toBe(false);
  });

  it("labels delivery states and rejects an unknown state safely", () => {
    expect(notificationStateLabel("pending")).toBe("В локальной очереди");
    expect(notificationStateLabel("acknowledged")).toBe("Доставлено локально");
    expect(notificationStateLabel("dead_letter")).toBe("Ошибка доставки (dead-letter)");
    expect(notificationStateLabel("consent_withheld")).toBe("Скрыто по согласию");
    expect(notificationStateLabel("leaked_sql")).toBe("Состояние неизвестно");
    expect(isNotificationState("pending")).toBe(true);
    expect(isNotificationState("leaked_sql")).toBe(false);
  });

  it("accepts only in-app anchor deep links", () => {
    expect(notificationDeepLinkIsSafe("#workspace-inbox")).toBe(true);
    expect(notificationDeepLinkIsSafe("#workspace-terms")).toBe(true);
    expect(notificationDeepLinkIsSafe("https://evil.example")).toBe(false);
    expect(notificationDeepLinkIsSafe("javascript:alert(1)")).toBe(false);
    expect(notificationDeepLinkIsSafe("workspace-inbox")).toBe(false);
    expect(notificationDeepLinkIsSafe("")).toBe(false);
  });

  it("recognises known event prefixes and object types", () => {
    expect(notificationEventPrefixIsKnown("supplier_suborder.awaiting_supplier")).toBe(
      true,
    );
    expect(notificationEventPrefixIsKnown("supplier_profile.moderation_approved")).toBe(
      true,
    );
    expect(notificationEventPrefixIsKnown("internal.sql_error")).toBe(false);
    expect(notificationObjectTypeLabel("supplier_suborder")).toBe("Подзаказ");
    expect(notificationObjectTypeLabel("supplier_profile")).toBe("Профиль поставщика");
    expect(notificationObjectTypeLabel("other")).toBe("Объект");
    expect(isNotificationEventType("buyer_suborder.terms_rejected")).toBe(true);
    expect(isNotificationEventType("buyer_suborder.terms_rejected ")).toBe(false);
  });
});
