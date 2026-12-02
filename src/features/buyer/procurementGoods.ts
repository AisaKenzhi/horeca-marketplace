import { addMoney, multiplyMoney, zero, type Money } from "@/domain/money";
import type { SuborderRevision, SupplierSuborder } from "@/domain/entities";

/**
 * Best-effort goods value of one suborder: confirmed lines when they exist,
 * otherwise the current revision's after/before values. Returns null when a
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
    const price = line.priceAfter ?? line.priceBefore;
    const quantity = line.quantityAfter ?? line.quantityBefore;
    if (!price || quantity === null) return null;
    sum = addMoney(sum, multiplyMoney(price, quantity));
  }
  return sum;
}

/** Human short date used by the procurement screens. */
export function formatProcurementDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.valueOf())) return "дата неизвестна";
  return parsed.toLocaleString("ru-KZ", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
