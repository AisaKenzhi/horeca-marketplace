import { describe, expect, it, vi } from "vitest";
import {
  OUTBOX_MAX_ATTEMPTS,
  deriveOutboxRecipients,
  enqueueOutboxRecords,
  fakeOutboxAdapter,
  listOutboxForScope,
  outboxDedupeKey,
  planOutboxRecords,
  recordOutboxAttempt,
  type OutboxEventDraft,
  type OutboxMembership,
  type OutboxScope,
} from "@/data/outbox";

const TENANT = "org-buyer-a";
const FOREIGN_TENANT = "org-buyer-b";
const scope: OutboxScope = { tenantId: TENANT, userId: "user-owner" };
const memberships: readonly OutboxMembership[] = [
  { tenantId: TENANT, userId: "user-owner", role: "owner" },
  { tenantId: TENANT, userId: "user-buyer", role: "buyer" },
  { tenantId: TENANT, userId: "user-viewer", role: "viewer" },
  { tenantId: TENANT, userId: "user-owner", role: "owner" },
  { tenantId: FOREIGN_TENANT, userId: "user-foreign", role: "owner" },
];

const draft: OutboxEventDraft = {
  tenantId: TENANT,
  eventType: "buyer_suborder.terms_accepted",
  objectId: "suborder-1",
  objectVersion: 1,
  payload: { suborderVersion: 2, accepted: true },
};

function plan(version = 1) {
  return planOutboxRecords({
    scope,
    draft: { ...draft, objectVersion: version },
    memberships,
    nowIso: "2026-11-30T00:00:00.000Z",
  });
}

describe("local outbox contract", () => {
  it("builds the dedupe key from tenant, event type, object version and recipient", () => {
    const key = outboxDedupeKey(draft, "user-owner");
    expect(key).toBe(
      JSON.stringify([TENANT, "buyer_suborder.terms_accepted", 1, "user-owner"]),
    );
    expect(outboxDedupeKey({ ...draft, objectVersion: 2 }, "user-owner")).not.toBe(key);
  });

  it("derives recipients only from the event tenant's memberships and allowed roles", () => {
    const recipients = deriveOutboxRecipients(draft, memberships);
    expect(recipients.map((r) => r.userId)).toEqual([
      "user-buyer",
      "user-owner",
      "user-viewer",
    ]);
    expect(recipients.some((r) => r.userId === "user-foreign")).toBe(false);
    expect(deriveOutboxRecipients(draft, memberships).length).toBe(3);
  });

  it("plans no records for an acting user without membership in the tenant", () => {
    expect(() =>
      planOutboxRecords({
        scope: { tenantId: TENANT, userId: "user-intruder" },
        draft,
        memberships,
        nowIso: "2026-11-30T00:00:00.000Z",
      }),
    ).toThrow(/организации/i);
    expect(() =>
      planOutboxRecords({
        scope,
        draft: { ...draft, tenantId: FOREIGN_TENANT },
        memberships,
        nowIso: "2026-11-30T00:00:00.000Z",
      }),
    ).toThrow(/организации/i);
  });

  it("does not accept a client-chosen recipient or sensitive payload keys", () => {
    const planned = plan();
    expect(planned.every((record) => record.recipientUserId !== "user-foreign")).toBe(
      true,
    );
    expect(() =>
      planOutboxRecords({
        scope,
        draft: { ...draft, payload: { email: "nobody@test.invalid" } },
        memberships,
        nowIso: "2026-11-30T00:00:00.000Z",
      }),
    ).toThrow(/закрытое поле/i);
    expect(() =>
      deriveOutboxRecipients({ ...draft, objectVersion: 0 }, memberships),
    ).toThrow(/версия/i);
  });

  it("enqueues idempotently and keeps older versions append-only", () => {
    const first = plan(1);
    const replay = enqueueOutboxRecords(first, plan(1));
    expect(replay).toHaveLength(first.length);
    const nextVersion = enqueueOutboxRecords(replay, plan(2));
    expect(nextVersion).toHaveLength(first.length * 2);
    expect(new Set(nextVersion.map((r) => r.dedupeKey)).size).toBe(first.length * 2);
    expect(nextVersion.slice(0, first.length)).toEqual(first);
  });

  it("applies bounded retry with deterministic backoff and a dead-letter state", () => {
    let record = plan()[0]!;
    expect(record.state).toBe("pending");
    record = recordOutboxAttempt(record, { ok: false, reason: "local-failure" });
    expect(record.attempts).toBe(1);
    expect(record.nextAttemptDelayMs).toBe(1_000);
    record = recordOutboxAttempt(record, { ok: false, reason: "local-failure" });
    expect(record.attempts).toBe(2);
    expect(record.nextAttemptDelayMs).toBe(5_000);
    record = recordOutboxAttempt(record, { ok: false, reason: "local-failure" });
    expect(record.state).toBe("dead_letter");
    expect(record.attempts).toBe(OUTBOX_MAX_ATTEMPTS);
    expect(record.nextAttemptDelayMs).toBeNull();
    expect(() => recordOutboxAttempt(record, { ok: true })).toThrow(/завершённой/i);
  });

  it("acknowledges a successful local consumer without any delivery", () => {
    const record = recordOutboxAttempt(plan()[0]!, { ok: true });
    expect(record.state).toBe("acknowledged");
    expect(record.attempts).toBe(1);
    expect(record.lastError).toBeNull();
  });

  it("shows a scope only its own records; a foreign tenant or user sees none", () => {
    const records = [...plan(1), ...plan(2)];
    const mine = listOutboxForScope(
      records,
      { tenantId: TENANT, userId: "user-owner" },
      memberships,
    );
    expect(mine).toHaveLength(2);
    expect(mine.every((r) => r.recipientUserId === "user-owner")).toBe(true);
    expect(
      listOutboxForScope(
        records,
        { tenantId: FOREIGN_TENANT, userId: "user-owner" },
        memberships,
      ),
    ).toEqual([]);
    expect(
      listOutboxForScope(
        records,
        { tenantId: TENANT, userId: "user-intruder" },
        memberships,
      ),
    ).toEqual([]);
  });

  it("does not mutate drafts, membership rows or already stored records", () => {
    const mutablePayload = { accepted: true };
    const mutableMemberships = memberships.map((m) => ({ ...m }));
    const planned = planOutboxRecords({
      scope,
      draft: { ...draft, payload: mutablePayload },
      memberships: mutableMemberships,
      nowIso: "2026-11-30T00:00:00.000Z",
    });
    mutablePayload.accepted = false;
    mutableMemberships[0]!.userId = "changed";
    expect(planned[0]!.payload.accepted).toBe(true);
    expect(planned.some((r) => r.recipientUserId === "changed")).toBe(false);
    const next = recordOutboxAttempt(planned[0]!, { ok: true });
    expect(planned[0]!.state).toBe("pending");
    expect(next).not.toBe(planned[0]);
  });

  it("is a synchronous fake adapter with no network or send surface", () => {
    const hasFetch = typeof globalThis.fetch === "function";
    const fetchSpy = hasFetch ? vi.spyOn(globalThis, "fetch") : null;
    expect(Object.keys(fakeOutboxAdapter).sort()).toEqual([
      "attempt",
      "enqueue",
      "listForScope",
      "plan",
    ]);
    const result = fakeOutboxAdapter.plan({
      scope,
      draft,
      memberships,
      nowIso: "2026-11-30T00:00:00.000Z",
    });
    expect(result).not.toBeInstanceOf(Promise);
    fetchSpy?.mockRestore();
  });
});
