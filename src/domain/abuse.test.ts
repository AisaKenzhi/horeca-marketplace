import { describe, expect, it } from "vitest";
import {
  ABUSE_LIMITS,
  consumeAbuseBudget,
  EMPTY_ABUSE_STATE,
  type AbusePolicy,
  type AbuseState,
} from "@/domain/abuse";

const policy: AbusePolicy = {
  rateWindowMs: 60_000,
  rateMax: 2,
  quotaWindowMs: 3_600_000,
  quotaMax: 3,
};
const keys = { userKey: "user-a", orgKey: "org-a" };
const start = Date.parse("2026-12-03T12:00:00.000Z");

function consume(
  state: AbuseState,
  nowMs: number,
  overrides: Partial<AbusePolicy> = {},
  keyOverrides: Partial<typeof keys> = {},
) {
  return consumeAbuseBudget(
    state,
    "submit_basket",
    { ...policy, ...overrides },
    { ...keys, ...keyOverrides },
    nowMs,
  );
}

describe("consumeAbuseBudget", () => {
  it("allows exactly the burst limit and denies the next attempt in the same window", () => {
    const first = consume(EMPTY_ABUSE_STATE, start);
    expect(first.allowed).toBe(true);
    const second = consume(first.state, start + 1_000);
    expect(second.allowed).toBe(true);
    const denied = consume(second.state, start + 2_000);
    expect(denied.allowed).toBe(false);
    if (denied.allowed) throw new Error("expected denial");
    expect(denied.reason).toBe("rate");
    expect(denied.retryAfterSeconds).toBe(58);
  });

  it("does not consume budget or extend the block when an attempt is denied", () => {
    let state: AbuseState = EMPTY_ABUSE_STATE;
    for (let i = 0; i < 2; i += 1) {
      const decision = consume(state, start);
      if (!decision.allowed) throw new Error("expected allow");
      state = decision.state;
    }
    const denied = consume(state, start + 10_000);
    if (denied.allowed) throw new Error("expected denial");
    expect(denied.state).toBe(state);
    const repeated = consume(denied.state, start + 20_000);
    if (repeated.allowed) throw new Error("expected denial");
    // The window still ends 60s after its start, not after the last attempt.
    expect(repeated.retryAfterSeconds).toBe(40);
  });

  it("resets the burst counter when the window rolls over", () => {
    let state: AbuseState = EMPTY_ABUSE_STATE;
    for (let i = 0; i < 2; i += 1) {
      const decision = consume(state, start);
      if (!decision.allowed) throw new Error("expected allow");
      state = decision.state;
    }
    const nextWindow = consume(state, start + 60_000);
    expect(nextWindow.allowed).toBe(true);
    if (!nextWindow.allowed) throw new Error("expected allow");
    const rateEntry = nextWindow.state.rate[Object.keys(nextWindow.state.rate)[0]!];
    expect(rateEntry).toEqual({ windowStartMs: start + 60_000, count: 1 });
  });

  it("keeps rate budgets separate per acting user", () => {
    let state: AbuseState = EMPTY_ABUSE_STATE;
    for (let i = 0; i < 2; i += 1) {
      const decision = consume(state, start);
      if (!decision.allowed) throw new Error("expected allow");
      state = decision.state;
    }
    const otherUser = consume(state, start, {}, { userKey: "user-b" });
    expect(otherUser.allowed).toBe(true);
  });

  it("enforces the daily tenant quota even when the burst window has room", () => {
    let state: AbuseState = EMPTY_ABUSE_STATE;
    for (let i = 0; i < 3; i += 1) {
      const decision = consume(state, start + i * 60_000);
      expect(decision.allowed).toBe(true);
      if (!decision.allowed) throw new Error("expected allow");
      state = decision.state;
    }
    const denied = consume(state, start + 4 * 60_000);
    expect(denied.allowed).toBe(false);
    if (denied.allowed) throw new Error("expected denial");
    expect(denied.reason).toBe("quota");
    // 4 minutes into an hour-aligned window that started at 12:00.
    expect(denied.retryAfterSeconds).toBe(56 * 60);
  });

  it("keeps quotas separate per tenant", () => {
    let state: AbuseState = EMPTY_ABUSE_STATE;
    for (let i = 0; i < 3; i += 1) {
      const decision = consume(state, start + i * 60_000);
      if (!decision.allowed) throw new Error("expected allow");
      state = decision.state;
    }
    const otherOrg = consume(state, start + 4 * 60_000, {}, { orgKey: "org-b" });
    expect(otherOrg.allowed).toBe(true);
  });

  it("keeps budgets separate per operation", () => {
    let state: AbuseState = EMPTY_ABUSE_STATE;
    for (let i = 0; i < 2; i += 1) {
      const decision = consume(state, start);
      if (!decision.allowed) throw new Error("expected allow");
      state = decision.state;
    }
    const otherOperation = consumeAbuseBudget(
      state,
      "apply_catalog_import",
      policy,
      keys,
      start + 1_000,
    );
    expect(otherOperation.allowed).toBe(true);
  });

  it("does not let a quota denial burn a burst unit", () => {
    const decision = consume(EMPTY_ABUSE_STATE, start, { quotaMax: 0 });
    expect(decision.allowed).toBe(false);
    if (decision.allowed) throw new Error("expected denial");
    expect(decision.state).toBe(EMPTY_ABUSE_STATE);
  });

  it("never reports a retry delay below one second", () => {
    const decision = consume(EMPTY_ABUSE_STATE, start + 59_900, { rateMax: 0 });
    if (decision.allowed) throw new Error("expected denial");
    expect(decision.retryAfterSeconds).toBe(1);
  });

  it("rejects a non-finite clock instead of silently skipping the limit", () => {
    expect(() => consume(EMPTY_ABUSE_STATE, Number.NaN)).toThrow(
      /finite, non-negative clock/,
    );
  });

  it("ships finite, ordered defaults for every operation", () => {
    for (const value of Object.values(ABUSE_LIMITS)) {
      expect(value.rateWindowMs).toBeGreaterThan(0);
      expect(value.quotaWindowMs).toBeGreaterThanOrEqual(value.rateWindowMs);
      expect(value.rateMax).toBeGreaterThan(0);
      expect(value.quotaMax).toBeGreaterThan(value.rateMax);
    }
  });
});
