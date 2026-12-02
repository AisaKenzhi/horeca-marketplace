/**
 * DESIGN-ADMIN-01 operational gates.
 *
 * Read-only informational table. There is deliberately no production enable
 * toggle: the UI is not a permission for an external operation.
 */
import type { ReactNode } from "react";
import { DataTable, Notice, PageHeader, StatusBadge } from "@/components/primitives";
import { ADMIN_GATES } from "./adminData";

export function AdminGatesPage(): ReactNode {
  return (
    <div className="stack">
      <PageHeader
        eyebrow="Администратор · локальный контур"
        title="Операционные допуски"
        description="Информационная страница. Переключателя «включить production» нет."
      />

      <Notice tone="demo">
        Этот дизайн не разрешает публичный запуск, реальные сделки, внешние сообщения или
        работу с реальными данными.
      </Notice>

      <DataTable label="Операционные допуски платформы">
        <caption className="sr-only">Готовность внешних контуров</caption>
        <thead>
          <tr>
            <th scope="col">Контур</th>
            <th scope="col">Состояние</th>
            <th scope="col">Что доступно</th>
            <th scope="col">Следующий шаг</th>
          </tr>
        </thead>
        <tbody>
          {ADMIN_GATES.map((gate) => (
            <tr key={gate.id}>
              <td data-label="Контур">{gate.area}</td>
              <td data-label="Состояние">
                <StatusBadge
                  label={gate.stateLabel}
                  tone={gate.state === "off" ? "neutral" : "demo"}
                />
              </td>
              <td data-label="Что доступно">{gate.available}</td>
              <td data-label="Следующий шаг">{gate.nextStep}</td>
            </tr>
          ))}
        </tbody>
      </DataTable>

      <p className="footer-note">
        Состояния описывают только локальный прототип на синтетических данных. Staging,
        pilot и production отдельно не подключены и не проверены этим экраном.
      </p>
    </div>
  );
}
