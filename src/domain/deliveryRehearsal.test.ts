import { describe, expect, it } from "vitest";
import {
  createDeliveryRehearsal,
  DeliveryRehearsalFailure,
  type DeliveryCommand,
} from "./deliveryRehearsal";

const ORG = "org-a";
const BRANCH_A = "suborder-a";
const BRANCH_B = "suborder-b";

function rehearsal() {
  return createDeliveryRehearsal([
    { supplierSuborderId: BRANCH_A, organizationId: ORG },
    { supplierSuborderId: BRANCH_B, organizationId: ORG },
  ]);
}

function command(action: DeliveryCommand["action"], version: number): DeliveryCommand {
  return {
    supplierSuborderId: BRANCH_A,
    actorOrganizationId: ORG,
    action,
    reason: "synthetic rehearsal step",
    expectedVersion: version,
    idempotencyKey: `${action}-${version}`,
    coverageReady: true,
  };
}

describe("FUL-02 delivery rehearsal", () => {
  it("holds a branch when coverage is unknown", () => {
    const store = rehearsal();
    expect(store.branch(BRANCH_A, ORG)?.status).toBe("held_unknown_coverage");
    expect(() => store.apply({ ...command("plan", 1), coverageReady: false })).toThrow(
      DeliveryRehearsalFailure,
    );
    expect(store.branch(BRANCH_A, ORG)?.version).toBe(1);
  });

  it("runs an explicit, versioned sequence on one branch", () => {
    const store = rehearsal();
    store.apply(command("plan", 1));
    store.apply(command("dispatch", 2));
    store.apply(command("deliver", 3));
    expect(store.branch(BRANCH_A, ORG)?.status).toBe("delivered");
    expect(store.branch(BRANCH_A, ORG)?.version).toBe(4);
    expect(store.events(BRANCH_A, ORG).map((event) => event.action)).toEqual([
      "plan",
      "dispatch",
      "deliver",
    ]);
  });

  it("keeps branches independent", () => {
    const store = rehearsal();
    store.apply(command("plan", 1));
    expect(store.branch(BRANCH_B, ORG)?.status).toBe("held_unknown_coverage");
    expect(store.events(BRANCH_B, ORG)).toHaveLength(0);
  });

  it("records an exception as its own terminal event", () => {
    const store = rehearsal();
    store.apply(command("plan", 1));
    store.apply({ ...command("report_exception", 2), reason: "synthetic delay" });
    expect(store.branch(BRANCH_A, ORG)?.status).toBe("exception");
    expect(() => store.apply(command("dispatch", 3))).toThrow(
      expect.objectContaining({ code: "invalid_transition" }),
    );
  });

  it("replays identical commands and conflicts on key reuse or stale version", () => {
    const store = rehearsal();
    const first = store.apply(command("plan", 1));
    const replay = store.apply(command("plan", 1));
    expect(replay.replayed).toBe(true);
    expect(replay.eventId).toBe(first.eventId);
    expect(() =>
      store.apply({ ...command("plan", 1), reason: "different payload" }),
    ).toThrow(expect.objectContaining({ code: "idempotency_conflict" }));
    expect(() => store.apply(command("plan", 1))).not.toThrow();
    expect(() => store.apply(command("dispatch", 1))).toThrow(
      expect.objectContaining({ code: "version_conflict" }),
    );
  });

  it("hides a foreign tenant branch and refuses its mutation", () => {
    const store = rehearsal();
    expect(store.branch(BRANCH_A, "org-b")).toBeNull();
    expect(store.events(BRANCH_A, "org-b")).toEqual([]);
    expect(() =>
      store.apply({ ...command("plan", 1), actorOrganizationId: "org-b" }),
    ).toThrow(expect.objectContaining({ code: "not_found" }));
  });
});
