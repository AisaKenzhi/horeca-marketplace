// @vitest-environment jsdom
import { createClient } from "@supabase/supabase-js";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppProvider } from "@/app/store";
import type { Database } from "@/data/supabase/database.types";
import {
  SupportCaseError,
  type SupportCase,
  type SupportCaseEvent,
  type SupportCasesAdapter,
} from "@/data/supabase/supportCases";
import { AdminCaseDetail } from "./AdminCaseDetail";
import { AdminCasesPage } from "./AdminCasesPage";

const client = createClient<Database>(
  "http://support-cases-ui.test",
  "local-publishable-key",
  {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  },
);

const caseId = "57000000-0000-4000-8000-000000000001";
const openedEventId = "58000000-0000-4000-8000-000000000001";
const noteEventId = "58000000-0000-4000-8000-000000000002";
const compensationEventId = "58000000-0000-4000-8000-000000000003";
const createdAt = "2026-12-03T08:00:00.000Z";

const supportCase: SupportCase = {
  caseId,
  reference: "SUP-1",
  category: "shortage",
  status: "in_review",
  summary: "Получено 2 из 3 бутылок масла",
  version: 3,
  createdAt,
  updatedAt: "2026-12-03T09:00:00.000Z",
};

const events: readonly SupportCaseEvent[] = [
  {
    eventId: openedEventId,
    eventSeq: 1,
    eventType: "opened",
    status: "open",
    reason: "Наблюдение приёмки",
    correctsEventId: null,
    actorRole: "platform_moderator",
    createdAt,
  },
  {
    eventId: noteEventId,
    eventSeq: 2,
    eventType: "note_added",
    status: null,
    reason: "Связались с покупателем",
    correctsEventId: null,
    actorRole: "platform_moderator",
    createdAt,
  },
  {
    eventId: compensationEventId,
    eventSeq: 3,
    eventType: "compensated",
    status: null,
    reason: "Ссылка была указана неверно",
    correctsEventId: openedEventId,
    actorRole: "platform_moderator",
    createdAt,
  },
];

function makeAdapter(overrides: Partial<SupportCasesAdapter> = {}): SupportCasesAdapter {
  return {
    list: vi.fn().mockResolvedValue([]),
    get: vi.fn().mockResolvedValue(supportCase),
    listEvents: vi.fn().mockResolvedValue(events),
    open: vi.fn().mockResolvedValue(caseId),
    addNote: vi.fn().mockResolvedValue(noteEventId),
    changeStatus: vi.fn().mockResolvedValue(noteEventId),
    compensate: vi.fn().mockResolvedValue(compensationEventId),
    ...overrides,
  };
}

function renderAt(path: string, adapter: SupportCasesAdapter): ReturnType<typeof render> {
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="/admin/cases/:caseId"
            element={<AdminCaseDetail client={client} adapter={adapter} />}
          />
          <Route
            path="/admin/cases"
            element={<AdminCasesPage client={client} adapter={adapter} />}
          />
        </Routes>
      </MemoryRouter>
    </AppProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("admin support case queue", () => {
  it("lists only the allow-listed case fields and links to the review", async () => {
    const adapter = makeAdapter({ list: vi.fn().mockResolvedValue([supportCase]) });
    renderAt("/admin/cases", adapter);

    expect(await screen.findByText("SUP-1")).toBeVisible();
    expect(screen.getByRole("cell", { name: "Недостача" })).toBeVisible();
    expect(screen.getByRole("cell", { name: "В работе" })).toBeVisible();
    expect(screen.getByText("Получено 2 из 3 бутылок масла")).toBeVisible();
    expect(screen.getByRole("link", { name: "Разобрать" })).toHaveAttribute(
      "href",
      `/admin/cases/${caseId}`,
    );
  });

  it("opens a case only when the reason and description are present", async () => {
    const user = userEvent.setup();
    const list = vi.fn().mockResolvedValue([]);
    const open = vi.fn<SupportCasesAdapter["open"]>().mockResolvedValue(caseId);
    renderAt("/admin/cases", makeAdapter({ list, open }));

    await screen.findByText(/^Обращений нет\./);
    const submit = screen.getByRole("button", { name: "Открыть обращение" });
    await user.type(
      screen.getByRole("textbox", { name: "Ссылка на закупку или приёмку" }),
      "DEMO-CASE-01",
    );
    await user.type(screen.getByRole("textbox", { name: "Короткое описание" }), "ok");
    expect(submit).toBeDisabled();
    await user.type(
      screen.getByRole("textbox", { name: "Короткое описание" }),
      " — недостача",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Причина открытия" }),
      "Нужен ручной разбор",
    );
    expect(submit).toBeEnabled();
    await user.click(submit);

    expect(open).toHaveBeenCalledTimes(1);
    const sent = open.mock.calls[0]![1];
    expect(sent).toMatchObject({
      reference: "DEMO-CASE-01",
      category: "shortage",
      summary: "ok — недостача",
      reason: "Нужен ручной разбор",
    });
    expect(typeof sent.idempotencyKey).toBe("string");
    expect(sent.idempotencyKey.length).toBeGreaterThanOrEqual(8);
    expect(await screen.findByText(/Обращение открыто/)).toBeVisible();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("keeps the idempotency key when an open attempt fails so a retry replays", async () => {
    const user = userEvent.setup();
    const open = vi
      .fn<SupportCasesAdapter["open"]>()
      .mockResolvedValue(caseId)
      .mockRejectedValueOnce(new SupportCaseError("operation_failed"));
    renderAt("/admin/cases", makeAdapter({ open }));

    await screen.findByText(/^Обращений нет\./);
    await user.type(
      screen.getByRole("textbox", { name: "Ссылка на закупку или приёмку" }),
      "DEMO-CASE-02",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Короткое описание" }),
      "Синтетическое наблюдение",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Причина открытия" }),
      "Нужен ручной разбор",
    );
    await user.click(screen.getByRole("button", { name: "Открыть обращение" }));
    expect(await screen.findByText(/Не удалось выполнить действие/)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Открыть обращение" }));

    expect(open).toHaveBeenCalledTimes(2);
    expect(open.mock.calls[0]![1].idempotencyKey).toBe(
      open.mock.calls[1]![1].idempotencyKey,
    );
    expect(await screen.findByText(/Обращение открыто/)).toBeVisible();
  });

  it("preserves the draft and rotates the key on an idempotency conflict", async () => {
    const user = userEvent.setup();
    const open = vi
      .fn<SupportCasesAdapter["open"]>()
      .mockResolvedValue(caseId)
      .mockRejectedValueOnce(new SupportCaseError("idempotency_conflict"));
    const list = vi.fn().mockResolvedValue([]);
    renderAt("/admin/cases", makeAdapter({ open, list }));

    await screen.findByText(/^Обращений нет\./);
    const submit = screen.getByRole("button", { name: "Открыть обращение" });
    await user.type(
      screen.getByRole("textbox", { name: "Ссылка на закупку или приёмку" }),
      "DEMO-CASE-03",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Короткое описание" }),
      "Синтетическое наблюдение",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Причина открытия" }),
      "Нужен ручной разбор",
    );
    await user.click(submit);

    expect(await screen.findByText(/уже открыл другое обращение/)).toBeVisible();
    // The moderator's draft is not lost on a conflict.
    expect(
      screen.getByRole("textbox", { name: "Ссылка на закупку или приёмку" }),
    ).toHaveValue("DEMO-CASE-03");
    expect(list).toHaveBeenCalledTimes(2);

    // An explicit resubmit uses a fresh key and opens the corrected case.
    await user.click(submit);
    expect(open).toHaveBeenCalledTimes(2);
    expect(open.mock.calls[0]![1].idempotencyKey).not.toBe(
      open.mock.calls[1]![1].idempotencyKey,
    );
    expect(await screen.findByText(/Обращение открыто/)).toBeVisible();
  });

  it("shows a safe message when the moderator role is denied", async () => {
    const adapter = makeAdapter({
      list: vi.fn().mockRejectedValue(new SupportCaseError("forbidden")),
    });
    renderAt("/admin/cases", adapter);
    expect(await screen.findByText(/нет полномочий модератора/)).toBeVisible();
  });
});

describe("admin support case review", () => {
  it("renders the context and the append-only timeline with the corrected event", async () => {
    renderAt(`/admin/cases/${caseId}`, makeAdapter());

    expect(
      await screen.findByRole("heading", { name: "Обращение · SUP-1" }),
    ).toBeVisible();
    expect(screen.getByText("В работе")).toBeVisible();
    expect(screen.getByText("Наблюдение приёмки")).toBeVisible();
    expect(screen.getByText("Связались с покупателем")).toBeVisible();
    expect(screen.getByText("Исправление к событию №1")).toBeVisible();
    expect(screen.getByText(/Версия записи 3/)).toBeVisible();
  });

  it("adds an internal note with the current version", async () => {
    const user = userEvent.setup();
    const addNote = vi.fn().mockResolvedValue(noteEventId);
    const listEvents = vi.fn().mockResolvedValue(events);
    renderAt(`/admin/cases/${caseId}`, makeAdapter({ addNote, listEvents }));

    await user.type(
      await screen.findByRole("textbox", { name: "Заметка" }),
      "Проверили накладную",
    );
    await user.click(screen.getByRole("button", { name: "Добавить заметку" }));

    expect(addNote).toHaveBeenCalledWith(client, caseId, "Проверили накладную", 3);
    expect(await screen.findByText(/Заметка добавлена/)).toBeVisible();
    expect(listEvents).toHaveBeenCalledTimes(2);
  });

  it("changes only to a status the server allows and requires a reason", async () => {
    const user = userEvent.setup();
    const changeStatus = vi.fn().mockResolvedValue(noteEventId);
    renderAt(`/admin/cases/${caseId}`, makeAdapter({ changeStatus }));

    const status = await screen.findByRole("combobox", { name: "Новый статус" });
    const options = Array.from((status as HTMLSelectElement).options).map(
      (option) => option.value,
    );
    expect(options).toEqual(["resolved", "cancelled"]);

    await user.selectOptions(status, "resolved");
    const submit = screen.getByRole("button", { name: "Изменить статус" });
    expect(submit).toBeDisabled();
    await user.type(
      screen.getByRole("textbox", { name: "Причина изменения" }),
      "Покупатель подтвердил расхождение",
    );
    expect(submit).toBeEnabled();
    await user.click(submit);

    expect(changeStatus).toHaveBeenCalledWith(
      client,
      caseId,
      "resolved",
      "Покупатель подтвердил расхождение",
      3,
    );
    expect(await screen.findByText(/Статус изменён новой записью/)).toBeVisible();
  });

  it("offers compensation only for events that were not corrected yet", async () => {
    const user = userEvent.setup();
    const compensate = vi.fn().mockResolvedValue(compensationEventId);
    renderAt(`/admin/cases/${caseId}`, makeAdapter({ compensate }));

    const target = await screen.findByRole("combobox", {
      name: "Какое событие исправляем",
    });
    const values = Array.from((target as HTMLSelectElement).options).map(
      (option) => option.value,
    );
    // The opening event is already corrected; the note and the compensation
    // itself remain correctable.
    expect(values).toEqual(["", noteEventId, compensationEventId]);

    await user.selectOptions(target, noteEventId);
    await user.type(
      screen.getByRole("textbox", { name: "Причина исправления" }),
      "Заметка содержала ошибочную дату",
    );
    await user.click(screen.getByRole("button", { name: "Записать компенсацию" }));

    expect(compensate).toHaveBeenCalledWith(
      client,
      caseId,
      noteEventId,
      "Заметка содержала ошибочную дату",
      3,
    );
    expect(await screen.findByText(/Компенсирующая запись добавлена/)).toBeVisible();
  });

  it("reloads and keeps a safe warning when the case changed concurrently", async () => {
    const user = userEvent.setup();
    const get = vi.fn().mockResolvedValue(supportCase);
    const addNote = vi.fn().mockRejectedValue(new SupportCaseError("case_changed"));
    renderAt(`/admin/cases/${caseId}`, makeAdapter({ get, addNote }));

    await user.type(
      await screen.findByRole("textbox", { name: "Заметка" }),
      "Поздняя заметка",
    );
    await user.click(screen.getByRole("button", { name: "Добавить заметку" }));

    expect(await screen.findByText(/Обращение изменилось/)).toBeVisible();
    expect(await screen.findByText("Поздняя заметка")).toBeVisible();
  });

  it("renders a safe unavailable screen for a foreign or missing case", async () => {
    const adapter = makeAdapter({
      get: vi.fn().mockRejectedValue(new SupportCaseError("not_found")),
      listEvents: vi.fn().mockRejectedValue(new SupportCaseError("not_found")),
    });
    renderAt(`/admin/cases/${caseId}`, adapter);

    expect(
      await screen.findByRole("heading", { name: "Обращение недоступно" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Все обращения" })).toHaveAttribute(
      "href",
      "/admin/cases",
    );
  });
});
