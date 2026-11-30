import { describe, expect, it } from "vitest";
import { money, type Money } from "./money";
import {
  applyBps,
  calculateSettlement,
  compensatingRefund,
  reconcile,
  TEST_FINANCE_RULES,
} from "./finance";

const price: Money = money(1_000);

describe("FIN-01 settlement arithmetic", () => {
  it("uses separate integer fields for gross, commission, tax and delivery", () => {
    const result = calculateSettlement(price, 3, {
      commissionBps: 500,
      taxBps: 0,
      deliveryFee: 150,
    });
    expect(result.gross.amount).toBe(3_000);
    expect(result.commission.amount).toBe(150);
    expect(result.tax.amount).toBe(0);
    expect(result.delivery.amount).toBe(150);
    expect(result.supplierPayout.amount).toBe(2_850);
    expect(result.buyerTotal.amount).toBe(3_150);
  });

  it("rounds basis points half-up without floating-point money", () => {
    expect(applyBps(money(101), 500).amount).toBe(5);
    expect(applyBps(money(100), 500).amount).toBe(5);
    expect(applyBps(money(10), 500).amount).toBe(1);
    expect(applyBps(money(1), 100).amount).toBe(0);
  });

  it("rejects non-integer, negative and out-of-range inputs", () => {
    expect(() => calculateSettlement(price, 1.5)).toThrow();
    expect(() =>
      calculateSettlement(price, 1, { ...TEST_FINANCE_RULES, commissionBps: 10_001 }),
    ).toThrow();
    expect(() =>
      calculateSettlement(price, 1, { ...TEST_FINANCE_RULES, taxBps: -1 }),
    ).toThrow();
    expect(() =>
      calculateSettlement(price, 1, { ...TEST_FINANCE_RULES, deliveryFee: -1 }),
    ).toThrow();
  });

  it("records a refund as a compensating reversal, never by editing history", () => {
    expect(compensatingRefund(money(2_850)).amount).toBe(-2_850);
    expect(money(2_850).amount).toBe(2_850);
  });

  it("reconciles expected and actual in integer minor units", () => {
    expect(reconcile(money(3_000), money(3_000))).toEqual({
      matched: true,
      difference: money(0),
    });
    expect(reconcile(money(3_000), money(2_999))).toEqual({
      matched: false,
      difference: money(-1),
    });
  });

  it("keeps fixture rates explicitly synthetic", () => {
    expect(TEST_FINANCE_RULES.commissionBps).toBe(500);
    expect(TEST_FINANCE_RULES.taxBps).toBe(0);
    expect(TEST_FINANCE_RULES.deliveryFee).toBe(0);
  });
});
