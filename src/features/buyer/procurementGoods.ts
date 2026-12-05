import { addMoney, multiplyMoney, zero, type Money } from "@/domain/money";
import type { SuborderRevision, SupplierSuborder } from "@/domain/entities";
import type { Messages } from "@/app/i18n";

/**
 * Best-effort goods value of one suborder using only EFFECTIVE terms:
 * confirmed line snapshots when the branch is confirmed, otherwise the
 * ORIGINAL requested values from the current revision. A supplier proposal is
 * never counted before the buyer accepts its exact revision; the before/after
 * proposal stays visible in the revision view instead. Returns null when a
 * price or quantity is unknown — it is never rendered as 0 ₸.
 */
export function suborderGoods(
  suborder: SupplierSuborder,
  revisions: readonly SuborderRevision[],
): Money | null {
  if (suborder.confirmedLines && suborder.confirmedLines.length > 0) {
    return suborder.confirmedLines.reduce(
      (sum, line) => addMoney(sum, multiplyMoney(line.pricePerSellUnit, line.quantity)),
      zero(),
    );
  }
  const revision = revisions.find((r) => r.id === suborder.currentRevisionId);
  if (!revision) return null;
  let sum: Money = zero();
  for (const line of revision.lines) {
    // Unconfirmed revisions (awaiting a decision, rejected, cancelled) are not
    // binding. Count what the buyer originally requested, not a proposal that
    // was never accepted.
    const price = line.priceBefore;
    const quantity = line.quantityBefore;
    if (price === null || quantity === null) return null;
    sum = addMoney(sum, multiplyMoney(price, quantity));
  }
  return sum;
}

/**
 * The supplier's PROPOSED goods value for the current revision, shown apart
 * from effective totals until the buyer accepts that exact revision. Returns
 * null when any proposed value is unknown.
 */
export function suborderProposedGoods(
  suborder: SupplierSuborder,
  revisions: readonly SuborderRevision[],
): Money | null {
  const revision = revisions.find((r) => r.id === suborder.currentRevisionId);
  if (!revision) return null;
  let sum: Money = zero();
  for (const line of revision.lines) {
    const price = line.priceAfter ?? line.priceBefore;
    const quantity = line.quantityAfter ?? line.quantityBefore;
    if (price === null || quantity === null) return null;
    sum = addMoney(sum, multiplyMoney(price, quantity));
  }
  return sum;
}

/** Human short date used by the procurement screens. */
export function formatProcurementDate(iso: string, messages: Messages): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.valueOf())) {
    return messages.buyerScreens.procurement.dateUnknown;
  }
  return parsed.toLocaleString("ru-KZ", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
