/**
 * Local abuse limits for side-effecting demo operations.
 *
 * The demo path has no server, so these limits live at the repository boundary
 * (the demo "server") and are deliberately pure and clock-injected: the caller
 * passes the session clock, and the same inputs always produce the same
 * decision. They protect a single browser session from accidental or scripted
 * double-submits and runaway imports; they are NOT a defence against a
 * determined attacker, because a page reload starts a fresh in-memory state.
 * The account path enforces its own limits inside the database RPCs.
 *
 * Two dimensions are modelled:
 *   - a short fixed-window rate per acting user (burst protection);
 *   - a rolling daily quota per acting organization (tenant budget).
 *
 * A denied attempt never extends the block: the counter stays at its previous
 * value and the caller is told how long to wait.
 */

export type AbuseOperation =
  "submit_basket" | "reorder_into_basket" | "apply_catalog_import";

export interface AbusePolicy {
  /** Burst window applied per acting user. */
  readonly rateWindowMs: number;
  readonly rateMax: number;
  /** Tenant budget applied per acting organization. */
  readonly quotaWindowMs: number;
  readonly quotaMax: number;
}

/**
 * Conservative demo limits. A normal person never comes close to these in one
 * session; a double-click or retry loop does.
 */
export const ABUSE_LIMITS: Readonly<Record<AbuseOperation, AbusePolicy>> = {
  submit_basket: {
    rateWindowMs: 60_000,
    rateMax: 6,
    quotaWindowMs: 86_400_000,
    quotaMax: 120,
  },
  reorder_into_basket: {
    rateWindowMs: 60_000,
    rateMax: 30,
    quotaWindowMs: 86_400_000,
    quotaMax: 300,
  },
  apply_catalog_import: {
    rateWindowMs: 60_000,
    rateMax: 6,
    quotaWindowMs: 86_400_000,
    quotaMax: 100,
  },
};

export interface AbuseCounter {
  /** Epoch-aligned start of the window this counter belongs to. */
  readonly windowStartMs: number;
  readonly count: number;
}

export interface AbuseState {
  /** Per-user burst counters, keyed by operation + user id. */
  readonly rate: Readonly<Record<string, AbuseCounter>>;
  /** Per-tenant budget counters, keyed by operation + organization id. */
  readonly quota: Readonly<Record<string, AbuseCounter>>;
}

export const EMPTY_ABUSE_STATE: AbuseState = { rate: {}, quota: {} };

export interface AbuseKeys {
  readonly userKey: string;
  readonly orgKey: string;
}

export type AbuseDenial =
  | { readonly allowed: true; readonly state: AbuseState }
  | {
      readonly allowed: false;
      readonly reason: "rate" | "quota";
      /** Whole seconds until the blocking window ends, never less than 1. */
      readonly retryAfterSeconds: number;
      /** Unchanged state: a denied attempt does not consume budget. */
      readonly state: AbuseState;
    };

const keyFor = (operation: AbuseOperation, key: string): string =>
  `${operation}\u0000${key}`;

function windowStart(nowMs: number, windowMs: number): number {
  return Math.floor(nowMs / windowMs) * windowMs;
}

function currentCount(
  counters: Readonly<Record<string, AbuseCounter>>,
  key: string,
  startMs: number,
): number {
  const counter = counters[key];
  return counter !== undefined && counter.windowStartMs === startMs ? counter.count : 0;
}

function retryAfterSeconds(nowMs: number, startMs: number, windowMs: number): number {
  return Math.max(1, Math.ceil((startMs + windowMs - nowMs) / 1_000));
}

/**
 * Consume one unit of budget for `operation`.
 *
 * Returns the next state; the caller must persist it (the repository keeps it
 * in memory). Both dimensions are evaluated before anything is committed, so a
 * quota denial does not silently burn a rate unit.
 */
export function consumeAbuseBudget(
  state: AbuseState,
  operation: AbuseOperation,
  policy: AbusePolicy,
  keys: AbuseKeys,
  nowMs: number,
): AbuseDenial {
  if (!Number.isFinite(nowMs) || nowMs < 0) {
    throw new Error("consumeAbuseBudget requires a finite, non-negative clock");
  }

  const rateKey = keyFor(operation, `user:${keys.userKey}`);
  const quotaKey = keyFor(operation, `org:${keys.orgKey}`);
  const rateStart = windowStart(nowMs, policy.rateWindowMs);
  const quotaStart = windowStart(nowMs, policy.quotaWindowMs);
  const nextRateCount = currentCount(state.rate, rateKey, rateStart) + 1;
  const nextQuotaCount = currentCount(state.quota, quotaKey, quotaStart) + 1;

  if (nextRateCount > policy.rateMax) {
    return {
      allowed: false,
      reason: "rate",
      retryAfterSeconds: retryAfterSeconds(nowMs, rateStart, policy.rateWindowMs),
      state,
    };
  }
  if (nextQuotaCount > policy.quotaMax) {
    return {
      allowed: false,
      reason: "quota",
      retryAfterSeconds: retryAfterSeconds(nowMs, quotaStart, policy.quotaWindowMs),
      state,
    };
  }

  return {
    allowed: true,
    state: {
      rate: {
        ...state.rate,
        [rateKey]: { windowStartMs: rateStart, count: nextRateCount },
      },
      quota: {
        ...state.quota,
        [quotaKey]: { windowStartMs: quotaStart, count: nextQuotaCount },
      },
    },
  };
}
