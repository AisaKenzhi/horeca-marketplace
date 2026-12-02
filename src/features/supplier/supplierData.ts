/**
 * Shared read helpers for the supplier demo surfaces.
 *
 * Every lookup is scoped to the acting membership's own supplier id. A foreign
 * or guessed id returns null, so the screen can render the same safe
 * not-found/forbidden state without ever exposing another supplier's name or
 * branch id. No mutation or permission decision lives here.
 */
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
import { SUBORDER_STATUS_LABELS } from "@/domain/orderLifecycle";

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
  /** Requested quantity in sell units. */
  readonly quantity: number;
  readonly price: { readonly amount: number; readonly currency: "KZT" } | null;
  readonly sellUnitLabel: string;
  readonly changeLabel: string;
}

/**
 * Human line rows for one suborder. Confirmed snapshots are used when they
 * exist (the binding terms); before that the current revision is shown with its
 * requested values. A proposal's "after" values are never presented as agreed.
 */
export function supplierOrderLines(
  state: RepositoryState,
  suborder: SupplierSuborder,
  revision: SuborderRevision | null,
): readonly SupplierOrderLine[] {
  if (suborder.confirmedLines && suborder.confirmedLines.length > 0) {
    return suborder.confirmedLines.map((line) => ({
      offerId: line.offerId,
      title: line.title,
      quantity: line.quantity,
      price: line.pricePerSellUnit,
      sellUnitLabel: line.sellUnitLabel,
      changeLabel: "Подтверждено покупателем",
    }));
  }
  if (!revision) return [];
  return revision.lines.map((line) => {
    const offer = state.offers.find((item) => item.id === line.offerId);
    const product = offer
      ? state.products.find((item) => item.id === offer.productId)
      : null;
    return {
      offerId: line.offerId,
      title: product?.name ?? offer?.title ?? "Позиция",
      quantity: line.quantityBefore ?? 0,
      price: line.priceBefore,
      sellUnitLabel: line.sellUnitLabelBefore ?? "—",
      changeLabel:
        line.changeKind === "unchanged"
          ? "Без изменений"
          : line.priceAfter
            ? `Предложено: ${line.priceAfter.amount} ₸`
            : "Ожидает решения покупателя",
    };
  });
}

export function orderStatusLabel(suborder: SupplierSuborder): string {
  return SUBORDER_STATUS_LABELS[suborder.status];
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

export function formatObservedAt(iso: string | null): string {
  if (!iso) return "Время обновления неизвестно";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.valueOf())) return "Время обновления неизвестно";
  return parsed.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
