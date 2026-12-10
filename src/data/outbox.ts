/**
 * Local OPS-NOTIFY outbox contract (types + fake, in-memory adapter).
 *
 * This is a SCRIPT CONTRACT ONLY: it describes what a local notification
 * outbox record looks like and how dedupe/retry/dead-letter behave. It never
 * sends email, SMS, push or chat messages, never contacts a provider, never
 * opens a socket and does not decide consent, channels or templates. Those are
 * owner/privacy decisions and remain open (OPS-NOTIFY-01 is BLOCKED).
 *
 * Recipients are derived from tenant memberships supplied by the caller
 * (the server boundary). A client-supplied recipient is deliberately not part
 * of the draft type. Payloads carry only small non-sensitive scalar values.
 */

import { forbiddenError, validationError } from "@/domain/errors";

/** Local demo event kinds sourced from existing workflow/moderation facts only. */
export type OutboxEventType =
  | "supplier_suborder.awaiting_supplier"
  | "supplier_suborder.proposed_terms"
  | "supplier_suborder.terms_accepted"
  | "supplier_suborder.terms_rejected"
  | "buyer_suborder.awaiting_decision"
  | "buyer_suborder.terms_accepted"
  | "buyer_suborder.terms_rejected"
  | "supplier_profile.moderation_approved"
  | "supplier_profile.moderation_rejected";

export const OUTBOX_EVENT_TYPES: readonly OutboxEventType[] = [
  "supplier_suborder.awaiting_supplier",
  "supplier_suborder.proposed_terms",
  "supplier_suborder.terms_accepted",
  "supplier_suborder.terms_rejected",
  "buyer_suborder.awaiting_decision",
  "buyer_suborder.terms_accepted",
  "buyer_suborder.terms_rejected",
  "supplier_profile.moderation_approved",
  "supplier_profile.moderation_rejected",
];

/**
 * Informational event kinds a recipient may opt out of through the optional
 * contact consent. Operational kinds that need a decision are never suppressed.
 */
export const OUTBOX_OPTIONAL_EVENT_TYPES: readonly OutboxEventType[] = [
  "supplier_suborder.terms_accepted",
  "buyer_suborder.terms_accepted",
];

export function isOptionalOutboxEventType(eventType: OutboxEventType): boolean {
  return OUTBOX_OPTIONAL_EVENT_TYPES.includes(eventType);
}

export type OutboxRecordState = "pending" | "acknowledged" | "dead_letter";

/** Acting membership, provided by the repository/server boundary. */
export interface OutboxScope {
  readonly tenantId: string;
  readonly userId: string;
}

/** Membership row used to derive recipients; never supplied by a client. */
export interface OutboxMembership {
  readonly tenantId: string;
  readonly userId: string;
  readonly role: string;
}

/**
 * Event to be recorded. `objectVersion` is the version of the object within
 * its tenant + event type, so the four-part dedupe key is unambiguous.
 */
export interface OutboxEventDraft {
  readonly tenantId: string;
  readonly eventType: OutboxEventType;
  readonly objectId: string;
  readonly objectVersion: number;
  readonly payload: Readonly<Record<string, string | number | boolean>>;
}

export interface OutboxRecord {
  /** (tenant, event type, object version, recipient) as an encoded tuple. */
  readonly dedupeKey: string;
  readonly tenantId: string;
  readonly eventType: OutboxEventType;
  readonly objectId: string;
  readonly objectVersion: number;
  readonly recipientUserId: string;
  readonly recipientRole: string;
  readonly payload: Readonly<Record<string, string | number | boolean>>;
  readonly createdAt: string;
  readonly state: OutboxRecordState;
  readonly attempts: number;
  /** Fixed synthetic backoff contract; no timers are scheduled. */
  readonly nextAttemptDelayMs: number | null;
  /** Short, non-sensitive reason code from a local consumer, if any. */
  readonly lastError: string | null;
}

export const OUTBOX_MAX_ATTEMPTS = 3;
/** Local, reversible backoff schedule in milliseconds. Not an SLA or timer. */
export const LOCAL_OUTBOX_BACKOFF_MS: readonly number[] = [0, 1_000, 5_000];

/** Reversible local default: which membership roles may receive each kind. */
const RECIPIENT_ROLES: Readonly<Record<OutboxEventType, readonly string[]>> = {
  "supplier_suborder.awaiting_supplier": ["owner", "admin", "order_operator"],
  "supplier_suborder.proposed_terms": ["buyer", "owner", "admin"],
  "supplier_suborder.terms_accepted": ["owner", "admin", "order_operator"],
  "supplier_suborder.terms_rejected": ["owner", "admin", "order_operator"],
  "buyer_suborder.awaiting_decision": ["owner", "admin", "buyer"],
  "buyer_suborder.terms_accepted": ["owner", "admin", "buyer", "viewer"],
  "buyer_suborder.terms_rejected": ["owner", "admin", "buyer", "viewer"],
  "supplier_profile.moderation_approved": ["owner", "admin"],
  "supplier_profile.moderation_rejected": ["owner", "admin"],
};

const FORBIDDEN_PAYLOAD_KEYS = [
  "email",
  "phone",
  "address",
  "token",
  "secret",
  "password",
  "inn",
  "bank",
];

export function outboxDedupeKey(
  draft: Pick<OutboxEventDraft, "tenantId" | "eventType" | "objectVersion">,
  recipientUserId: string,
): string {
  return JSON.stringify([
    draft.tenantId,
    draft.eventType,
    draft.objectVersion,
    recipientUserId,
  ]);
}

function validateDraft(draft: OutboxEventDraft): void {
  if (!draft.tenantId?.trim() || !draft.objectId?.trim()) {
    throw validationError("Событие outbox указано неполно.");
  }
  if (!OUTBOX_EVENT_TYPES.includes(draft.eventType)) {
    throw validationError("Неизвестный тип события outbox.");
  }
  if (!Number.isInteger(draft.objectVersion) || draft.objectVersion < 1) {
    throw validationError("Версия объекта outbox должна быть положительным целым.");
  }
  const keys = Object.keys(draft.payload ?? {});
  if (keys.some((key) => FORBIDDEN_PAYLOAD_KEYS.includes(key.toLowerCase()))) {
    throw validationError("Содержимое события outbox содержит закрытое поле.");
  }
}

function assertActingMembership(
  scope: OutboxScope,
  memberships: readonly OutboxMembership[],
): void {
  if (
    !scope?.tenantId?.trim() ||
    !scope?.userId?.trim() ||
    !memberships.some(
      (membership) =>
        membership.tenantId === scope.tenantId && membership.userId === scope.userId,
    )
  ) {
    throw forbiddenError("События доступны только участникам своей организации.");
  }
}

/** Derive recipients from the event tenant's memberships only. */
export function deriveOutboxRecipients(
  draft: OutboxEventDraft,
  memberships: readonly OutboxMembership[],
): readonly OutboxMembership[] {
  validateDraft(draft);
  const allowed = RECIPIENT_ROLES[draft.eventType];
  const seen = new Set<string>();
  const recipients: OutboxMembership[] = [];
  for (const membership of memberships) {
    if (
      membership.tenantId !== draft.tenantId ||
      !allowed.includes(membership.role) ||
      seen.has(membership.userId)
    ) {
      continue;
    }
    seen.add(membership.userId);
    recipients.push(membership);
  }
  return recipients.sort((a, b) => a.userId.localeCompare(b.userId));
}

export interface OutboxPlanInput {
  readonly scope: OutboxScope;
  readonly draft: OutboxEventDraft;
  /** Membership rows visible at the server boundary. */
  readonly memberships: readonly OutboxMembership[];
  readonly nowIso: string;
}

/** Plan one immutable record per derived recipient. Nothing is sent. */
export function planOutboxRecords(input: OutboxPlanInput): readonly OutboxRecord[] {
  assertActingMembership(input.scope, input.memberships);
  if (input.draft.tenantId !== input.scope.tenantId) {
    throw forbiddenError("События доступны только в организации участника.");
  }
  return deriveOutboxRecipients(input.draft, input.memberships).map((recipient) => ({
    dedupeKey: outboxDedupeKey(input.draft, recipient.userId),
    tenantId: input.draft.tenantId,
    eventType: input.draft.eventType,
    objectId: input.draft.objectId,
    objectVersion: input.draft.objectVersion,
    recipientUserId: recipient.userId,
    recipientRole: recipient.role,
    payload: { ...input.draft.payload },
    createdAt: input.nowIso,
    state: "pending",
    attempts: 0,
    nextAttemptDelayMs: 0,
    lastError: null,
  }));
}

/** Append-only enqueue: a repeated dedupe key returns the existing record. */
export function enqueueOutboxRecords(
  existing: readonly OutboxRecord[],
  incoming: readonly OutboxRecord[],
): readonly OutboxRecord[] {
  const byKey = new Map(existing.map((record) => [record.dedupeKey, record]));
  const added = incoming.filter((record) => !byKey.has(record.dedupeKey));
  for (const record of added) byKey.set(record.dedupeKey, record);
  return [...existing, ...added];
}

export type OutboxAttemptResult =
  { readonly ok: true } | { readonly ok: false; readonly reason: string };

/** Pure retry state transition with a bounded number of attempts. */
export function recordOutboxAttempt(
  record: OutboxRecord,
  result: OutboxAttemptResult,
): OutboxRecord {
  if (record.state !== "pending") {
    throw validationError("Повторная обработка завершённой записи outbox невозможна.");
  }
  const attempts = record.attempts + 1;
  if (result.ok) {
    return {
      ...record,
      state: "acknowledged",
      attempts,
      nextAttemptDelayMs: null,
      lastError: null,
    };
  }
  if (!result.reason?.trim()) {
    throw validationError("Причина неудачи outbox должна быть указана.");
  }
  if (attempts >= OUTBOX_MAX_ATTEMPTS) {
    return {
      ...record,
      state: "dead_letter",
      attempts,
      nextAttemptDelayMs: null,
      lastError: result.reason.trim().slice(0, 160),
    };
  }
  return {
    ...record,
    state: "pending",
    attempts,
    nextAttemptDelayMs: LOCAL_OUTBOX_BACKOFF_MS[attempts] ?? 0,
    lastError: result.reason.trim().slice(0, 160),
  };
}

/** Safe local read: a foreign tenant or user sees an empty list, never rows. */
export function listOutboxForScope(
  records: readonly OutboxRecord[],
  scope: OutboxScope,
  memberships: readonly OutboxMembership[],
): readonly OutboxRecord[] {
  if (
    !memberships.some(
      (membership) =>
        membership.tenantId === scope.tenantId && membership.userId === scope.userId,
    )
  ) {
    return [];
  }
  return records.filter(
    (record) =>
      record.tenantId === scope.tenantId && record.recipientUserId === scope.userId,
  );
}

/** Synchronous, in-process fake adapter. No I/O, provider or real delivery. */
export const fakeOutboxAdapter = {
  plan: planOutboxRecords,
  enqueue: enqueueOutboxRecords,
  attempt: recordOutboxAttempt,
  listForScope: listOutboxForScope,
} as const;
