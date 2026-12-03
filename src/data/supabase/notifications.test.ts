import { createClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it } from "vitest";
import type { Database } from "./database.types";
import {
  NotificationError,
  notificationErrorMessage,
  notificationsAdapter,
} from "./notifications";
import type { WorkspaceClient } from "./workspace";

const notificationId = "57000000-0000-4000-8000-000000000001";
const objectId = "58000000-0000-4000-8000-000000000001";
const tenantId = "59000000-0000-4000-8000-000000000001";
const activeClients: WorkspaceClient[] = [];
let nextKey = 0;

function makeClient(body: unknown, status = 200) {
  const requests: { url: string; payload: unknown }[] = [];
  const fetcher: typeof fetch = (input, init) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    requests.push({
      url,
      payload: typeof init?.body === "string" ? JSON.parse(init.body) : null,
    });
    return Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    );
  };
  const client = createClient<Database>(
    "http://notifications.test",
    "local-publishable-key",
    {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
        storageKey: `sb-notifications-test-${nextKey++}`,
      },
      global: { fetch: fetcher },
    },
  );
  activeClients.push(client);
  return { client, requests };
}

const notificationRow = {
  notification_id: notificationId,
  tenant_id: tenantId,
  tenant_name: "Synthetic buyer org",
  event_type: "buyer_suborder.awaiting_decision",
  object_type: "supplier_suborder",
  object_id: objectId,
  object_version: 2,
  deep_link: "#workspace-terms",
  optional: false,
  state: "pending",
  attempts: 0,
  read_at: null,
  created_at: "2026-12-03T09:00:00.000Z",
};

const outboxRow = {
  notification_id: notificationId,
  tenant_id: tenantId,
  event_type: "buyer_suborder.awaiting_decision",
  object_type: "supplier_suborder",
  object_id: objectId,
  object_version: 2,
  recipient_role: "buyer",
  optional: false,
  state: "pending",
  attempts: 0,
  next_attempt_delay_ms: null,
  last_error: null,
  created_at: "2026-12-03T09:00:00.000Z",
};

afterEach(() => {
  activeClients.splice(0).forEach((client) => {
    void client.auth.stopAutoRefresh();
  });
});

describe("notifications adapter", () => {
  it("decodes the allow-listed own-inbox projection", async () => {
    const { client, requests } = makeClient([notificationRow]);
    await expect(notificationsAdapter.list(client)).resolves.toEqual([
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
        createdAt: "2026-12-03T09:00:00.000Z",
      },
    ]);
    expect(requests[0]?.url).toContain("/rpc/list_my_notifications");
    expect(requests[0]?.payload).toEqual({
      p_before_created_at: null,
      p_before_id: null,
      p_limit: 50,
    });
  });

  it("pages the inbox with a stable keyset cursor", async () => {
    const { client, requests } = makeClient([notificationRow]);
    await notificationsAdapter.list(client, {
      beforeCreatedAt: "2026-12-03T09:00:00.000Z",
      beforeId: notificationId,
    });
    expect(requests[0]?.payload).toEqual({
      p_before_created_at: "2026-12-03T09:00:00.000Z",
      p_before_id: notificationId,
      p_limit: 50,
    });

    const invalid = makeClient([notificationRow]);
    await expect(
      notificationsAdapter.list(invalid.client, {
        beforeCreatedAt: "2026-12-03T09:00:00.000Z",
        beforeId: "not-a-uuid",
      }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(invalid.requests).toHaveLength(0);
  });

  it("rejects an unsafe deep link instead of rendering it", async () => {
    const { client } = makeClient([
      { ...notificationRow, deep_link: "https://evil.example" },
    ]);
    await expect(notificationsAdapter.list(client)).rejects.toMatchObject({
      code: "operation_failed",
    });
  });

  it("reads the unread count and marks a row read with the exact payload", async () => {
    const count = makeClient(3);
    await expect(notificationsAdapter.unreadCount(count.client)).resolves.toBe(3);
    expect(count.requests[0]?.url).toContain("/rpc/my_notification_unread_count");

    const mark = makeClient(true);
    await expect(
      notificationsAdapter.markRead(mark.client, notificationId),
    ).resolves.toBe(true);
    expect(mark.requests[0]?.payload).toEqual({ p_notification_id: notificationId });
  });

  it("marks all rows read and returns the changed count", async () => {
    const { client, requests } = makeClient(2);
    await expect(notificationsAdapter.markAllRead(client)).resolves.toBe(2);
    expect(requests[0]?.url).toContain("/rpc/mark_all_my_notifications_read");
  });

  it("rejects an invalid notification id before calling the server", async () => {
    const { client, requests } = makeClient(true);
    await expect(
      notificationsAdapter.markRead(client, "not-a-uuid"),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(requests).toHaveLength(0);
  });

  it("decodes the moderator outbox projection without a recipient id", async () => {
    const { client, requests } = makeClient([outboxRow]);
    const rows = await notificationsAdapter.listOutbox(client);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.recipientRole).toBe("buyer");
    expect(rows[0]?.lastError).toBeNull();
    expect(requests[0]?.url).toContain("/rpc/list_notification_outbox");
    expect(requests[0]?.payload).toEqual({
      p_active_only: false,
      p_before_created_at: null,
      p_before_id: null,
      p_limit: 50,
    });
    expect(JSON.stringify(rows)).not.toContain("recipient_user_id");
  });

  it("filters and pages the moderator queue without losing old rows", async () => {
    const { client, requests } = makeClient([outboxRow]);
    await notificationsAdapter.listOutbox(client, {
      activeOnly: true,
      before: {
        beforeCreatedAt: "2026-12-03T09:00:00.000Z",
        beforeId: notificationId,
      },
    });
    expect(requests[0]?.payload).toEqual({
      p_active_only: true,
      p_before_created_at: "2026-12-03T09:00:00.000Z",
      p_before_id: notificationId,
      p_limit: 50,
    });
  });

  it("acknowledges delivery with the expected attempt count", async () => {
    const { client, requests } = makeClient(true);
    await expect(
      notificationsAdapter.acknowledgeDelivery(client, notificationId, 0),
    ).resolves.toBe(true);
    expect(requests[0]?.payload).toEqual({
      p_notification_id: notificationId,
      p_expected_attempts: 0,
    });
  });

  it("records a failure and returns the new typed state", async () => {
    const { client, requests } = makeClient({ state: "pending", attempts: 1 });
    await expect(
      notificationsAdapter.recordFailure(client, notificationId, 0, "  local-failure  "),
    ).resolves.toEqual({ state: "pending", attempts: 1 });
    expect(requests[0]?.payload).toEqual({
      p_notification_id: notificationId,
      p_expected_attempts: 0,
      p_reason: "local-failure",
    });
  });

  it("rejects an empty failure reason before calling the server", async () => {
    const { client, requests } = makeClient({ state: "pending", attempts: 1 });
    await expect(
      notificationsAdapter.recordFailure(client, notificationId, 0, "   "),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(requests).toHaveLength(0);
  });

  it("maps a stale attempt count to a typed reloadable error", async () => {
    const { client } = makeClient(
      { code: "40001", message: "notification_changed" },
      409,
    );
    await expect(
      notificationsAdapter.acknowledgeDelivery(client, notificationId, 5),
    ).rejects.toMatchObject({ code: "notification_changed" });
    expect(
      notificationErrorMessage(new NotificationError("notification_changed")),
    ).toContain("изменилось");
  });

  it("maps a finished row to a safe no-op message and a closed account", async () => {
    const finished = makeClient(
      { code: "55000", message: "notification_not_pending" },
      409,
    );
    await expect(
      notificationsAdapter.acknowledgeDelivery(finished.client, notificationId, 1),
    ).rejects.toMatchObject({ code: "notification_not_pending" });

    const closed = makeClient({ code: "42501", message: "account_closed" }, 403);
    await expect(notificationsAdapter.list(closed.client)).rejects.toMatchObject({
      code: "account_closed",
    });
    expect(notificationErrorMessage(new NotificationError("account_closed"))).toContain(
      "закрыт",
    );
  });

  it("keeps an unknown server error generic", () => {
    expect(notificationErrorMessage(new Error("boom"))).toContain("Обновите данные");
    expect(notificationErrorMessage(new NotificationError("not_found"))).toContain(
      "недоступно",
    );
  });
});
