import { describe, expect, it } from "vitest";
import { MESSAGES } from "@/app/i18n";
import {
  fulfillmentStatusLabel,
  paymentStatusLabel,
  suborderStatusLabel,
} from "@/components/statusLabels";
import type { FulfillmentStatus, PaymentStatus, SuborderStatus } from "@/domain/entities";

/**
 * LOC-01: the domain keeps canonical state values, but every visible status
 * label must follow the active locale. A Kazakh view must never print the
 * Russian status text.
 */
describe("status labels follow the active locale", () => {
  const suborderStates: readonly SuborderStatus[] = [
    "draft",
    "submitted",
    "awaiting_supplier",
    "change_proposed",
    "awaiting_buyer_decision",
    "confirmed",
    "partially_confirmed",
    "rejected",
    "expired",
    "cancelled",
  ];
  const fulfillmentStates: readonly FulfillmentStatus[] = [
    "not_started",
    "packing",
    "ready_for_handover",
    "shipped",
    "delivered",
    "receiving",
    "completed",
  ];
  const paymentStates: readonly PaymentStatus[] = [
    "not_processed",
    "not_applicable_demo",
  ];

  it("covers every suborder state in both locales and translates the critical ones", () => {
    for (const status of suborderStates) {
      expect(suborderStatusLabel(status, MESSAGES.ru)).toBeTruthy();
      expect(suborderStatusLabel(status, MESSAGES.kk)).toBeTruthy();
    }
    expect(suborderStatusLabel("awaiting_buyer_decision", MESSAGES.kk)).toBe(
      "Сатып алушының шешімін күтуде",
    );
    expect(suborderStatusLabel("confirmed", MESSAGES.kk)).not.toBe(
      suborderStatusLabel("confirmed", MESSAGES.ru),
    );
  });

  it("covers every fulfillment state in both locales", () => {
    for (const status of fulfillmentStates) {
      expect(fulfillmentStatusLabel(status, MESSAGES.ru)).toBeTruthy();
      expect(fulfillmentStatusLabel(status, MESSAGES.kk)).toBeTruthy();
    }
    expect(fulfillmentStatusLabel("receiving", MESSAGES.kk)).toBe("Қабылдау");
    expect(fulfillmentStatusLabel("receiving", MESSAGES.kk)).not.toBe(
      fulfillmentStatusLabel("receiving", MESSAGES.ru),
    );
  });

  it("covers every payment state and keeps the payment disclaimer", () => {
    for (const status of paymentStates) {
      expect(paymentStatusLabel(status, MESSAGES.ru)).toBeTruthy();
      expect(paymentStatusLabel(status, MESSAGES.kk)).toBeTruthy();
    }
    expect(paymentStatusLabel("not_processed", MESSAGES.kk)).toMatch(/өңделмейді/);
  });
});
