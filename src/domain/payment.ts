/**
 * PAY-01 — swappable payment contract with a local mock backend.
 *
 * No provider, credentials, merchant account, live charge or external call.
 * All amounts are integer KZT `Money`; every side effect carries an idempotency
 * key and an expected version. Replay returns the original receipt.
 */
import { money, type Money } from "./money";

export type PaymentStatus = "pending" | "succeeded" | "failed" | "refunded";

export type PaymentErrorCode =
  | "invalid_input"
  | "duplicate_key_conflict"
  | "version_conflict"
  | "provider_unavailable";

export class PaymentError extends Error {
  constructor(
    readonly code: PaymentErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "PaymentError";
  }
}

export interface PaymentCommand {
  readonly requestId: string;
  readonly amount: Money;
  readonly idempotencyKey: string;
  readonly expectedVersion: number;
}

export interface PaymentReceipt {
  readonly paymentId: string;
  readonly requestId: string;
  readonly status: PaymentStatus;
  readonly amount: Money;
  readonly version: number;
  readonly replayed: boolean;
}

export interface RefundCommand {
  readonly paymentId: string;
  readonly idempotencyKey: string;
  readonly expectedVersion: number;
  readonly reason: string;
}

export interface PaymentGateway {
  charge(command: PaymentCommand): Promise<PaymentReceipt>;
  refund(command: RefundCommand): Promise<PaymentReceipt>;
}

function assertCommand(command: PaymentCommand): void {
  if (
    typeof command.requestId !== "string" ||
    command.requestId.trim().length === 0 ||
    typeof command.idempotencyKey !== "string" ||
    command.idempotencyKey.trim().length === 0 ||
    !Number.isSafeInteger(command.expectedVersion) ||
    command.expectedVersion < 1 ||
    !Number.isSafeInteger(command.amount.amount) ||
    command.amount.amount <= 0
  ) {
    throw new PaymentError("invalid_input", "Invalid payment command");
  }
}

/** In-memory deterministic gateway for local tests; never contacts a provider. */
export function createMockPaymentGateway(): PaymentGateway {
  const chargeReceipts = new Map<
    string,
    { readonly receipt: PaymentReceipt; readonly fingerprint: string }
  >();
  const refundReceipts = new Map<string, PaymentReceipt>();
  const versions = new Map<string, number>();
  let sequence = 0;

  function nextId(): string {
    sequence += 1;
    return `mock-payment-${sequence}`;
  }

  return {
    async charge(command) {
      await Promise.resolve();
      assertCommand(command);
      const fingerprint = JSON.stringify([
        command.requestId,
        command.amount.amount,
        command.amount.currency,
        command.expectedVersion,
      ]);
      const existing = chargeReceipts.get(command.idempotencyKey);
      if (existing) {
        if (existing.fingerprint !== fingerprint) {
          throw new PaymentError(
            "duplicate_key_conflict",
            "Idempotency key used for a different payment",
          );
        }
        return { ...existing.receipt, replayed: true };
      }
      const current = versions.get(command.requestId) ?? 1;
      if (current !== command.expectedVersion) {
        throw new PaymentError("version_conflict", "Payment version changed");
      }
      const receipt: PaymentReceipt = {
        paymentId: nextId(),
        requestId: command.requestId,
        status: "succeeded",
        amount: money(command.amount.amount, command.amount.currency),
        version: command.expectedVersion + 1,
        replayed: false,
      };
      chargeReceipts.set(command.idempotencyKey, { receipt, fingerprint });
      versions.set(command.requestId, receipt.version);
      return receipt;
    },

    async refund(command) {
      await Promise.resolve();
      if (
        typeof command.paymentId !== "string" ||
        command.paymentId.trim().length === 0 ||
        typeof command.idempotencyKey !== "string" ||
        command.idempotencyKey.trim().length === 0 ||
        !Number.isSafeInteger(command.expectedVersion) ||
        command.expectedVersion < 1 ||
        command.reason.trim().length === 0
      ) {
        throw new PaymentError("invalid_input", "Invalid refund command");
      }
      const existing = refundReceipts.get(command.idempotencyKey);
      if (existing) return { ...existing, replayed: true };
      const original = [...chargeReceipts.values()].find(
        (entry) => entry.receipt.paymentId === command.paymentId,
      )?.receipt;
      if (!original) {
        throw new PaymentError("invalid_input", "Unknown payment");
      }
      if (original.version !== command.expectedVersion) {
        throw new PaymentError("version_conflict", "Payment version changed");
      }
      const receipt: PaymentReceipt = {
        paymentId: command.paymentId,
        requestId: original.requestId,
        status: "refunded",
        amount: money(-original.amount.amount, original.amount.currency),
        version: original.version + 1,
        replayed: false,
      };
      refundReceipts.set(command.idempotencyKey, receipt);
      versions.set(original.requestId, receipt.version);
      return receipt;
    },
  };
}
