/**
 * DESIGN-ADMIN-01 organizations: RLS-visible summary only.
 *
 * The administrator does not become a buyer or supplier to open a detail view.
 * A row without a connected detail screen says so explicitly.
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import {
  DataTable,
  EmptyState,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import type { StatusTone } from "@/components/primitives";
import type { VerificationStatus } from "@/data/supabase/database.types";
import { membershipRoleLabel } from "@/features/account/roleLabels";
import { AdminDataError, DisabledAction } from "./AdminStates";
import { accessLabel, adminOrganizations, verificationLabel } from "./adminData";
import type { AdminPageData } from "./adminTypes";

function verificationTone(status: VerificationStatus | null): StatusTone {
  if (status === "pending") return "warning";
  if (status === "approved") return "success";
  if (status === "rejected") return "error";
  return "neutral";
}

export function AdminOrganizationsPage({
  data,
}: {
  readonly data: AdminPageData;
}): ReactNode {
  const { messages } = useApp();
  const m = messages.adminScreens;
  const copy = m.organizations;
  const { overview, loading, error, onRetry } = data;
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"" | "buyer" | "supplier">("");

  const rows = useMemo(() => adminOrganizations(overview?.snapshot), [overview]);
  const visible = rows.filter((row) => {
    if (type && row.type !== type) return false;
    const normalized = query.trim().toLocaleLowerCase("ru");
    return (
      normalized.length === 0 || row.name.toLocaleLowerCase("ru").includes(normalized)
    );
  });

  return (
    <div className="stack">
      <PageHeader
        eyebrow={m.shared.eyebrow}
        title={copy.title}
        description={copy.description}
      />

      {error ? <AdminDataError message={error} onRetry={onRetry} /> : null}
      {loading ? (
        <p className="loading" role="status">
          {copy.loading}
        </p>
      ) : null}

      <div className="filters">
        <div className="search">
          <input
            aria-label={copy.searchAria}
            placeholder={copy.searchPlaceholder}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <select
          aria-label={copy.typeAria}
          value={type}
          onChange={(event) =>
            setType(
              event.target.value === "buyer" || event.target.value === "supplier"
                ? event.target.value
                : "",
            )
          }
        >
          <option value="">{copy.allTypes}</option>
          <option value="buyer">{m.shared.typeBuyer}</option>
          <option value="supplier">{m.shared.typeSupplier}</option>
        </select>
      </div>

      {!overview ? (
        loading ? null : (
          <EmptyState message={m.shared.notLoaded} />
        )
      ) : visible.length === 0 ? (
        <EmptyState message={copy.empty} />
      ) : (
        <DataTable label={copy.tableLabel}>
          <caption className="sr-only">{copy.caption}</caption>
          <thead>
            <tr>
              <th scope="col">{m.shared.organization}</th>
              <th scope="col">{m.shared.type}</th>
              <th scope="col">{copy.myRole}</th>
              <th scope="col">{m.shared.verificationHeader}</th>
              <th scope="col">{copy.access}</th>
              <th scope="col">{m.shared.action}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.id}>
                <td data-label={m.shared.organization}>{row.name}</td>
                <td data-label={m.shared.type}>
                  {row.type === "buyer" ? m.shared.typeBuyer : m.shared.typeSupplier}
                </td>
                <td data-label={copy.myRole}>{membershipRoleLabel(row.role)}</td>
                <td data-label={m.shared.verificationHeader}>
                  <StatusBadge
                    label={verificationLabel(row.verification, m)}
                    tone={verificationTone(row.verification)}
                  />
                </td>
                <td data-label={copy.access}>{accessLabel(row, m)}</td>
                <td data-label={m.shared.action}>
                  {row.isPendingSupplier ? (
                    <Link className="btn btn-outline" to={`/admin/moderation/${row.id}`}>
                      {m.shared.verify}
                    </Link>
                  ) : (
                    <DisabledAction label={copy.noScreen} reason={copy.noScreenReason} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <Notice tone="info">{copy.notice}</Notice>
    </div>
  );
}
