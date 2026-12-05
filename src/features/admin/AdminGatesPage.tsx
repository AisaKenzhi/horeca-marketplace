/**
 * DESIGN-ADMIN-01 operational gates.
 *
 * Read-only informational table. There is deliberately no production enable
 * toggle: the UI is not a permission for an external operation.
 */
import type { ReactNode } from "react";
import { useApp } from "@/app/store";
import { DataTable, Notice, PageHeader, StatusBadge } from "@/components/primitives";
import { ADMIN_GATES } from "./adminData";

export function AdminGatesPage(): ReactNode {
  const { messages } = useApp();
  const m = messages.adminScreens.gates;

  return (
    <div className="stack">
      <PageHeader
        eyebrow={messages.adminScreens.shared.eyebrow}
        title={m.title}
        description={m.description}
      />

      <Notice tone="demo">{m.notice}</Notice>

      <DataTable label={m.tableLabel}>
        <caption className="sr-only">{m.caption}</caption>
        <thead>
          <tr>
            <th scope="col">{m.contour}</th>
            <th scope="col">{m.state}</th>
            <th scope="col">{m.available}</th>
            <th scope="col">{m.nextStep}</th>
          </tr>
        </thead>
        <tbody>
          {ADMIN_GATES.map((gate) => {
            const gateCopy = m.rows[gate.id];
            return (
              <tr key={gate.id}>
                <td data-label={m.contour}>{gateCopy.area}</td>
                <td data-label={m.state}>
                  <StatusBadge
                    label={gateCopy.stateLabel}
                    tone={gate.state === "off" ? "neutral" : "demo"}
                  />
                </td>
                <td data-label={m.available}>{gateCopy.available}</td>
                <td data-label={m.nextStep}>{gateCopy.nextStep}</td>
              </tr>
            );
          })}
        </tbody>
      </DataTable>

      <p className="footer-note">{m.footer}</p>
    </div>
  );
}
