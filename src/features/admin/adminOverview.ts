/**
 * Read-only overview for the local platform admin panel.
 *
 * Every row comes through the existing account-workspace boundary and the
 * database RLS policies. This module adds no RPC, no table grant and no client
 * side permission shortcut: a caller who cannot see a row simply never sees it
 * here. Supplier moderation stays behind its own trusted RPC adapter.
 */
import {
  canReadBuyerProcurement,
  loadBuyerProcurementRequests,
  loadWorkspace,
  type WorkspaceClient,
  type WorkspaceSnapshot,
} from "@/data/supabase/workspace";

export interface AdminRequestSummary {
  readonly id: string;
  readonly organizationName: string;
  readonly submittedAt: string;
  readonly status: string;
  readonly lineCount: number;
}

export interface AdminOverview {
  readonly snapshot: WorkspaceSnapshot;
  readonly requests: readonly AdminRequestSummary[];
  /** Some RLS-scoped request lists could not be read; the rest are still shown. */
  readonly requestsPartial: boolean;
}

export type AdminOverviewLoader = (client: WorkspaceClient) => Promise<AdminOverview>;

export const loadAdminOverview: AdminOverviewLoader = async (client) => {
  const snapshot = await loadWorkspace(client);
  const requests: AdminRequestSummary[] = [];
  let requestsPartial = false;

  for (const organization of snapshot.organizations) {
    if (
      organization.organization_type !== "buyer" ||
      !canReadBuyerProcurement(organization.role)
    ) {
      continue;
    }
    try {
      const visible = await loadBuyerProcurementRequests(
        client,
        organization.id,
        organization.role,
      );
      for (const request of visible) {
        requests.push({
          id: request.id,
          organizationName: organization.name,
          submittedAt: request.submitted_at,
          status: request.request_status,
          lineCount: request.lines.length,
        });
      }
    } catch {
      // A single unreadable list must not hide the rest of the overview or
      // leak the underlying database error to the screen.
      requestsPartial = true;
    }
  }

  return { snapshot, requests, requestsPartial };
};
