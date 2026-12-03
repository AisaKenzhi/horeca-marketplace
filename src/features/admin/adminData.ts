/**
 * DESIGN-ADMIN-01 read-only projections for the local platform admin panel.
 *
 * Every row here comes from the already RLS-scoped workspace snapshot or the
 * already-authorized request loader. This module adds no query, RPC, grant or
 * permission shortcut: it only derives display values, so an administrator can
 * never widen their server-side reach by opening a screen.
 */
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

export function verificationLabel(status: VerificationStatus | null): string {
  switch (status) {
    case "draft":
      return "Черновик";
    case "pending":
      return "На рассмотрении";
    case "approved":
      return "Одобрен";
    case "rejected":
      return "Отклонён";
    default:
      return "Не заявлена";
  }
}

export function accessLabel(row: AdminOrganizationRow): string {
  if (row.type === "buyer" || row.verification === "approved") {
    return "Локальный пример";
  }
  return "Без публичной публикации";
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
      supplierName: supplierNames.get(offer.supplier_organization_id) ?? "Поставщик",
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

export function formatAdminPrice(amount: number | null): string {
  return amount === null ? "Не указана" : formatMoney(money(amount));
}

export function freshnessNote(freshness: Freshness): string {
  if (freshness.state === "fresh") return "наблюдение актуально";
  if (freshness.state === "stale") return "устарело — нужно подтвердить";
  return "время обновления неизвестно";
}

export function requestStatusLabel(status: string): string {
  return status === "submitted" ? "Отправлена (демо)" : status;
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
  readonly id: string;
  readonly area: string;
  readonly state: "demo" | "off";
  readonly stateLabel: string;
  readonly available: string;
  readonly nextStep: string;
}

/**
 * Read-only readiness table. There is no production toggle: every state here
 * describes the local contour only.
 */
export const ADMIN_GATES: readonly AdminGateRow[] = [
  {
    id: "catalog",
    area: "Каталог и закупки",
    state: "demo",
    stateLabel: "Локальный пример",
    available: "Синтетические сценарии",
    nextStep: "Локальные проверки",
  },
  {
    id: "payments",
    area: "Платежи",
    state: "off",
    stateLabel: "Не подключены",
    available: "Никаких списаний и возвратов",
    nextStep: "Юридическая и провайдерская готовность",
  },
  {
    id: "delivery",
    area: "Доставка",
    state: "off",
    stateLabel: "Не подключена",
    available: "Условия как данные, не обещание",
    nextStep: "Подтверждённый процесс и допуск",
  },
  {
    id: "messages",
    area: "Сообщения",
    state: "demo",
    stateLabel: "Только локально",
    available: "Никаких внешних отправок",
    nextStep: "Провайдер и согласие получателя",
  },
  {
    id: "verification",
    area: "Проверка поставщиков",
    state: "demo",
    stateLabel: "Локальный статус",
    available: "Синтетические профили",
    nextStep: "Реальная бизнес-проверка и документы",
  },
];

export function formatAdminDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("ru-KZ");
}
