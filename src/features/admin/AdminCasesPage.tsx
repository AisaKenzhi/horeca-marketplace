/**
 * DESIGN-ADMIN-01 incidents/cases.
 *
 * There is no incident store in the local contour, so the screen shows an exact
 * empty state and a disabled action with the reason. It does not fabricate a
 * case, a note, a refund or an external message.
 */
import type { ReactNode } from "react";
import { EmptyState, Notice, PageHeader } from "@/components/primitives";
import { DisabledAction } from "./AdminStates";

export function AdminCasesPage(): ReactNode {
  return (
    <div className="stack">
      <PageHeader
        eyebrow="Администратор · локальный контур"
        title="Обращения"
        description="Ручной разбор исключений. Нет автоматических возвратов и внешних отправок."
      />

      <Notice tone="info">
        Это информационный экран. Локальное демо не хранит обращения, заметки, вложения
        или историю статусов, поэтому показать реальный кейс нечем и не из чего его
        создать.
      </Notice>

      <EmptyState message="Обращений нет: хранилище кейсов не подключено в локальном демо." />

      <div className="card">
        <h2 className="card-title">Доступные действия</h2>
        <div className="action-row">
          <DisabledAction
            label="Добавить заметку"
            reason="Заметки и append-only история обращений не подключены: запись не сохранится."
          />
          <DisabledAction
            label="Изменить статус"
            reason="Статусы обращений не подключены: изменение не сохранится."
          />
        </div>
        <p className="footer-note">
          Возвраты, выплаты, списания и сообщения вовне не выполняются. Финансовые и
          юридические последствия требуют отдельного допуска.
        </p>
      </div>
    </div>
  );
}
