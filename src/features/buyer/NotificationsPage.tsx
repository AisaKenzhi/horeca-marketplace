import type { ReactNode } from "react";
import { useApp } from "@/app/store";
import { Button, EmptyState, Notice, PageHeader } from "@/components/primitives";
import { Icon } from "@/components/icons";

export function NotificationsPage(): ReactNode {
  const { state, repo, session, membership, messages } = useApp();
  const m = messages.notifications;
  const mine = state.notifications.filter((n) => n.audienceUserId === membership.userId);
  const unread = mine.filter((n) => !n.read);

  function markAllRead(): void {
    // Read state is local only. It is never a business decision about an order.
    for (const notification of unread) {
      repo.markNotificationRead(session, notification.id);
    }
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow={m.eyebrow}
        title={m.title}
        description={m.lead}
        actions={
          <Button variant="outline" disabled={unread.length === 0} onClick={markAllRead}>
            {m.markAll}
          </Button>
        }
      />

      {mine.length === 0 ? (
        <section className="card">
          <EmptyState message={m.empty} />
        </section>
      ) : (
        <section className="card">
          <ul className="listcard-list">
            {mine.map((n) => (
              <li className="listcard" key={n.id}>
                <span className="circle-icon" aria-hidden="true">
                  <Icon name={n.read ? "bell" : "clock"} size={17} />
                </span>
                <div className="grow">
                  <p className="listcard-title">
                    <strong>{n.titleDemo}</strong>
                  </p>
                  <p>{n.bodyDemo}</p>
                  <span className="small muted">
                    {new Date(n.createdAt).toLocaleString("ru-KZ")} · {m.channel}:{" "}
                    {n.channel}
                    {n.read ? ` · ${m.read}` : ""}
                  </span>
                </div>
                {!n.read ? (
                  <Button
                    variant="ghost"
                    onClick={() => repo.markNotificationRead(session, n.id)}
                  >
                    {m.readAction}
                  </Button>
                ) : (
                  <span className="muted small">{m.read}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Notice tone="info">{m.unavailable}</Notice>
      <Notice tone="info">{m.notice}</Notice>
      <p className="footer-note">{m.readStateNote}</p>
    </div>
  );
}
