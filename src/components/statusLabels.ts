/**
 * LOC-01: locale-aware presentation labels for domain lifecycle states.
 *
 * The domain keeps canonical state values (`SuborderStatus`, etc.) and stays
 * free of UI copy. These helpers map a state to the active locale's label so a
 * Kazakh view never prints Russian status text.
 */
import type { Messages } from "@/app/i18n";
import type { FulfillmentStatus, PaymentStatus, SuborderStatus } from "@/domain/entities";

export function suborderStatusLabel(status: SuborderStatus, messages: Messages): string {
  return messages.statusLabels.suborder[status];
}

export function fulfillmentStatusLabel(
  status: FulfillmentStatus,
  messages: Messages,
): string {
  return messages.statusLabels.fulfillment[status];
}

export function paymentStatusLabel(status: PaymentStatus, messages: Messages): string {
  return messages.statusLabels.payment[status];
}
