/**
 * FUL-02 — local delivery rehearsal for independent supplier branches.
 *
 * No carrier, tariff, booking, delivery or external call. Every branch has its
 * own version and event log; commands require tenant/object checks, an
 * expectedVersion and an idempotency key. Unknown coverage is a blocker, not
 * an implied success.
 */
export type DeliveryBranchStatus =
  "held_unknown_coverage" | "planned" | "in_transit" | "delivered" | "exception";

export type DeliveryAction = "plan" | "dispatch" | "deliver" | "report_exception";

export interface DeliveryBranch {
  readonly supplierSuborderId: string;
  readonly organizationId: string;
  readonly status: DeliveryBranchStatus;
  readonly version: number;
}

export interface DeliveryEvent {
  readonly eventId: string;
  readonly supplierSuborderId: string;
  readonly organizationId: string;
  readonly action: DeliveryAction;
  readonly reason: string;
  readonly version: number;
  readonly replayed: boolean;
}

export interface DeliveryCommand {
  readonly supplierSuborderId: string;
  readonly actorOrganizationId: string;
  readonly action: DeliveryAction;
  readonly reason: string;
  readonly expectedVersion: number;
  readonly idempotencyKey: string;
  /** Result of the existing pure delivery evaluation; false holds the branch. */
  readonly coverageReady: boolean;
}

export type DeliveryRehearsalError =
  | "invalid_input"
  | "forbidden"
  | "not_found"
  | "coverage_unknown"
  | "invalid_transition"
  | "version_conflict"
  | "idempotency_conflict";

export class DeliveryRehearsalFailure extends Error {
  constructor(readonly code: DeliveryRehearsalError) {
    super(code);
    this.name = "DeliveryRehearsalFailure";
  }
}

const ALLOWED: Readonly<Record<DeliveryBranchStatus, readonly DeliveryAction[]>> = {
  held_unknown_coverage: ["plan", "report_exception"],
  planned: ["dispatch", "report_exception"],
  in_transit: ["deliver", "report_exception"],
  delivered: [],
  exception: ["report_exception"],
};

function statusAfter(action: DeliveryAction): DeliveryBranchStatus {
  switch (action) {
    case "plan":
      return "planned";
    case "dispatch":
      return "in_transit";
    case "deliver":
      return "delivered";
    case "report_exception":
      return "exception";
  }
}

export interface DeliveryRehearsal {
  apply(command: DeliveryCommand): DeliveryEvent;
  branch(supplierSuborderId: string, actorOrganizationId: string): DeliveryBranch | null;
  events(
    supplierSuborderId: string,
    actorOrganizationId: string,
  ): readonly DeliveryEvent[];
}

/** In-memory local rehearsal store; the event log is append-only by contract. */
export function createDeliveryRehearsal(
  branches: readonly Omit<DeliveryBranch, "status" | "version">[],
): DeliveryRehearsal {
  const state = new Map<string, DeliveryBranch>();
  for (const branch of branches) {
    state.set(branch.supplierSuborderId, {
      ...branch,
      status: "held_unknown_coverage",
      version: 1,
    });
  }
  const events = new Map<string, DeliveryEvent[]>();
  const receipts = new Map<
    string,
    { readonly fingerprint: string; readonly event: DeliveryEvent }
  >();
  let sequence = 0;

  function visible(id: string, actorOrgId: string): DeliveryBranch {
    const branch = state.get(id);
    // A foreign id is indistinguishable from a missing one.
    if (!branch || branch.organizationId !== actorOrgId) {
      throw new DeliveryRehearsalFailure("not_found");
    }
    return branch;
  }

  return {
    apply(command) {
      const branch = visible(command.supplierSuborderId, command.actorOrganizationId);
      if (
        typeof command.idempotencyKey !== "string" ||
        command.idempotencyKey.trim().length === 0 ||
        !Number.isSafeInteger(command.expectedVersion) ||
        command.expectedVersion < 1 ||
        command.reason.trim().length === 0
      ) {
        throw new DeliveryRehearsalFailure("invalid_input");
      }
      const fingerprint = JSON.stringify([
        command.supplierSuborderId,
        command.actorOrganizationId,
        command.action,
        command.reason,
        command.expectedVersion,
      ]);
      const receipt = receipts.get(command.idempotencyKey);
      if (receipt) {
        if (receipt.fingerprint !== fingerprint) {
          throw new DeliveryRehearsalFailure("idempotency_conflict");
        }
        return { ...receipt.event, replayed: true };
      }
      if (branch.version !== command.expectedVersion) {
        throw new DeliveryRehearsalFailure("version_conflict");
      }
      if (!command.coverageReady && command.action !== "report_exception") {
        throw new DeliveryRehearsalFailure("coverage_unknown");
      }
      if (!ALLOWED[branch.status].includes(command.action)) {
        throw new DeliveryRehearsalFailure("invalid_transition");
      }
      sequence += 1;
      const nextVersion = branch.version + 1;
      const next: DeliveryBranch = {
        ...branch,
        status: statusAfter(command.action),
        version: nextVersion,
      };
      state.set(branch.supplierSuborderId, next);
      const event: DeliveryEvent = {
        eventId: `delivery-event-${sequence}`,
        supplierSuborderId: branch.supplierSuborderId,
        organizationId: branch.organizationId,
        action: command.action,
        reason: command.reason.trim(),
        version: nextVersion,
        replayed: false,
      };
      const log = events.get(branch.supplierSuborderId) ?? [];
      log.push(event);
      events.set(branch.supplierSuborderId, log);
      receipts.set(command.idempotencyKey, { fingerprint, event });
      return event;
    },

    branch(supplierSuborderId, actorOrganizationId) {
      const branch = state.get(supplierSuborderId);
      if (!branch || branch.organizationId !== actorOrganizationId) return null;
      return branch;
    },

    events(supplierSuborderId, actorOrganizationId) {
      const branch = state.get(supplierSuborderId);
      if (!branch || branch.organizationId !== actorOrganizationId) return [];
      return events.get(supplierSuborderId) ?? [];
    },
  };
}
