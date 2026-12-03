// @vitest-environment jsdom
import { createClient } from "@supabase/supabase-js";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/data/supabase/database.types";
import {
  NotificationError,
  type NotificationRow,
  type NotificationsAdapter,
} from "@/data/supabase/notifications";
import { NotificationsPanel } from "./NotificationsPanel";

const notificationId = "57000000-0000-4000-8000-000000000001";
const otherId = "57000000-0000-4000-8000-000000000002";
const objectId = "58000000-0000-4000-8000-000000000001";
const tenantId = "59000000-0000-4000-8000-000000000001";
const otherTenantId = "59000000-0000-4000-8000-000000000002";
const now = "2026-12-03T09:00:00.000Z";

const client = createClient<Database>(
  "http://notify-panel.test",
  "local-publishable-key",
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
);

const rows: readonly NotificationRow[] = [
  {
    notificationId,
    tenantId,
    tenantName: "Synthetic buyer org",
    eventType: "buyer_suborder.awaiting_decision",
    objectType: "supplier_suborder",
    objectId,
    objectVersion: 2,
    deepLink: "#workspace-terms",
    optional: false,
    state: "pending",
    attempts: 0,
    readAt: null,
    createdAt: now,
  },
  {
    notificationId: otherId,
    tenantId: otherTenantId,
    tenantName: "Synthetic supplier branch",
    eventType: "supplier_profile.moderation_approved",
    objectType: "supplier_profile",
    objectId,
    objectVersion: 1,
    deepLink: "#workspace-profile",
    optional: false,
    state: "acknowledged",
    attempts: 1,
    readAt: now,
    createdAt: now,
  },
];

type Spies = {
  readonly list: ReturnType<typeof vi.fn<NotificationsAdapter["list"]>>;
  readonly unreadCount: ReturnType<typeof vi.fn<NotificationsAdapter["unreadCount"]>>;
  readonly markRead: ReturnType<typeof vi.fn<NotificationsAdapter["markRead"]>>;
  readonly markAllRead: ReturnType<typeof vi.fn<NotificationsAdapter["markAllRead"]>>;
  readonly listOutbox: ReturnType<typeof vi.fn<NotificationsAdapter["listOutbox"]>>;
  readonly acknowledgeDelivery: ReturnType<
    typeof vi.fn<NotificationsAdapter["acknowledgeDelivery"]>
  >;
  readonly recordFailure: ReturnType<typeof vi.fn<NotificationsAdapter["recordFailure"]>>;
};

function makeAdapter(overrides: Partial<Spies> = {}): {
  readonly adapter: NotificationsAdapter;
  readonly spies: Spies;
} {
  const defaults: Spies = {
    list: vi.fn<NotificationsAdapter["list"]>().mockResolvedValue(rows),
    unreadCount: vi.fn<NotificationsAdapter["unreadCount"]>().mockResolvedValue(1),
    markRead: vi.fn<NotificationsAdapter["markRead"]>().mockResolvedValue(true),
    markAllRead: vi.fn<NotificationsAdapter["markAllRead"]>().mockResolvedValue(1),
    listOutbox: vi.fn<NotificationsAdapter["listOutbox"]>().mockResolvedValue([]),
    acknowledgeDelivery: vi
      .fn<NotificationsAdapter["acknowledgeDelivery"]>()
      .mockResolvedValue(true),
    recordFailure: vi
      .fn<NotificationsAdapter["recordFailure"]>()
      .mockResolvedValue({ state: "pending", attempts: 1 }),
  };
  const spies: Spies = { ...defaults, ...overrides };
  const adapter: NotificationsAdapter = {
    list: (target, cursor) => spies.list(target, cursor),
    unreadCount: (target) => spies.unreadCount(target),
    markRead: (target, id) => spies.markRead(target, id),
    markAllRead: (target) => spies.markAllRead(target),
    listOutbox: (target, options) => spies.listOutbox(target, options),
    acknowledgeDelivery: (target, id, expected) =>
      spies.acknowledgeDelivery(target, id, expected),
    recordFailure: (target, id, expected, reason) =>
      spies.recordFailure(target, id, expected, reason),
  };
  return { adapter, spies };
}

afterEach(() => {
  cleanup();
});

describe("NotificationsPanel", () => {
  it("renders the member's own rows with labels, state and organization", async () => {
    const user = userEvent.setup();
    const onUnreadChange = vi.fn();
    const onOpenNotification = vi.fn();
    const { adapter } = makeAdapter();
    render(
      <NotificationsPanel
        client={client}
        adapter={adapter}
        onUnreadChange={onUnreadChange}
        onOpenNotification={onOpenNotification}
      />,
    );

    expect(await screen.findByText("Поставщик предложил новые условия")).toBeVisible();
    expect(screen.getByText("Профиль поставщика одобрен")).toBeVisible();
    expect(screen.getByText("В локальной очереди")).toBeVisible();
    expect(screen.getByText("Доставлено локально")).toBeVisible();
    expect(screen.getByText(/Synthetic buyer org/)).toBeVisible();
    expect(screen.getByText(/Synthetic supplier branch/)).toBeVisible();
    expect(onUnreadChange).toHaveBeenCalledWith(1);
    expect(
      screen.getByText(/email, SMS, push и мессенджеры не подключены/i),
    ).toBeVisible();

    await user.click(
      screen.getByRole("button", {
        name: "Открыть раздел по уведомлению «Поставщик предложил новые условия»",
      }),
    );
    expect(onOpenNotification).toHaveBeenCalledWith(tenantId, "#workspace-terms");
  });

  it("pages older rows with a keyset cursor instead of hiding them", async () => {
    const user = userEvent.setup();
    const firstPage = Array.from({ length: 50 }, (_, index): NotificationRow => ({
      ...rows[0]!,
      notificationId: `57000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      createdAt: new Date(Date.parse(now) - index * 60_000).toISOString(),
    }));
    const secondPage = [{ ...rows[1]!, notificationId: otherId }];
    const list = vi
      .fn<NotificationsAdapter["list"]>()
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce(secondPage);
    const { adapter } = makeAdapter({ list });
    render(<NotificationsPanel client={client} adapter={adapter} />);

    await user.click(await screen.findByRole("button", { name: "Показать ещё" }));

    expect(list).toHaveBeenLastCalledWith(client, {
      beforeCreatedAt: firstPage[49]!.createdAt,
      beforeId: firstPage[49]!.notificationId,
    });
    expect(await screen.findByText("Профиль поставщика одобрен")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Показать ещё" })).toBeNull();
  });

  it("marks one notification read with the exact id and reloads", async () => {
    const user = userEvent.setup();
    const { adapter, spies } = makeAdapter();
    render(<NotificationsPanel client={client} adapter={adapter} />);

    await screen.findByText("Поставщик предложил новые условия");
    await user.click(screen.getByRole("button", { name: "Отметить прочитанным" }));

    expect(spies.markRead).toHaveBeenCalledWith(client, notificationId);
    expect(await screen.findByText(/Уведомление отмечено прочитанным/)).toBeVisible();
    await waitFor(() => expect(spies.list).toHaveBeenCalledTimes(2));
  });

  it("marks all unread rows read and reports the changed count", async () => {
    const user = userEvent.setup();
    const { adapter, spies } = makeAdapter();
    render(<NotificationsPanel client={client} adapter={adapter} />);

    await screen.findByText("Поставщик предложил новые условия");
    await user.click(screen.getByRole("button", { name: "Отметить все прочитанными" }));

    expect(spies.markAllRead).toHaveBeenCalledWith(client);
    expect(await screen.findByText(/Прочитано уведомлений: 1/)).toBeVisible();
  });

  it("shows an explicit empty state", async () => {
    const { adapter } = makeAdapter({
      list: vi.fn<NotificationsAdapter["list"]>().mockResolvedValue([]),
      unreadCount: vi.fn<NotificationsAdapter["unreadCount"]>().mockResolvedValue(0),
    });
    render(<NotificationsPanel client={client} adapter={adapter} />);
    expect(await screen.findByText("Локальных уведомлений нет.")).toBeVisible();
  });

  it("shows a safe load error and retries", async () => {
    const user = userEvent.setup();
    const list = vi
      .fn<NotificationsAdapter["list"]>()
      .mockRejectedValueOnce(new NotificationError("operation_failed"))
      .mockResolvedValue(rows);
    const { adapter } = makeAdapter({ list });
    render(<NotificationsPanel client={client} adapter={adapter} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Не удалось выполнить действие с уведомлением/,
    );
    await user.click(screen.getByRole("button", { name: "Повторить загрузку" }));
    expect(await screen.findByText("Поставщик предложил новые условия")).toBeVisible();
  });

  it("shows a safe action error without losing the list", async () => {
    const user = userEvent.setup();
    const markRead = vi
      .fn<NotificationsAdapter["markRead"]>()
      .mockRejectedValue(new NotificationError("notification_changed"));
    const { adapter } = makeAdapter({ markRead });
    render(<NotificationsPanel client={client} adapter={adapter} />);

    await screen.findByText("Поставщик предложил новые условия");
    await user.click(screen.getByRole("button", { name: "Отметить прочитанным" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/изменилось/);
    expect(screen.getByText("Поставщик предложил новые условия")).toBeVisible();
  });
});
