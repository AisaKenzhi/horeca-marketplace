/**
 * Idempotency keys for side-effecting demo operations.
 *
 * A submit key must identify one buyer attempt, not just a buyer and a clock.
 * The demo clock is fixed, so a key built from `membershipId + nowIso` alone
 * makes every later purchase replay the first receipt. A per-attempt nonce
 * keeps a retry of the *same* attempt idempotent while a new attempt gets a
 * new key and creates a new request.
 *
 * Keys stay opaque to the repository: it only compares them for equality.
 */
let attemptCounter = 0;

/** Fresh nonce for one review/submit attempt. Never reused in a session. */
export function createAttemptNonce(): string {
  attemptCounter += 1;
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `${attemptCounter}-${random}`;
}

/** Stable key for one attempt; replay the same nonce for a safe retry. */
export function submitIdempotencyKey(
  membershipId: string,
  nowIso: string,
  nonce: string,
): string {
  return `submit:${membershipId}:${nowIso}:${nonce}`;
}
