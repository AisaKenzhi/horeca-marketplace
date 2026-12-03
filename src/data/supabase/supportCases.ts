/**
 * Client adapter for local platform support cases.
 *
 * Authorization, transitions and append-only history are decided by trusted
 * RPCs in the database. This module validates inputs, maps PostgREST errors to
 * typed codes and never grants a role. It cannot issue refunds, payouts or
 * external messages, because no such capability exists on the server boundary.
 */
import {
  isSupportCaseCategory,
  isSupportCaseEventType,
  isSupportCaseStatus,
  type SupportCaseCategory,
  type SupportCaseEventType,
  type SupportCaseStatus,
} from "@/domain/supportCases";
import type { WorkspaceClient } from "./workspace";

export type SupportCaseErrorCode =
  | "forbidden"
  | "not_found"
  | "invalid_input"
  | "case_changed"
  | "idempotency_conflict"
  | "invalid_transition"
  | "operation_failed";

export class SupportCaseError extends Error {
  constructor(readonly code: SupportCaseErrorCode) {
    super(code);
    this.name = "SupportCaseError";
  }
}

export interface SupportCase {
  readonly caseId: string;
  readonly reference: string;
  readonly category: SupportCaseCategory;
  readonly status: SupportCaseStatus;
  readonly summary: string;
  /** Event count; every mutation takes this version and rejects a mismatch. */
  readonly version: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface SupportCaseEvent {
  readonly eventId: string;
  readonly eventSeq: number;
  readonly eventType: SupportCaseEventType;
  readonly status: SupportCaseStatus | null;
  readonly reason: string;
  readonly correctsEventId: string | null;
  readonly actorRole: string;
  readonly createdAt: string;
}

export interface OpenSupportCaseInput {
  readonly reference: string;
  readonly category: SupportCaseCategory;
  readonly summary: string;
  readonly reason: string;
  /**
   * Replaying the same key by the same moderator returns the original case
   * instead of creating a duplicate after an ambiguous retry.
   */
  readonly idempotencyKey: string;
}

export interface SupportCasesAdapter {
  list(client: WorkspaceClient): Promise<readonly SupportCase[]>;
  get(client: WorkspaceClient, caseId: string): Promise<SupportCase>;
  listEvents(
    client: WorkspaceClient,
    caseId: string,
  ): Promise<readonly SupportCaseEvent[]>;
  open(client: WorkspaceClient, input: OpenSupportCaseInput): Promise<string>;
  addNote(
    client: WorkspaceClient,
    caseId: string,
    note: string,
    expectedVersion: number,
  ): Promise<string>;
  changeStatus(
    client: WorkspaceClient,
    caseId: string,
    status: SupportCaseStatus,
    reason: string,
    expectedVersion: number,
  ): Promise<string>;
  compensate(
    client: WorkspaceClient,
    caseId: string,
    correctsEventId: string,
    reason: string,
    expectedVersion: number,
  ): Promise<string>;
}

function errorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) return null;
  return typeof error.code === "string" ? error.code : null;
}

function errorMessage(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("message" in error)) return null;
  return typeof error.message === "string" ? error.message : null;
}

function mapError(error: unknown): SupportCaseError {
  switch (errorCode(error)) {
    case "42501":
      return new SupportCaseError("forbidden");
    case "P0002":
    case "PGRST116":
      return new SupportCaseError("not_found");
    case "23514":
    case "22P02":
      return new SupportCaseError("invalid_input");
    case "23505":
      // Only the one-compensation-per-event unique index reaches this branch.
      return new SupportCaseError("invalid_transition");
    case "55000": {
      const message = errorMessage(error) ?? "";
      if (message === "case_changed") return new SupportCaseError("case_changed");
      if (message === "idempotency_conflict") {
        return new SupportCaseError("idempotency_conflict");
      }
      if (
        message === "case_status_unchanged" ||
        message === "invalid case transition" ||
        message === "event_already_compensated"
      ) {
        return new SupportCaseError("invalid_transition");
      }
      return new SupportCaseError("operation_failed");
    }
    default:
      return new SupportCaseError("operation_failed");
  }
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function isInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function requiredString(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new SupportCaseError("operation_failed");
  }
  return value;
}

function boundedText(value: unknown, min: number, max: number): string {
  const normalized = typeof value === "string" ? value.trim() : "";
  if (normalized.length < min || normalized.length > max) {
    throw new SupportCaseError("invalid_input");
  }
  return normalized;
}

function decodeCase(row: {
  case_id: unknown;
  reference: unknown;
  category: unknown;
  status: unknown;
  summary: unknown;
  version: unknown;
  created_at: unknown;
  updated_at: unknown;
}): SupportCase {
  const category = requiredString(row.category);
  const status = requiredString(row.status);
  if (!isUuid(requiredString(row.case_id)))
    throw new SupportCaseError("operation_failed");
  if (!isSupportCaseCategory(category) || !isSupportCaseStatus(status)) {
    throw new SupportCaseError("operation_failed");
  }
  if (!isInteger(row.version)) throw new SupportCaseError("operation_failed");
  return {
    caseId: row.case_id as string,
    reference: requiredString(row.reference),
    category,
    status,
    summary: requiredString(row.summary),
    version: row.version,
    createdAt: requiredString(row.created_at),
    updatedAt:
      typeof row.updated_at === "string" && row.updated_at.length > 0
        ? row.updated_at
        : requiredString(row.created_at),
  };
}

function decodeEvent(row: {
  event_id: unknown;
  event_seq: unknown;
  event_type: unknown;
  status: unknown;
  reason: unknown;
  corrects_event_id: unknown;
  actor_role: unknown;
  created_at: unknown;
}): SupportCaseEvent {
  const eventType = requiredString(row.event_type);
  if (!isUuid(requiredString(row.event_id)))
    throw new SupportCaseError("operation_failed");
  if (!isSupportCaseEventType(eventType)) throw new SupportCaseError("operation_failed");
  if (!isInteger(row.event_seq)) throw new SupportCaseError("operation_failed");
  const status =
    typeof row.status === "string" && row.status.length > 0 ? row.status : null;
  if (status !== null && !isSupportCaseStatus(status)) {
    throw new SupportCaseError("operation_failed");
  }
  const correctsEventId =
    typeof row.corrects_event_id === "string" && row.corrects_event_id.length > 0
      ? row.corrects_event_id
      : null;
  if (correctsEventId !== null && !isUuid(correctsEventId)) {
    throw new SupportCaseError("operation_failed");
  }
  return {
    eventId: row.event_id as string,
    eventSeq: row.event_seq,
    eventType,
    status,
    reason: requiredString(row.reason),
    correctsEventId,
    actorRole: requiredString(row.actor_role),
    createdAt: requiredString(row.created_at),
  };
}

function requireVersion(value: number): number {
  if (!isInteger(value)) throw new SupportCaseError("invalid_input");
  return value;
}

function returnedId(data: unknown): string {
  if (typeof data !== "string" || !isUuid(data)) {
    throw new SupportCaseError("operation_failed");
  }
  return data;
}

/**
 * Idempotency key for opening one case. The screen keeps it while a submit is
 * in flight so an ambiguous retry replays the original case instead of
 * creating a duplicate.
 */
export function newSupportCaseIdempotencyKey(): string {
  const generator = globalThis.crypto;
  if (generator && typeof generator.randomUUID === "function") {
    return generator.randomUUID();
  }
  let value = "";
  for (let index = 0; index < 4; index += 1) {
    value += Math.random().toString(16).slice(2, 10);
  }
  return value;
}

export function supportCaseErrorMessage(error: unknown): string {
  if (!(error instanceof SupportCaseError)) {
    return "Не удалось выполнить действие. Проверьте подключение и попробуйте позже.";
  }
  switch (error.code) {
    case "forbidden":
      return "У этой учётной записи нет полномочий модератора.";
    case "not_found":
      return "Обращение или запись недоступны. Обновите список.";
    case "invalid_input":
      return "Проверьте поля: ссылка 1–120, описание 3–500, причина 1–2000 символов.";
    case "case_changed":
      return "Обращение изменилось. Данные обновлены — проверьте перед повтором.";
    case "idempotency_conflict":
      return "Этот ключ уже открыл другое обращение. Черновик сохранён — проверьте очередь.";
    case "invalid_transition":
      return "Статус или запись уже изменились. Обновите обращение.";
    case "operation_failed":
      return "Не удалось выполнить действие. Обновите данные и попробуйте позже.";
  }
}

export const supportCasesAdapter: SupportCasesAdapter = {
  async list(client) {
    const { data, error } = await client.rpc("list_support_cases");
    if (error) throw mapError(error);
    if (!data) throw new SupportCaseError("operation_failed");
    return data.map(decodeCase);
  },

  async get(client, caseId) {
    if (!isUuid(caseId)) throw new SupportCaseError("invalid_input");
    const { data, error } = await client.rpc("get_support_case", {
      p_case_id: caseId,
    });
    if (error) throw mapError(error);
    if (!data || data.length === 0) throw new SupportCaseError("not_found");
    return decodeCase(data[0]!);
  },

  async listEvents(client, caseId) {
    if (!isUuid(caseId)) throw new SupportCaseError("invalid_input");
    const { data, error } = await client.rpc("list_support_case_events", {
      p_case_id: caseId,
    });
    if (error) throw mapError(error);
    if (!data) throw new SupportCaseError("operation_failed");
    return data.map(decodeEvent);
  },

  async open(client, input) {
    if (!isSupportCaseCategory(input.category)) {
      throw new SupportCaseError("invalid_input");
    }
    const { data, error } = await client.rpc("open_support_case", {
      p_reference: boundedText(input.reference, 1, 120),
      p_category: input.category,
      p_summary: boundedText(input.summary, 3, 500),
      p_reason: boundedText(input.reason, 1, 2000),
      p_idempotency_key: boundedText(input.idempotencyKey, 8, 120),
    });
    if (error) throw mapError(error);
    return returnedId(data);
  },

  async addNote(client, caseId, note, expectedVersion) {
    if (!isUuid(caseId)) throw new SupportCaseError("invalid_input");
    const { data, error } = await client.rpc("add_support_case_note", {
      p_case_id: caseId,
      p_note: boundedText(note, 1, 2000),
      p_expected_version: requireVersion(expectedVersion),
    });
    if (error) throw mapError(error);
    return returnedId(data);
  },

  async changeStatus(client, caseId, status, reason, expectedVersion) {
    if (!isUuid(caseId) || !isSupportCaseStatus(status)) {
      throw new SupportCaseError("invalid_input");
    }
    const { data, error } = await client.rpc("change_support_case_status", {
      p_case_id: caseId,
      p_status: status,
      p_reason: boundedText(reason, 1, 2000),
      p_expected_version: requireVersion(expectedVersion),
    });
    if (error) throw mapError(error);
    return returnedId(data);
  },

  async compensate(client, caseId, correctsEventId, reason, expectedVersion) {
    if (!isUuid(caseId) || !isUuid(correctsEventId)) {
      throw new SupportCaseError("invalid_input");
    }
    const { data, error } = await client.rpc("record_support_case_compensation", {
      p_case_id: caseId,
      p_corrects_event_id: correctsEventId,
      p_reason: boundedText(reason, 1, 2000),
      p_expected_version: requireVersion(expectedVersion),
    });
    if (error) throw mapError(error);
    return returnedId(data);
  },
};
