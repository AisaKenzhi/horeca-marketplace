/**
 * Shared safe states for the supplier surfaces.
 *
 * No-role and guessed/foreign ids use the exact copy from the design handoff:
 * the user never sees a foreign supplier, branch name or id. These states grant
 * nothing; the repository still re-checks every mutation.
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { EmptyState, Notice, PageHeader } from "@/components/primitives";

export function SupplierNoAccess(): ReactNode {
  return (
    <div className="stack">
      <PageHeader
        eyebrow="Кабинет поставщика"
        title="Нет доступа к этому разделу"
        description="Раздел доступен только участнику организации-поставщика."
      />
      <Notice tone="warn">
        Ваша демо-роль не является поставщиком. Переключите демо-роль на поставщика или
        вернитесь в своё пространство.
      </Notice>
      <div className="action-row">
        <Link className="btn btn-primary" to="/catalog">
          В своё пространство
        </Link>
      </div>
    </div>
  );
}

export function SupplierRecordNotFound({ backTo }: { backTo: string }): ReactNode {
  return (
    <div className="stack">
      <PageHeader eyebrow="Кабинет поставщика" title="Объект не найден или недоступен" />
      <section className="card">
        <EmptyState message="Этот объект не принадлежит вашей организации или больше не существует. Чужие ветки и предложения недоступны." />
        <div className="action-row">
          <Link className="btn btn-primary" to={backTo}>
            Назад в свою область
          </Link>
        </div>
      </section>
    </div>
  );
}
