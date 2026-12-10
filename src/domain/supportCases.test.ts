// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  canTransitionSupportCase,
  isSupportCaseCategory,
  isSupportCaseEventType,
  isSupportCaseStatus,
  nextSupportCaseStatuses,
  supportCaseCategoryLabel,
  supportCaseEventTypeLabel,
  supportCaseStatusLabel,
  type SupportCaseStatus,
} from "./supportCases";

describe("support case rules", () => {
  it("accepts only the catalogued statuses and categories", () => {
    expect(isSupportCaseStatus("in_review")).toBe(true);
    expect(isSupportCaseStatus("done")).toBe(false);
    expect(isSupportCaseCategory("shortage")).toBe(true);
    expect(isSupportCaseCategory("refund")).toBe(false);
    expect(isSupportCaseEventType("compensated")).toBe(true);
    expect(isSupportCaseEventType("edited")).toBe(false);
  });

  it("allows forward moves and a reasoned reopen only", () => {
    expect(nextSupportCaseStatuses("open")).toEqual([
      "in_review",
      "resolved",
      "cancelled",
    ]);
    expect(nextSupportCaseStatuses("in_review")).toEqual(["resolved", "cancelled"]);
    expect(nextSupportCaseStatuses("resolved")).toEqual(["in_review"]);
    expect(nextSupportCaseStatuses("cancelled")).toEqual(["in_review"]);

    expect(canTransitionSupportCase("open", "in_review")).toBe(true);
    expect(canTransitionSupportCase("resolved", "in_review")).toBe(true);
    expect(canTransitionSupportCase("cancelled", "in_review")).toBe(true);
    expect(canTransitionSupportCase("in_review", "open")).toBe(false);
    expect(canTransitionSupportCase("resolved", "cancelled")).toBe(false);
    expect(canTransitionSupportCase("open", "open")).toBe(false);
  });

  it("never reports a transition to the same status", () => {
    for (const status of ["open", "in_review", "resolved", "cancelled"] as const) {
      expect(canTransitionSupportCase(status, status)).toBe(false);
    }
  });

  it("labels statuses, categories and event types for the admin screen", () => {
    const labels: Record<SupportCaseStatus, string> = {
      open: "Открыто",
      in_review: "В работе",
      resolved: "Решено",
      cancelled: "Отменено",
    };
    for (const status of Object.keys(labels) as SupportCaseStatus[]) {
      expect(supportCaseStatusLabel(status)).toBe(labels[status]);
    }
    expect(supportCaseCategoryLabel("delivery")).toBe("Доставка");
    expect(supportCaseCategoryLabel("other")).toBe("Другое");
    expect(supportCaseEventTypeLabel("opened")).toBe("Обращение открыто");
    expect(supportCaseEventTypeLabel("compensated")).toBe("Компенсирующая запись");
  });
});
