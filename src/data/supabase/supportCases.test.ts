import { createClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it } from "vitest";
import type { Database } from "./database.types";
import {
  SupportCaseError,
  supportCaseErrorMessage,
  supportCasesAdapter,
} from "./supportCases";
import type { WorkspaceClient } from "./workspace";

const caseId = "57000000-0000-4000-8000-000000000001";
const eventId = "58000000-0000-4000-8000-000000000001";
const targetId = "58000000-0000-4000-8000-000000000002";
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
    "http://support-cases.test",
    "local-publishable-key",
    {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
        storageKey: `sb-support-cases-test-${nextKey++}`,
      },
      global: { fetch: fetcher },
    },
  );
  activeClients.push(client);
  return { client, requests };
}

const caseRow = {
  case_id: caseId,
  reference: "SUP-1",
  category: "shortage",
  status: "in_review",
  summary: "Получено 2 из 3 бутылок",
  version: 3,
  created_at: "2026-12-03T08:00:00.000Z",
  updated_at: "2026-12-03T09:00:00.000Z",
};

afterEach(async () => {
  for (const client of activeClients.splice(0)) await client.auth.dispose();
});

describe("support cases adapter", () => {
  it("decodes the allow-listed case projection", async () => {
    const { client, requests } = makeClient([caseRow]);
    const cases = await supportCasesAdapter.list(client);
    expect(requests[0]?.url).toContain("/rpc/list_support_cases");
    expect(cases).toEqual([
      {
        caseId,
        reference: "SUP-1",
        category: "shortage",
        status: "in_review",
        summary: "Получено 2 из 3 бутылок",
        version: 3,
        createdAt: "2026-12-03T08:00:00.000Z",
        updatedAt: "2026-12-03T09:00:00.000Z",
      },
    ]);
  });

  it("decodes the event timeline with role instead of a user id", async () => {
    const { client } = makeClient([
      {
        event_id: eventId,
        event_seq: 2,
        event_type: "compensated",
        status: null,
        reason: "Заметка содержала ошибочную дату",
        corrects_event_id: targetId,
        actor_role: "platform_moderator",
        created_at: "2026-12-03T09:00:00.000Z",
      },
    ]);
    const events = await supportCasesAdapter.listEvents(client, caseId);
    expect(events[0]).toMatchObject({
      eventId,
      eventSeq: 2,
      eventType: "compensated",
      status: null,
      correctsEventId: targetId,
      actorRole: "platform_moderator",
    });
  });

  it("maps a missing case to a typed not_found and a safe message", async () => {
    const { client } = makeClient({ code: "P0002", message: "case not found" }, 404);
    await expect(supportCasesAdapter.get(client, caseId)).rejects.toMatchObject({
      code: "not_found",
    });
    expect(supportCaseErrorMessage(new SupportCaseError("not_found"))).toContain(
      "недоступны",
    );
  });

  it("opens a case with trimmed, bounded input and an idempotency key", async () => {
    const { client, requests } = makeClient(caseId);
    await expect(
      supportCasesAdapter.open(client, {
        reference: "  SUP-2  ",
        category: "delivery",
        summary: "  Курьер приехал позже окна  ",
        reason: "  Наблюдение приёмки  ",
        idempotencyKey: "  case-open-0001  ",
      }),
    ).resolves.toBe(caseId);
    expect(requests[0]?.url).toContain("/rpc/open_support_case");
    expect(requests[0]?.payload).toEqual({
      p_reference: "SUP-2",
      p_category: "delivery",
      p_summary: "Курьер приехал позже окна",
      p_reason: "Наблюдение приёмки",
      p_idempotency_key: "case-open-0001",
    });
  });

  it("rejects a too-short idempotency key before calling the server", async () => {
    const { client, requests } = makeClient(caseId);
    await expect(
      supportCasesAdapter.open(client, {
        reference: "SUP-3",
        category: "shortage",
        summary: "Синтетическое наблюдение",
        reason: "reason",
        idempotencyKey: "short",
      }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(requests).toHaveLength(0);
  });

  it("rejects invalid input before calling the server", async () => {
    const { client, requests } = makeClient(caseId);
    await expect(
      supportCasesAdapter.open(client, {
        reference: "SUP-3",
        category: "shortage",
        summary: "ok",
        reason: "reason",
        idempotencyKey: "case-open-0002",
      }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      supportCasesAdapter.addNote(client, caseId, "   ", 1),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      supportCasesAdapter.changeStatus(client, caseId, "done" as never, "reason", 1),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(requests).toHaveLength(0);
  });

  it("sends the expected version with every mutation", async () => {
    const { client, requests } = makeClient(eventId);
    await supportCasesAdapter.addNote(client, caseId, "Заметка", 3);
    await supportCasesAdapter.changeStatus(client, caseId, "resolved", "Проверено", 4);
    await supportCasesAdapter.compensate(client, caseId, targetId, "Исправление", 5);
    expect(requests.map((request) => request.url.split("/rpc/")[1])).toEqual([
      "add_support_case_note",
      "change_support_case_status",
      "record_support_case_compensation",
    ]);
    expect(requests[0]?.payload).toEqual({
      p_case_id: caseId,
      p_note: "Заметка",
      p_expected_version: 3,
    });
    expect(requests[1]?.payload).toEqual({
      p_case_id: caseId,
      p_status: "resolved",
      p_reason: "Проверено",
      p_expected_version: 4,
    });
    expect(requests[2]?.payload).toEqual({
      p_case_id: caseId,
      p_corrects_event_id: targetId,
      p_reason: "Исправление",
      p_expected_version: 5,
    });
  });

  it("maps a stale version to case_changed and asks for a reload", async () => {
    const { client } = makeClient({ code: "55000", message: "case_changed" }, 409);
    await expect(
      supportCasesAdapter.addNote(client, caseId, "Заметка", 1),
    ).rejects.toMatchObject({ code: "case_changed" });
    expect(supportCaseErrorMessage(new SupportCaseError("case_changed"))).toContain(
      "изменилось",
    );
  });

  it("maps an idempotency conflict to a typed error that keeps the draft", async () => {
    const { client } = makeClient(
      { code: "55000", message: "idempotency_conflict" },
      409,
    );
    await expect(
      supportCasesAdapter.open(client, {
        reference: "SUP-9",
        category: "other",
        summary: "Синтетическое наблюдение",
        reason: "Наблюдение",
        idempotencyKey: "case-open-0009",
      }),
    ).rejects.toMatchObject({ code: "idempotency_conflict" });
    expect(
      supportCaseErrorMessage(new SupportCaseError("idempotency_conflict")),
    ).toContain("Черновик сохранён");
  });

  it("maps an already compensated event to a reloadable transition error", async () => {
    const { client } = makeClient(
      { code: "55000", message: "event_already_compensated" },
      409,
    );
    await expect(
      supportCasesAdapter.compensate(client, caseId, targetId, "Исправление", 3),
    ).rejects.toMatchObject({ code: "invalid_transition" });
  });

  it("maps a denied role to a typed forbidden error", async () => {
    const { client } = makeClient(
      { code: "42501", message: "moderator role required" },
      403,
    );
    await expect(supportCasesAdapter.list(client)).rejects.toMatchObject({
      code: "forbidden",
    });
    expect(supportCaseErrorMessage(new SupportCaseError("forbidden"))).toContain(
      "нет полномочий модератора",
    );
  });

  it("rejects an unknown status instead of guessing", async () => {
    const { client } = makeClient([{ ...caseRow, status: "refunded" }]);
    await expect(supportCasesAdapter.list(client)).rejects.toMatchObject({
      code: "operation_failed",
    });
  });
});
