/**
 * Shared safe states for the supplier surfaces.
 *
 * No-role and guessed/foreign ids use the exact copy from the design handoff:
 * the user never sees a foreign supplier, branch name or id. These states grant
 * nothing; the repository still re-checks every mutation.
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import { EmptyState, Notice, PageHeader } from "@/components/primitives";

export function SupplierNoAccess(): ReactNode {
  const { messages } = useApp();
  const copy = messages.supplierScreens.common;
  const safe = messages.supplierScreens.safeStates;
  return (
    <div className="stack">
      <PageHeader
        eyebrow={copy.cabinetEyebrow}
        title={safe.noAccessTitle}
        description={safe.noAccessDescription}
      />
      <Notice tone="warn">{safe.noAccessNotice}</Notice>
      <div className="action-row">
        <Link className="btn btn-primary" to="/catalog">
          {safe.backToSpace}
        </Link>
      </div>
    </div>
  );
}

export function SupplierRecordNotFound({ backTo }: { backTo: string }): ReactNode {
  const { messages } = useApp();
  const copy = messages.supplierScreens.common;
  const safe = messages.supplierScreens.safeStates;
  return (
    <div className="stack">
      <PageHeader eyebrow={copy.cabinetEyebrow} title={safe.notFoundTitle} />
      <section className="card">
        <EmptyState message={safe.notFoundMessage} />
        <div className="action-row">
          <Link className="btn btn-primary" to={backTo}>
            {safe.backToOwnArea}
          </Link>
        </div>
      </section>
    </div>
  );
}
