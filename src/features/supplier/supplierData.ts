/**
 * Shared read helpers for the supplier demo surfaces.
 *
 * Every lookup is scoped to the acting membership's own supplier id. A foreign
 * or guessed id returns null, so the screen can render the same safe
 * not-found/forbidden state without ever exposing another supplier's name or
 * branch id. No mutation or permission decision lives here.
 */
import type { Messages } from "@/app/i18n";
import type { RepositoryState } from "@/data/repository";
import type { Membership } from "@/domain/entities";
import type {
  SuborderRevision,
  SupplierOffer,
  SupplierProfile,
  SupplierSuborder,
} from "@/domain/entities";
import { evaluateFreshness, type Freshness } from "@/domain/freshness";
import type { SupplierId } from "@/domain/ids";
import { isSupplierSide } from "@/domain/authorization";
import { suborderStatusLabel } from "@/components/statusLabels";

/** The supplier id this membership acts for, or null for non-supplier roles. */
export function actingSupplierId(membership: Membership): SupplierId | null {
  return isSupplierSide(membership) ? membership.supplierId : null;
}

export function ownOffers(
  state: RepositoryState,
  supplierId: SupplierId | null,
): readonly SupplierOffer[] {
  if (supplierId === null) return [];
  return state.offers.filter((offer) => offer.supplierId === supplierId);
}

export function ownSuborders(
  state: RepositoryState,
  supplierId: SupplierId | null,
): readonly SupplierSuborder[] {
  if (supplierId === null) return [];
  return state.suborders.filter((suborder) => suborder.supplierId === supplierId);
}

export function findOwnOffer(
  state: RepositoryState,
  supplierId: SupplierId | null,
  offerId: string | undefined,
): SupplierOffer | null {
  if (supplierId === null || !offerId) return null;
  return (
    state.offers.find(
      (offer) => offer.id === offerId && offer.supplierId === supplierId,
    ) ?? null
  );
}

export function findOwnSuborder(
  state: RepositoryState,
  supplierId: SupplierId | null,
  suborderId: string | undefined,
): SupplierSuborder | null {
  if (supplierId === null || !suborderId) return null;
  return (
    state.suborders.find(
      (suborder) => suborder.id === suborderId && suborder.supplierId === supplierId,
    ) ?? null
  );
}

export function supplierProfile(
  state: RepositoryState,
  supplierId: SupplierId | null,
): SupplierProfile | null {
  if (supplierId === null) return null;
  return state.suppliers.find((supplier) => supplier.id === supplierId) ?? null;
}

export function currentRevision(
  state: RepositoryState,
  suborder: SupplierSuborder,
): SuborderRevision | null {
  return (
    state.revisions.find((revision) => revision.id === suborder.currentRevisionId) ?? null
  );
}

export interface SupplierOrderLine {
  readonly offerId: string;
  readonly title: string;
  /** Requested/agreed quantity in sell units. */
  readonly quantity: number;
  readonly price: { readonly amount: number; readonly currency: "KZT" } | null;
  readonly sellUnitLabel: string;
  /** Proposed values from a pending change; null when nothing is pending. */
  readonly proposedQuantity: number | null;
  readonly proposedPrice: { readonly amount: number; readonly currency: "KZT" } | null;
  /** What the supplier is waiting for, e.g. the proposed numbers. */
  readonly changeLabel: string;
}

function proposalLabel(
  line: SuborderRevision["lines"][number],
  messages: Messages,
): string {
  const copy = messages.supplierScreens.orderLines;
  const beforeQuantity = line.quantityBefore ?? 0;
  const afterQuantity = line.quantityAfter ?? beforeQuantity;
  const beforeAmount = line.priceBefore?.amount ?? null;
  const afterAmount = line.priceAfter?.amount ?? beforeAmount;
  const quantityChanged = afterQuantity !== beforeQuantity;
  const priceChanged = afterAmount !== beforeAmount;
  if (line.changeKind === "unchanged" || (!quantityChanged && !priceChanged)) {
    return copy.noChanges;
  }
  const parts: string[] = [];
  if (quantityChanged) parts.push(`${copy.quantityPrefix}${afterQuantity}`);
  if (priceChanged && line.priceAfter)
    parts.push(`${copy.pricePrefix}${line.priceAfter.amount}${copy.tengeSuffix}`);
  return parts.length > 0
    ? `${copy.proposedPrefix}${parts.join(" · ")}${copy.pendingBuyerSuffix}`
    : copy.changePendingBuyer;
}

/**
 * Human line rows for one suborder. Confirmed snapshots are used when they
 * exist (the binding terms); before that the current revision is shown with its
 * requested values plus, separately, the proposed values a buyer must decide
 * on. A proposal's "after" numbers are never presented as agreed: they are
 * labelled as awaiting the buyer's decision.
 */
export function supplierOrderLines(
  state: RepositoryState,
  suborder: SupplierSuborder,
  revision: SuborderRevision | null,
  messages: Messages,
): readonly SupplierOrderLine[] {
  const copy = messages.supplierScreens.orderLines;
  if (suborder.confirmedLines && suborder.confirmedLines.length > 0) {
    return suborder.confirmedLines.map((line) => ({
      offerId: line.offerId,
      title: line.title,
      quantity: line.quantity,
      price: line.pricePerSellUnit,
      sellUnitLabel: line.sellUnitLabel,
      proposedQuantity: null,
      proposedPrice: null,
      changeLabel: copy.confirmedByBuyer,
    }));
  }
  if (!revision) return [];
  return revision.lines.map((line) => {
    const offer = state.offers.find((item) => item.id === line.offerId);
    const product = offer
      ? state.products.find((item) => item.id === offer.productId)
      : null;
    const quantityBefore = line.quantityBefore ?? 0;
    const priceBefore = line.priceBefore;
    const changeLabel = proposalLabel(line, messages);
    const pending = line.changeKind !== "unchanged";
    return {
      offerId: line.offerId,
      title: product?.name ?? offer?.title ?? copy.fallbackPosition,
      quantity: quantityBefore,
      price: priceBefore,
      sellUnitLabel: line.sellUnitLabelBefore ?? "—",
      proposedQuantity: pending ? (line.quantityAfter ?? quantityBefore) : null,
      proposedPrice: pending ? (line.priceAfter ?? priceBefore) : null,
      changeLabel,
    };
  });
}

export function orderStatusLabel(suborder: SupplierSuborder, messages: Messages): string {
  return suborderStatusLabel(suborder.status, messages);
}

/**
 * The supplier's assembly route for a branch, or null while the terms are not
 * confirmed yet. Assembly covers every step up to (but not including) the
 * buyer's receiving/completion, so a just-confirmed branch is already
 * reachable for packing — not only after the first status flip.
 */
export function assemblyRoute(suborder: SupplierSuborder): string | null {
  const confirmed =
    suborder.status === "confirmed" || suborder.status === "partially_confirmed";
  if (!confirmed) return null;
  if (suborder.fulfillmentStatus === "completed") return null;
  return `/supplier/orders/${suborder.id}/fulfillment`;
}

/** Availability and price freshness are evaluated separately, never merged. */
export function offerFreshness(
  offer: SupplierOffer,
  nowIso: string,
): { readonly price: Freshness; readonly availability: Freshness } {
  return {
    price: evaluateFreshness(offer.pricePerSellUnit, nowIso),
    availability: evaluateFreshness(offer.availability, nowIso),
  };
}

export function formatObservedAt(iso: string | null, messages: Messages): string {
  if (!iso) return messages.supplierScreens.common.updatedUnknown;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.valueOf()))
    return messages.supplierScreens.common.updatedUnknown;
  return parsed.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
