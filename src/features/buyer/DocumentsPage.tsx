/**
 * BUY-SCREENS-01: documents surface for the buyer.
 *
 * Honest empty state per the design handoff: the local prototype creates no
 * invoices, waybills or real files, and a finished receiving record alone is
 * not a document. No fake "Скачать" and no fabricated numbers.
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import { EmptyState, Notice, PageHeader } from "@/components/primitives";
import { isBuyerSide } from "@/domain/authorization";
import { OrgTabs } from "@/features/buyer/OrgTabs";

export function DocumentsPage(): ReactNode {
  const { membership, messages } = useApp();
  const m = messages.documents;
  return (
    <div className="stack">
      <PageHeader title={m.title} description={m.lead} />
      {/* Buyers reach Documents from the organization tab bar, so keep that bar
          visible here; other roles keep the standalone surface. */}
      {isBuyerSide(membership) ? <OrgTabs active="documents" /> : null}
      <section className="card">
        <EmptyState message={`${m.emptyTitle}. ${m.emptyBody}`} />
        <div className="action-row">
          <Link className="btn btn-primary" to="/procurement">
            {m.toOrders}
          </Link>
        </div>
      </section>
      <Notice tone="info">{m.futureNote}</Notice>
    </div>
  );
}
