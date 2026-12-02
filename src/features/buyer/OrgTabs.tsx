import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useApp } from "@/app/store";

/**
 * Route tabs shared by the organisation screens. Navigation only: a tab never
 * changes a role, a membership or a permission.
 */
export function OrgTabs({
  active,
}: {
  readonly active: "org" | "team" | "documents";
}): ReactNode {
  const m = useApp().messages.settings;
  return (
    <nav className="tabs" aria-label={m.tabsLabel}>
      <NavLink
        to="/settings"
        end
        className={({ isActive }) =>
          `tab ${isActive || active === "org" ? "active" : ""}`
        }
      >
        {m.tabOrg}
      </NavLink>
      <NavLink
        to="/team"
        className={({ isActive }) =>
          `tab ${isActive || active === "team" ? "active" : ""}`
        }
      >
        {m.tabTeam}
      </NavLink>
      <NavLink
        to="/documents"
        className={({ isActive }) =>
          `tab ${isActive || active === "documents" ? "active" : ""}`
        }
      >
        {m.tabDocuments}
      </NavLink>
    </nav>
  );
}
