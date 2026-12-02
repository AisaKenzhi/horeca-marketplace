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

export function DocumentsPage(): ReactNode {
  const m = useApp().messages.documents;
  return (
    <div className="stack">
      <PageHeader title={m.title} description={m.lead} />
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
