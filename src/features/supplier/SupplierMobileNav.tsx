/**
 * DESIGN-SUPPLIER-01: mobile supplier bottom bar per the design handoff.
 *
 * Primary: Обзор / Заявки / Мой каталог; the "Ещё" sheet carries Импорт,
 * Условия и зоны and Профиль. Navigation only — permissions stay in the
 * repository/domain boundary.
 */
import type { ReactNode } from "react";
import { useApp } from "@/app/store";
import { WorkspaceMobileNav } from "@/components/WorkspaceMobileNav";

export function SupplierMobileNav(): ReactNode {
  const { messages } = useApp();
  const m = messages.supplier;

  return (
    <WorkspaceMobileNav
      id="supplier-more-sheet"
      ariaLabel={m.mobileAria}
      moreLabel={messages.mobileNav.more}
      sheetLabel={m.mobileSheet}
      closeLabel={messages.mobileNav.close}
      primary={[
        { to: "/supplier", label: m.navOverview, symbol: "▦", end: true },
        { to: "/supplier/orders", label: m.navOrders, symbol: "☰" },
        { to: "/supplier/catalog", label: m.navCatalog, symbol: "▤" },
      ]}
      more={[
        { to: "/supplier/import", label: m.navImport },
        { to: "/supplier/conditions", label: m.navConditions },
        { to: "/supplier/profile", label: m.navProfile },
      ]}
    />
  );
}
