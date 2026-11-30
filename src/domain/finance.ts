/**
 * FIN-01 — deterministic settlement arithmetic for the synthetic pilot.
 *
 * Money stays in integer KZT units via `Money`. Commission and tax are stored
 * as integer basis points in separate fields; the values below are reversible
 * TEST fixtures, not commercial terms, tax rates or provider fees.
 */
import { addMoney, money, multiplyMoney, subMoney, type Money } from "./money";

export const TEST_FINANCE_RULES = {
  /** 500 bps = 5% in the synthetic scenario only. */
  commissionBps: 500,
  /** 0 bps in fixtures; the real rate is an operator/accountant decision. */
  taxBps: 0,
  deliveryFee: 0,
} as const;

const BPS_DENOMINATOR = 10_000;

export interface Settlement {
  readonly gross: Money;
  readonly commission: Money;
  readonly tax: Money;
  readonly delivery: Money;
  readonly supplierPayout: Money;
  readonly buyerTotal: Money;
}

function assertBps(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0 || value > BPS_DENOMINATOR) {
    throw new Error(`${label} must be an integer between 0 and 10000 bps`);
  }
}

/** Integer half-up percentage, never floating-point money. */
export function applyBps(value: Money, bps: number): Money {
  assertBps(bps, "rate");
  return money(
    Math.floor((value.amount * bps + BPS_DENOMINATOR / 2) / BPS_DENOMINATOR),
    value.currency,
  );
}

export function calculateSettlement(
  unitPrice: Money,
  quantity: number,
  rules: {
    readonly commissionBps: number;
    readonly taxBps: number;
    readonly deliveryFee: number;
  } = TEST_FINANCE_RULES,
): Settlement {
  assertBps(rules.commissionBps, "commissionBps");
  assertBps(rules.taxBps, "taxBps");
  if (!Number.isSafeInteger(rules.deliveryFee) || rules.deliveryFee < 0) {
    throw new Error("deliveryFee must be a non-negative integer");
  }
  const gross = multiplyMoney(unitPrice, quantity);
  const commission = applyBps(gross, rules.commissionBps);
  const tax = applyBps(gross, rules.taxBps);
  const delivery = money(rules.deliveryFee, unitPrice.currency);
  return {
    gross,
    commission,
    tax,
    delivery,
    supplierPayout: subMoney(subMoney(gross, commission), tax),
    buyerTotal: addMoney(gross, delivery),
  };
}

/** Reversal is a compensating event; it never edits the original amount. */
export function compensatingRefund(original: Money): Money {
  return money(-original.amount, original.currency);
}

export interface ReconciliationResult {
  readonly matched: boolean;
  readonly difference: Money;
}

export function reconcile(expected: Money, actual: Money): ReconciliationResult {
  const difference = subMoney(actual, expected);
  return { matched: difference.amount === 0, difference };
}
