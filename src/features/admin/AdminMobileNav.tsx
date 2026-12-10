/**
 * DESIGN-ADMIN-01 mobile bottom bar.
 *
 * Primary: Обзор / Организации / Каталог; the "Ещё" sheet carries Заявки,
 * Обращения, Журнал and Допуски. Navigation only — every screen still re-checks
 * the trusted server role.
 */
import type { ReactNode } from "react";
import { useApp } from "@/app/store";
import { WorkspaceMobileNav } from "@/components/WorkspaceMobileNav";

export function AdminMobileNav(): ReactNode {
  const { messages } = useApp();
  const m = messages.admin;

  return (
    <WorkspaceMobileNav
      id="admin-more-sheet"
      ariaLabel={m.mobileAria}
      moreLabel={messages.mobileNav.more}
      sheetLabel={m.mobileSheet}
      closeLabel={messages.mobileNav.close}
      primary={[
        { to: "/admin", label: m.navOverview, symbol: "▦", end: true },
        { to: "/admin/organizations", label: m.navOrganizations, symbol: "☰" },
        { to: "/admin/catalog", label: m.navCatalog, symbol: "▤" },
      ]}
      more={[
        { to: "/admin/requests", label: m.navRequests },
        { to: "/admin/cases", label: m.navCases },
        { to: "/admin/notifications", label: m.navNotifications },
        { to: "/operator/audit", label: m.navAudit },
        { to: "/admin/gates", label: m.navGates },
        { to: "/admin/health", label: m.navHealth },
      ]}
    />
  );
}
