/**
 * DESIGN-ADMIN-01 catalog review.
 *
 * Publication, price freshness and availability freshness are three separate
 * axes. The screen never marks a product as safe, certified or reserved, and it
 * never presents a stale/unknown observation as current.
 */
import { useMemo, type ReactNode } from "react";
import type { AdminMessages } from "@/app/i18n/admin";
import { useApp } from "@/app/store";
import {
  DataTable,
  EmptyState,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import { AdminDataError, DisabledAction } from "./AdminStates";
import {
  adminCatalogRows,
  formatAdminDate,
  formatAdminPrice,
  freshnessNote,
  type AdminCatalogRow,
} from "./adminData";
import type { AdminPageData } from "./adminTypes";

function priceLabel(row: AdminCatalogRow, messages: AdminMessages): string {
  if (row.price.state === "fresh") return messages.catalog.priceFresh;
  if (row.price.state === "stale") return messages.catalog.priceStale;
  return messages.catalog.priceUnknown;
}

function availabilityLabel(row: AdminCatalogRow, messages: AdminMessages): string {
  if (row.availability === "unknown") return messages.catalog.availabilityUnknown;
  const label =
    row.availability === "in_stock"
      ? messages.catalog.availInStock
      : row.availability === "low_stock"
        ? messages.catalog.availLowStock
        : row.availability === "out_of_stock"
          ? messages.catalog.availOutOfStock
          : messages.catalog.availOnRequest;
  if (row.availabilityFreshness.state === "stale") {
    return `${messages.catalog.availabilityStalePrefix}${label}${messages.catalog.availabilityStaleSuffix}`;
  }
  if (row.availabilityFreshness.state === "unknown") {
    return messages.catalog.availabilityUnconfirmed;
  }
  return label;
}

export function AdminCatalogPage({
  data,
  nowIso,
}: {
  readonly data: AdminPageData;
  readonly nowIso: string;
}): ReactNode {
  const { messages } = useApp();
  const m = messages.adminScreens;
  const copy = m.catalog;
  const { overview, loading, error, onRetry } = data;
  const rows = useMemo(
    () => adminCatalogRows(overview?.snapshot, nowIso, m),
    [overview, nowIso, m],
  );

  return (
    <div className="stack">
      <PageHeader
        eyebrow={m.shared.eyebrow}
        title={copy.title}
        description={copy.description}
      />

      <Notice tone="info">{copy.noticeInfo}</Notice>

      {error ? <AdminDataError message={error} onRetry={onRetry} /> : null}
      {loading ? (
        <p className="loading" role="status">
          {copy.loading}
        </p>
      ) : null}

      {!overview ? (
        loading ? null : (
          <EmptyState message={m.shared.notLoaded} />
        )
      ) : rows.length === 0 ? (
        <EmptyState message={copy.empty} />
      ) : (
        <DataTable label={copy.tableLabel}>
          <caption className="sr-only">{copy.caption}</caption>
          <thead>
            <tr>
              <th scope="col">{copy.offer}</th>
              <th scope="col">{copy.source}</th>
              <th scope="col">{copy.revision}</th>
              <th scope="col">{copy.publication}</th>
              <th scope="col">{copy.price}</th>
              <th scope="col">{copy.availability}</th>
              <th scope="col">{m.shared.action}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td data-label={copy.offer}>{row.title}</td>
                <td data-label={copy.source}>{row.supplierName}</td>
                <td data-label={copy.revision}>v{row.version}</td>
                <td data-label={copy.publication}>
                  <StatusBadge
                    label={row.isPublished ? copy.published : copy.draft}
                    tone={row.isPublished ? "success" : "neutral"}
                  />
                </td>
                <td data-label={copy.price}>
                  {formatAdminPrice(row.priceAmount, m)}
                  <span className="sub">
                    {priceLabel(row, m)} · {formatAdminDate(row.priceObservedAt)}
                  </span>
                </td>
                <td data-label={copy.availability}>
                  {availabilityLabel(row, m)}
                  <span className="sub">
                    {freshnessNote(row.availabilityFreshness, m)} ·{" "}
                    {formatAdminDate(row.availabilityObservedAt)}
                  </span>
                </td>
                <td data-label={m.shared.action}>
                  <DisabledAction
                    label={copy.requestFix}
                    reason={copy.requestFixReason}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <Notice tone="warn">{copy.noticeWarn}</Notice>
    </div>
  );
}
