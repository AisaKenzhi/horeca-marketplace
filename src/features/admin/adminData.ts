/**
 * DESIGN-ADMIN-01 read-only projections for the local platform admin panel.
 *
 * Every row here comes from the already RLS-scoped workspace snapshot or the
 * already-authorized request loader. This module adds no query, RPC, grant or
 * permission shortcut: it only derives display values, so an administrator can
 * never widen their server-side reach by opening a screen.
 */
import type { AdminGateId, AdminMessages } from "@/app/i18n/admin";
import type {
  CatalogAvailability,
  MembershipRole,
  VerificationStatus,
} from "@/data/supabase/database.types";
import type { WorkspaceSnapshot } from "@/data/supabase/workspace";
import {
  evaluateFreshness,
  type AvailabilityStatus,
  type Freshness,
  type TimestampedValue,
} from "@/domain/freshness";
import { formatMoney, money } from "@/domain/money";
import type { AdminRequestSummary } from "./adminOverview";

export interface AdminOrganizationRow {
  readonly id: string;
  readonly name: string;
  readonly type: "buyer" | "supplier";
  readonly role: MembershipRole;
  readonly verification: VerificationStatus | null;
  readonly isPendingSupplier: boolean;
}

export function verificationLabel(
  status: VerificationStatus | null,
  messages: AdminMessages,
): string {
  switch (status) {
    case "draft":
      return messages.shared.verification.draft;
    case "pending":
      return messages.shared.verification.pending;
    case "approved":
      return messages.shared.verification.approved;
    case "rejected":
      return messages.shared.verification.rejected;
    default:
      return messages.shared.verification.notDeclared;
  }
}

export function accessLabel(row: AdminOrganizationRow, messages: AdminMessages): string {
  if (row.type === "buyer" || row.verification === "approved") {
    return messages.organizations.accessLocalExample;
  }
  return messages.organizations.accessNoPublicPublication;
}

/** Organizations visible under RLS, joined with the visible supplier profile. */
export function adminOrganizations(
  snapshot: WorkspaceSnapshot | undefined,
): readonly AdminOrganizationRow[] {
  if (!snapshot) return [];
  const profiles = new Map(
    snapshot.supplierProfiles.map((profile) => [
      profile.organization_id,
      profile.verification_status,
    ]),
  );
  return snapshot.organizations.map((organization) => {
    const verification = profiles.get(organization.id) ?? null;
    return {
      id: organization.id,
      name: organization.name,
      type: organization.organization_type,
      role: organization.role,
      verification,
      isPendingSupplier:
        organization.organization_type === "supplier" && verification === "pending",
    };
  });
}

export interface AdminCatalogRow {
  readonly id: string;
  readonly title: string;
  readonly supplierName: string;
  readonly version: number;
  readonly isPublished: boolean;
  readonly priceAmount: number | null;
  readonly price: Freshness;
  readonly priceObservedAt: string | null;
  readonly availability: CatalogAvailability;
  readonly availabilityFreshness: Freshness;
  readonly availabilityObservedAt: string | null;
}

function availabilityValue(value: CatalogAvailability): AvailabilityStatus | null {
  // "unknown" is a genuine absence of an observation, not "out of stock".
  return value === "unknown" ? null : value;
}

/**
 * Publication, price freshness and availability freshness stay three separate
 * axes. A stale or unknown observation is never projected as current.
 */
export function adminCatalogRows(
  snapshot: WorkspaceSnapshot | undefined,
  nowIso: string,
  messages: AdminMessages,
): readonly AdminCatalogRow[] {
  if (!snapshot) return [];
  const supplierNames = new Map(
    snapshot.organizations.map((organization) => [organization.id, organization.name]),
  );
  return snapshot.offers.map((offer) => {
    const priceValue: TimestampedValue<number> = {
      value: offer.price_amount,
      observedAt: offer.price_observed_at,
    };
    const availability: TimestampedValue<AvailabilityStatus> = {
      value: availabilityValue(offer.availability),
      observedAt: offer.availability_observed_at,
    };
    return {
      id: offer.id,
      title: offer.title,
      supplierName:
        supplierNames.get(offer.supplier_organization_id) ?? messages.shared.typeSupplier,
      version: offer.version,
      isPublished: offer.is_published,
      priceAmount: offer.price_amount,
      price: evaluateFreshness(priceValue, nowIso),
      priceObservedAt: offer.price_observed_at,
      availability: offer.availability,
      availabilityFreshness: evaluateFreshness(availability, nowIso),
      availabilityObservedAt: offer.availability_observed_at,
    };
  });
}

export function formatAdminPrice(amount: number | null, messages: AdminMessages): string {
  return amount === null ? messages.catalog.priceUnspecified : formatMoney(money(amount));
}

export function freshnessNote(freshness: Freshness, messages: AdminMessages): string {
  if (freshness.state === "fresh") return messages.catalog.freshnessFresh;
  if (freshness.state === "stale") return messages.catalog.freshnessStale;
  return messages.catalog.freshnessUnknown;
}

export function requestStatusLabel(status: string, messages: AdminMessages): string {
  return status === "submitted" ? messages.requests.statusSubmitted : status;
}

export interface AdminSummary {
  readonly pendingProfiles: number;
  readonly offers: number;
  readonly requests: number;
  /** External operations are deliberately always zero in this local contour. */
  readonly externalOperations: number;
}

export function adminSummary(
  snapshot: WorkspaceSnapshot | undefined,
  requests: readonly AdminRequestSummary[],
): AdminSummary {
  return {
    pendingProfiles:
      snapshot?.supplierProfiles.filter(
        (profile) => profile.verification_status === "pending",
      ).length ?? 0,
    offers: snapshot?.offers.length ?? 0,
    requests: requests.length,
    externalOperations: 0,
  };
}

export interface AdminGateRow {
  readonly id: AdminGateId;
  readonly state: "demo" | "off";
}

/**
 * Read-only readiness table. There is no production toggle: every state here
 * describes the local contour only. The copy lives in the i18n catalogue.
 */
export const ADMIN_GATES: readonly AdminGateRow[] = [
  { id: "catalog", state: "demo" },
  { id: "payments", state: "off" },
  { id: "delivery", state: "off" },
  { id: "messages", state: "demo" },
  { id: "verification", state: "demo" },
];

export function formatAdminDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("ru-KZ");
}
