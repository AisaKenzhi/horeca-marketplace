import { describe, expect, it } from "vitest";
import { createAttemptNonce, submitIdempotencyKey } from "@/domain/idempotency";

describe("idempotency keys", () => {
  it("is stable for the same attempt and changes with the nonce", () => {
    const a = submitIdempotencyKey("mem-buyer-owner", "2026-12-01T09:00:00.000Z", "n1");
    const replay = submitIdempotencyKey(
      "mem-buyer-owner",
      "2026-12-01T09:00:00.000Z",
      "n1",
    );
    const next = submitIdempotencyKey(
      "mem-buyer-owner",
      "2026-12-01T09:00:00.000Z",
      "n2",
    );
    expect(replay).toBe(a);
    expect(next).not.toBe(a);
  });

  it("separates buyers even at the same fixed clock", () => {
    const owner = submitIdempotencyKey(
      "mem-buyer-owner",
      "2026-12-01T09:00:00.000Z",
      "n1",
    );
    const purchaser = submitIdempotencyKey(
      "mem-buyer-purchaser",
      "2026-12-01T09:00:00.000Z",
      "n1",
    );
    expect(owner).not.toBe(purchaser);
  });

  it("creates a fresh nonce for every attempt", () => {
    const nonces = new Set(Array.from({ length: 20 }, () => createAttemptNonce()));
    expect(nonces.size).toBe(20);
  });
});
