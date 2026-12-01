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
import { EmptyState, Notice, Section } from "@/components/primitives";

export function DocumentsPage(): ReactNode {
  const m = useApp().messages.documents;
  return (
    <div className="stack">
      <Section heading={m.title} headingId="documents-heading">
        <p className="muted">{m.lead}</p>
        <EmptyState message={`${m.emptyTitle}. ${m.emptyBody}`} />
        <div className="offer-detail-top">
          <Link className="btn btn-primary" to="/procurement">
            {m.toOrders}
          </Link>
        </div>
        <Notice tone="info">{m.futureNote}</Notice>
      </Section>
    </div>
  );
}
