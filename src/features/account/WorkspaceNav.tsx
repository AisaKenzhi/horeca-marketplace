/**
 * Section navigation for the account workspace.
 *
 * Buyers and suppliers get different menus over their own sections. Links are
 * in-page anchors: every section stays rendered, so the automated E2E flows
 * and read-only checks keep seeing the real content. The menu is collapsible
 * for narrow screens, and read-only state is shown explicitly rather than
 * being implied only by missing buttons.
 *
 * This is navigation only. It grants no access: the server still decides what
 * each membership may read or change.
 */
import { useState, type ReactNode } from "react";
import type { MembershipRole, OrganizationType } from "@/data/supabase/database.types";
import { canManageOrganization } from "@/data/supabase/workspace";
import { membershipRoleLabel } from "./roleLabels";

interface WorkspaceNavItem {
  readonly id: string;
  readonly label: string;
  /** Shown as "view only"; mutation controls are hidden by the server/UI. */
  readonly readOnly: boolean;
}

function workspaceNavItems(
  organizationType: OrganizationType,
  role: MembershipRole,
): readonly WorkspaceNavItem[] {
  const readOnly = !canManageOrganization(role);
  const organization: WorkspaceNavItem = {
    id: "workspace-organization",
    label: "Организация",
    readOnly,
  };
  const catalog: WorkspaceNavItem = {
    id: "workspace-catalog",
    label: "Каталог покупателя",
    readOnly: true,
  };
  const boundary: WorkspaceNavItem = {
    id: "workspace-boundary",
    label: "Граница среза",
    readOnly: true,
  };
  // Account-level, not organization-level: every member can read the notice,
  // export their own rows and close their own account.
  const privacy: WorkspaceNavItem = {
    id: "workspace-privacy",
    label: "Данные и конфиденциальность",
    readOnly: false,
  };
  // Account-level local inbox: read state is per member, not a decision.
  const notifications: WorkspaceNavItem = {
    id: "workspace-notifications",
    label: "Уведомления",
    readOnly: false,
  };

  if (organizationType === "buyer") {
    return [
      organization,
      { id: "workspace-locations", label: "Точки покупателя", readOnly },
      { id: "workspace-lists", label: "Списки и черновые корзины", readOnly },
      { id: "workspace-terms", label: "Текущие условия", readOnly: true },
      catalog,
      notifications,
      privacy,
      boundary,
    ];
  }

  return [
    organization,
    { id: "workspace-profile", label: "Профиль поставщика", readOnly },
    { id: "workspace-offers", label: "Предложения (SKU)", readOnly },
    { id: "workspace-import", label: "Импорт CSV", readOnly },
    { id: "workspace-inbox", label: "Входящие подзаказы", readOnly: true },
    catalog,
    notifications,
    privacy,
    boundary,
  ];
}

export function WorkspaceNav({
  organizationType,
  role,
  notificationUnread = 0,
}: {
  readonly organizationType: OrganizationType;
  readonly role: MembershipRole;
  /** Unread local notifications; shown as a badge, never as a decision. */
  readonly notificationUnread?: number;
}): ReactNode {
  const items = workspaceNavItems(organizationType, role);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? "");
  const readOnly = !canManageOrganization(role);
  const navLabel =
    organizationType === "buyer" ? "Разделы покупателя" : "Разделы поставщика";

  return (
    <div className="account-nav">
      <div className="account-nav-head">
        <p className="eyebrow">{navLabel}</p>
        <span className={readOnly ? "badge badge-unknown" : "badge badge-fresh"}>
          {readOnly ? "Только чтение" : membershipRoleLabel(role)}
        </span>
        <button
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="workspace-nav-list"
          onClick={() => setOpen((value) => !value)}
        >
          Разделы
        </button>
      </div>
      <nav
        id="workspace-nav-list"
        className={`nav ${open ? "nav-open" : ""}`}
        aria-label={navLabel}
        onClick={() => setOpen(false)}
      >
        <ul className="list-simple">
          {items.map((item) => {
            const active = item.id === activeId;
            return (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={`nav-link ${active ? "active" : ""}`}
                  aria-current={active ? "location" : undefined}
                  onClick={() => setActiveId(item.id)}
                >
                  {item.label}
                  {item.id === "workspace-notifications" && notificationUnread > 0 ? (
                    <span
                      className="badge badge-fresh"
                      aria-label="Непрочитанных уведомлений"
                    >
                      {" "}
                      {notificationUnread}
                    </span>
                  ) : null}
                  {item.readOnly ? (
                    <span className="small muted"> · просмотр</span>
                  ) : null}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
      {readOnly ? (
        <p className="small muted">
          Ваша роль «{membershipRoleLabel(role)}» — только чтение: кнопки изменений
          скрыты.
        </p>
      ) : null}
    </div>
  );
}
