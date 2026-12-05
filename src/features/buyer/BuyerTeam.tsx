import type { ReactNode } from "react";
import { useApp } from "@/app/store";
import {
  Button,
  EmptyState,
  Notice,
  PageHeader,
  StatusPill,
} from "@/components/primitives";
import { isBuyerSide } from "@/domain/authorization";
import type { Membership } from "@/domain/entities";
import type { Messages } from "@/app/i18n";
import { OrgTabs } from "@/features/buyer/OrgTabs";

/** Organisation roles shown on the buyer team screen. Never a permission check. */
function buyerRoleLabel(
  role: Membership["role"],
  roles: Messages["buyerScreens"]["team"]["roles"],
): string {
  switch (role) {
    case "owner":
      return roles.owner;
    case "admin":
      return roles.admin;
    case "buyer":
      return roles.buyer;
    case "viewer":
      return roles.viewer;
    case "receiver":
      return roles.receiver;
    default:
      return "—";
  }
}

export function BuyerTeam(): ReactNode {
  const { state, membership, messages } = useApp();
  const m = messages.team;

  if (!isBuyerSide(membership)) {
    return <Notice tone="info">{m.buyerOnly}</Notice>;
  }

  // Tenant scoped to the acting membership's own organisation. A foreign org's
  // roster is never included, so a guessed route cannot widen the scope.
  const members = state.memberships.filter(
    (member) => member.orgId === membership.orgId && member.side === "buyer",
  );
  const owners = members.filter((member) => member.role === "owner");

  return (
    <div className="stack">
      <PageHeader title={m.title} description={m.lead} />
      <OrgTabs active="team" />
      <Notice tone="info">{m.notice}</Notice>

      {membership.role !== "owner" && membership.role !== "admin" ? (
        <Notice tone="info">{m.nonOwner}</Notice>
      ) : null}

      <section className="card">
        {members.length === 0 ? (
          <EmptyState message={m.empty} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">{m.caption}</caption>
              <thead>
                <tr>
                  <th scope="col">{m.colMember}</th>
                  <th scope="col">{m.colRole}</th>
                  <th scope="col">{m.colStatus}</th>
                  <th scope="col">{m.colAction}</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => {
                  const isLastOwner = member.role === "owner" && owners.length === 1;
                  return (
                    <tr key={member.id}>
                      <td data-label={m.colMember}>
                        <strong>{member.displayName}</strong>
                        {member.id === membership.id ? (
                          <span className="sub">{m.you}</span>
                        ) : null}
                      </td>
                      <td data-label={m.colRole}>
                        {buyerRoleLabel(member.role, messages.buyerScreens.team.roles)}
                      </td>
                      <td data-label={m.colStatus}>
                        <StatusPill label={m.active} tone="ok" />
                      </td>
                      <td data-label={m.colAction}>
                        {isLastOwner ? (
                          <span className="muted small">{m.lastOwner}</span>
                        ) : (
                          <Button variant="ghost" disabled>
                            {m.changeRole}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="action-row">
          <Button variant="primary" disabled aria-describedby="invite-unavailable">
            {m.invite}
          </Button>
        </div>
        <p className="footer-note" id="invite-unavailable">
          {m.inviteNote}
        </p>
        <p className="footer-note">{m.unavailableNote}</p>
      </section>
    </div>
  );
}
