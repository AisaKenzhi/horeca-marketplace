// @vitest-environment jsdom
import { createClient } from "@supabase/supabase-js";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/data/supabase/database.types";
import {
  NotificationError,
  type NotificationOutboxRow,
  type NotificationsAdapter,
} from "@/data/supabase/notifications";
import { AdminNotificationsPage } from "./AdminNotificationsPage";

const notificationId = "57000000-0000-4000-8000-000000000001";
const finishedId = "57000000-0000-4000-8000-000000000002";
const objectId = "58000000-0000-4000-8000-000000000001";
const tenantId = "59000000-0000-4000-8000-000000000001";
const now = "2026-12-03T09:00:00.000Z";

const client = createClient<Database>(
  "http://notify-admin.test",
  "local-publishable-key",
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
);

const rows: readonly NotificationOutboxRow[] = [
  {
    notificationId,
    tenantId,
    eventType: "supplier_suborder.awaiting_supplier",
    objectType: "supplier_suborder",
    objectId,
    objectVersion: 1,
    recipientRole: "order_operator",
    optional: false,
    state: "pending",
    attempts: 0,
    nextAttemptDelayMs: null,
    lastError: null,
    createdAt: now,
  },
  {
    notificationId: finishedId,
    tenantId,
    eventType: "buyer_suborder.terms_accepted",
    objectType: "supplier_suborder",
    objectId,
    objectVersion: 2,
    recipientRole: "buyer",
    optional: true,
    state: "acknowledged",
    attempts: 1,
    nextAttemptDelayMs: null,
    lastError: null,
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
    list: vi.fn<NotificationsAdapter["list"]>().mockResolvedValue([]),
    unreadCount: vi.fn<NotificationsAdapter["unreadCount"]>().mockResolvedValue(0),
    markRead: vi.fn<NotificationsAdapter["markRead"]>().mockResolvedValue(true),
    markAllRead: vi.fn<NotificationsAdapter["markAllRead"]>().mockResolvedValue(0),
    listOutbox: vi.fn<NotificationsAdapter["listOutbox"]>().mockResolvedValue(rows),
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

describe("AdminNotificationsPage", () => {
  it("shows the moderator projection without a recipient user id", async () => {
    const { adapter } = makeAdapter();
    render(<AdminNotificationsPage client={client} adapter={adapter} />);

    expect(
      await screen.findByText("Новый подзаказ: нужен ответ поставщика"),
    ).toBeVisible();
    expect(screen.getByText("order_operator")).toBeVisible();
    expect(screen.getByText("В локальной очереди")).toBeVisible();
    expect(
      screen.getByText(/email, SMS, push и мессенджеры не подключены/i),
    ).toBeVisible();
    expect(document.body.textContent ?? "").not.toContain("recipient_user_id");
  });

  it("delivers locally with the observed attempt count", async () => {
    const user = userEvent.setup();
    const { adapter, spies } = makeAdapter();
    render(<AdminNotificationsPage client={client} adapter={adapter} />);

    await screen.findByText("Новый подзаказ: нужен ответ поставщика");
    await user.click(screen.getByRole("button", { name: "Доставить локально" }));

    expect(spies.acknowledgeDelivery).toHaveBeenCalledWith(client, notificationId, 0);
    expect(await screen.findByText(/Попытка доставки записана локально/)).toBeVisible();
    await waitFor(() => expect(spies.listOutbox).toHaveBeenCalledTimes(2));
  });

  it("records a local failure with a reason and reports the attempt", async () => {
    const user = userEvent.setup();
    const { adapter, spies } = makeAdapter();
    render(<AdminNotificationsPage client={client} adapter={adapter} />);

    await screen.findByText("Новый подзаказ: нужен ответ поставщика");
    await user.click(screen.getByRole("button", { name: "Ошибка" }));
    await user.type(
      screen.getByLabelText("Причина ошибки"),
      "локальная проверка не пройдена",
    );
    await user.click(screen.getByRole("button", { name: "Записать ошибку" }));

    expect(spies.recordFailure).toHaveBeenCalledWith(
      client,
      notificationId,
      0,
      "локальная проверка не пройдена",
    );
    expect(await screen.findByText(/Ошибка записана локально/)).toBeVisible();
  });

  it("reports a dead-letter transition explicitly", async () => {
    const user = userEvent.setup();
    const recordFailure = vi
      .fn<NotificationsAdapter["recordFailure"]>()
      .mockResolvedValue({ state: "dead_letter", attempts: 3 });
    const { adapter } = makeAdapter({ recordFailure });
    render(<AdminNotificationsPage client={client} adapter={adapter} />);

    await screen.findByText("Новый подзаказ: нужен ответ поставщика");
    await user.click(screen.getByRole("button", { name: "Ошибка" }));
    await user.type(screen.getByLabelText("Причина ошибки"), "третья ошибка");
    await user.click(screen.getByRole("button", { name: "Записать ошибку" }));

    expect(await screen.findByText(/dead-letter/)).toBeVisible();
  });

  it("shows a stale-count error and reloads the queue instead of retrying", async () => {
    const user = userEvent.setup();
    const acknowledgeDelivery = vi
      .fn<NotificationsAdapter["acknowledgeDelivery"]>()
      .mockRejectedValue(new NotificationError("notification_changed"));
    const { adapter, spies } = makeAdapter({ acknowledgeDelivery });
    render(<AdminNotificationsPage client={client} adapter={adapter} />);

    await screen.findByText("Новый подзаказ: нужен ответ поставщика");
    await user.click(screen.getByRole("button", { name: "Доставить локально" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/изменилось/);
    await waitFor(() => expect(spies.listOutbox).toHaveBeenCalledTimes(2));
  });

  it("disables delivery for a finished row and shows an empty queue", async () => {
    const { adapter } = makeAdapter({
      listOutbox: vi.fn<NotificationsAdapter["listOutbox"]>().mockResolvedValue([]),
    });
    render(<AdminNotificationsPage client={client} adapter={adapter} />);
    expect(await screen.findByText("Локальная очередь уведомлений пуста.")).toBeVisible();

    cleanup();
    const onlyFinished = rows.filter((row) => row.state !== "pending");
    const second = makeAdapter({
      listOutbox: vi
        .fn<NotificationsAdapter["listOutbox"]>()
        .mockResolvedValue(onlyFinished),
    });
    render(<AdminNotificationsPage client={client} adapter={second.adapter} />);
    expect(await screen.findByText("Поставщик принял условия")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Доставить локально" })).toBeNull();
    expect(screen.getByText("Попыток больше нет")).toBeVisible();
  });

  it("shows a safe load error", async () => {
    const { adapter } = makeAdapter({
      listOutbox: vi
        .fn<NotificationsAdapter["listOutbox"]>()
        .mockRejectedValue(new NotificationError("forbidden")),
    });
    render(<AdminNotificationsPage client={client} adapter={adapter} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/нет прав/);
  });

  it("filters to rows that still need action", async () => {
    const user = userEvent.setup();
    const listOutbox = vi
      .fn<NotificationsAdapter["listOutbox"]>()
      .mockResolvedValueOnce(rows)
      .mockResolvedValueOnce(rows.filter((row) => row.state === "pending"));
    const { adapter } = makeAdapter({ listOutbox });
    render(<AdminNotificationsPage client={client} adapter={adapter} />);

    await screen.findByText("Новый подзаказ: нужен ответ поставщика");
    await user.click(screen.getByLabelText("Только требующие действия"));

    expect(listOutbox).toHaveBeenLastCalledWith(client, { activeOnly: true });
    await waitFor(() =>
      expect(screen.queryByText("Поставщик принял условия")).toBeNull(),
    );
  });

  it("pages older queue rows with a keyset cursor", async () => {
    const user = userEvent.setup();
    const firstPage = Array.from({ length: 50 }, (_, index): NotificationOutboxRow => ({
      ...rows[0]!,
      notificationId: `57000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      createdAt: new Date(Date.parse(now) - index * 60_000).toISOString(),
    }));
    const secondPage = [rows[1]!];
    const listOutbox = vi
      .fn<NotificationsAdapter["listOutbox"]>()
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce(secondPage);
    const { adapter } = makeAdapter({ listOutbox });
    render(<AdminNotificationsPage client={client} adapter={adapter} />);

    await user.click(await screen.findByRole("button", { name: "Показать ещё" }));

    expect(listOutbox).toHaveBeenLastCalledWith(client, {
      activeOnly: false,
      before: {
        beforeCreatedAt: firstPage[49]!.createdAt,
        beforeId: firstPage[49]!.notificationId,
      },
    });
    expect(await screen.findByText("Поставщик принял условия")).toBeVisible();
  });
});
