import { type ReactNode } from "react";
import { useApp } from "@/app/store";
import { MoneyText, Notice, Section, StatusPill } from "@/components/primitives";
import { canModerateContent } from "@/domain/authorization";

/**
 * Operator cockpit.
 *
 * Shows a synthetic demo queue only. Operators cannot change prices, orders, or
 * user roles here; that constraint is enforced in the domain layer too.
 */
export function OperatorCockpit(): ReactNode {
  const { state, membership, messages, repo, session } = useApp();
  const copy = messages.adminScreens.operator;

  if (!canModerateContent(membership)) {
    return (
      <Section heading={messages.operator.heading}>
        <Notice tone="warn">{copy.accessDenied}</Notice>
      </Section>
    );
  }

  const queue = repo.demoModerationQueue(session);

  return (
    <div className="stack">
      <Section heading={messages.operator.heading} headingId="operator-heading">
        <Notice tone="warn">{messages.operator.readonlyNotice}</Notice>
      </Section>

      <Section heading={messages.operator.queue} headingId="operator-queue">
        <table className="table">
          <caption className="sr-only">{copy.caption}</caption>
          <thead>
            <tr>
              <th scope="col">{copy.supplier}</th>
              <th scope="col">{copy.zones}</th>
              <th scope="col">{copy.storefront}</th>
              <th scope="col">{copy.minimumOrder}</th>
            </tr>
          </thead>
          <tbody>
            {queue.map((s) => (
              <tr key={s.id}>
                <td data-label={copy.supplier}>{s.displayName}</td>
                <td data-label={copy.zones}>{s.deliveryZones.join(", ")}</td>
                <td data-label={copy.storefront}>
                  <StatusPill label={copy.draftDemo} tone="neutral" />
                </td>
                <td data-label={copy.minimumOrder}>
                  <MoneyText value={s.minimumOrderValue} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small">
          {copy.footerPrefix}
          {state.offers.length}
          {copy.footerEnd}
        </p>
      </Section>
    </div>
  );
}
