/**
 * Display-only classification of an observed receiving count.
 *
 * This is a UI label helper, not a domain status and not a decision about
 * acceptance, refund or dispute. The counts themselves come from a synthetic
 * `ReceiptRecord` written by the repository.
 */
export type ObservedLineState = "accepted" | "missing" | "mismatch";

export function observedLineState(
  expectedQuantity: number,
  receivedQuantity: number,
): ObservedLineState {
  if (receivedQuantity < expectedQuantity) return "missing";
  if (receivedQuantity > expectedQuantity) return "mismatch";
  return "accepted";
}
