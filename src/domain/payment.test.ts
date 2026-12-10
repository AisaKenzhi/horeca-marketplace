import { describe, expect, it } from "vitest";
import { money } from "./money";
import { createMockPaymentGateway, PaymentError, type PaymentCommand } from "./payment";

const command: PaymentCommand = {
  requestId: "request-1",
  amount: money(1_500),
  idempotencyKey: "idem-1",
  expectedVersion: 1,
};

describe("PAY-01 mock payment contract", () => {
  it("charges once and replays the same receipt for an identical operation", async () => {
    const gateway = createMockPaymentGateway();
    const first = await gateway.charge(command);
    const replay = await gateway.charge(command);
    expect(first.status).toBe("succeeded");
    expect(first.replayed).toBe(false);
    expect(replay.replayed).toBe(true);
    expect(replay.paymentId).toBe(first.paymentId);
    expect(replay.version).toBe(first.version);
  });

  it("rejects reuse of one idempotency key for a different payload", async () => {
    const gateway = createMockPaymentGateway();
    await gateway.charge(command);
    await expect(
      gateway.charge({ ...command, amount: money(1_501) }),
    ).rejects.toMatchObject({ code: "duplicate_key_conflict" });
  });

  it("rejects stale expectedVersion without creating a payment", async () => {
    const gateway = createMockPaymentGateway();
    await expect(
      gateway.charge({ ...command, expectedVersion: 2 }),
    ).rejects.toBeInstanceOf(PaymentError);
    await expect(
      gateway.charge({ ...command, idempotencyKey: "idem-2", expectedVersion: 2 }),
    ).rejects.toMatchObject({ code: "version_conflict" });
  });

  it("records a refund as a compensating negative amount", async () => {
    const gateway = createMockPaymentGateway();
    const charged = await gateway.charge(command);
    const refund = await gateway.refund({
      paymentId: charged.paymentId,
      idempotencyKey: "refund-1",
      expectedVersion: charged.version,
      reason: "synthetic dispute",
    });
    expect(refund.status).toBe("refunded");
    expect(refund.amount.amount).toBe(-1_500);
    expect(charged.amount.amount).toBe(1_500);
  });

  it("replays an identical refund and refuses invalid refund input", async () => {
    const gateway = createMockPaymentGateway();
    const charged = await gateway.charge(command);
    const refundCommand = {
      paymentId: charged.paymentId,
      idempotencyKey: "refund-2",
      expectedVersion: charged.version,
      reason: "synthetic duplicate",
    };
    const first = await gateway.refund(refundCommand);
    const replay = await gateway.refund(refundCommand);
    expect(replay.replayed).toBe(true);
    expect(replay.paymentId).toBe(first.paymentId);
    await expect(gateway.refund({ ...refundCommand, reason: "" })).rejects.toMatchObject({
      code: "invalid_input",
    });
  });
});
