// @vitest-environment jsdom
import { createClient } from "@supabase/supabase-js";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppProvider } from "@/app/store";
import type { Database } from "@/data/supabase/database.types";
import {
  ModerationError,
  type ModerationAdapter,
  type PendingSupplierProfile,
} from "@/data/supabase/moderation";
import type { SupportCase, SupportCasesAdapter } from "@/data/supabase/supportCases";
import { WorkspaceError, type WorkspaceSnapshot } from "@/data/supabase/workspace";
import type { AdminOverview, AdminOverviewLoader } from "./adminOverview";
import { AdminWorkspace } from "./AdminWorkspace";

const client = createClient<Database>("http://admin-ui.test", "local-publishable-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const nowIso = "2026-12-02T12:00:00.000Z";
const createdAt = "2026-11-29T09:00:00.000Z";
const eventId = "55000000-0000-4000-8000-000000000001";
const buyerOrgId = "10000000-0000-4000-8000-000000000001";
const supplierOrgId = "10000000-0000-4000-8000-000000000002";
const pendingOrgId = "10000000-0000-4000-8000-000000000003";
const requestId = "30000000-0000-4000-8000-000000000001";

const pendingProfile: PendingSupplierProfile = {
  organizationId: pendingOrgId,
  displayName: "Synthetic pending supplier",
  verificationStatus: "pending",
  submissionId: "56000000-0000-4000-8000-000000000001",
  createdAt,
};

const overview: AdminOverview = {
  snapshot: {
    organizations: [
      {
        id: buyerOrgId,
        name: "Synthetic buyer org",
        organization_type: "buyer",
        created_by: "20000000-0000-4000-8000-000000000001",
        created_at: createdAt,
        archived_at: null,
        archive_reason: null,
        role: "viewer",
      },
      {
        id: supplierOrgId,
        name: "Synthetic supplier org",
        organization_type: "supplier",
        created_by: "20000000-0000-4000-8000-000000000001",
        created_at: createdAt,
        archived_at: null,
        archive_reason: null,
        role: "owner",
      },
      {
        id: pendingOrgId,
        name: "Synthetic pending supplier",
        organization_type: "supplier",
        created_by: "20000000-0000-4000-8000-000000000001",
        created_at: createdAt,
        archived_at: null,
        archive_reason: null,
        role: "owner",
      },
    ],
    locations: [],
    supplierProfiles: [
      {
        organization_id: supplierOrgId,
        display_name: "Synthetic supplier org",
        verification_status: "approved",
        created_at: createdAt,
      },
      {
        organization_id: pendingOrgId,
        display_name: "Synthetic pending supplier",
        verification_status: "pending",
        created_at: createdAt,
      },
    ],
    offers: [
      {
        id: "40000000-0000-4000-8000-000000000001",
        supplier_organization_id: supplierOrgId,
        product_id: null,
        supplier_sku: "DEMO-SKU-1",
        title: "Синтетический рис",
        category: "Бакалея",
        sell_unit_label: "мешок 5 кг",
        units_per_sell_unit: 1,
        pack_amount: 5,
        pack_base_unit: "kg",
        price_amount: 4200,
        currency: "KZT",
        moq: 1,
        order_step: 1,
        availability: "in_stock",
        price_valid_until: null,
        is_published: false,
        price_observed_at: createdAt,
        availability_observed_at: createdAt,
        version: 3,
        created_at: createdAt,
        updated_at: createdAt,
      },
    ],
    catalog: [],
  } satisfies WorkspaceSnapshot,
  requests: [
    {
      id: requestId,
      organizationName: "Synthetic buyer org",
      submittedAt: createdAt,
      status: "submitted",
      lineCount: 3,
    },
  ],
  requestsPartial: false,
};

function makeModeration(verdict: boolean | Error = true): {
  adapter: ModerationAdapter;
  isModerator: ReturnType<typeof vi.fn<ModerationAdapter["isModerator"]>>;
  listPending: ReturnType<typeof vi.fn<ModerationAdapter["listPending"]>>;
  decide: ReturnType<typeof vi.fn<ModerationAdapter["decide"]>>;
} {
  const isModerator = vi.fn<ModerationAdapter["isModerator"]>();
  if (verdict instanceof Error) isModerator.mockRejectedValue(verdict);
  else isModerator.mockResolvedValue(verdict);
  const listPending = vi
    .fn<ModerationAdapter["listPending"]>()
    .mockResolvedValue([pendingProfile]);
  const decide = vi.fn<ModerationAdapter["decide"]>().mockResolvedValue(eventId);
  return {
    adapter: { isModerator, listPending, decide },
    isModerator,
    listPending,
    decide,
  };
}

function makeLoader(result: AdminOverview | Error = overview): AdminOverviewLoader {
  const loader = vi.fn<AdminOverviewLoader>();
  if (result instanceof Error) loader.mockRejectedValue(result);
  else loader.mockResolvedValue(result);
  return loader;
}

function makeCases(rows: readonly SupportCase[] = []): SupportCasesAdapter {
  return {
    list: vi.fn().mockResolvedValue(rows),
    get: vi.fn().mockRejectedValue(new Error("not stubbed")),
    listEvents: vi.fn().mockRejectedValue(new Error("not stubbed")),
    open: vi.fn().mockResolvedValue("57000000-0000-4000-8000-000000000001"),
    addNote: vi.fn().mockResolvedValue("58000000-0000-4000-8000-000000000001"),
    changeStatus: vi.fn().mockResolvedValue("58000000-0000-4000-8000-000000000002"),
    compensate: vi.fn().mockResolvedValue("58000000-0000-4000-8000-000000000003"),
  };
}

function renderAdmin(
  props: {
    moderation?: ModerationAdapter;
    cases?: SupportCasesAdapter;
    loadOverview?: AdminOverviewLoader;
  } = {},
  path = "/admin",
): ReturnType<typeof render> {
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="/admin/*"
            element={
              <AdminWorkspace
                client={client}
                moderation={props.moderation ?? makeModeration().adapter}
                cases={props.cases ?? makeCases()}
                loadOverview={props.loadOverview ?? makeLoader()}
                nowIso={nowIso}
              />
            }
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

describe("AdminWorkspace gate", () => {
  it("shows a safe denied state when the trusted RPC denies the role", async () => {
    const { adapter, isModerator } = makeModeration(false);
    const loader = makeLoader();
    renderAdmin({ moderation: adapter, loadOverview: loader });

    expect(await screen.findByText(/Доступ к панели платформы ограничен/)).toBeVisible();
    expect(isModerator).toHaveBeenCalledWith(client);
    expect(loader).not.toHaveBeenCalled();
    expect(screen.queryByText("Synthetic buyer org")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows a safe error and never loads data when the role check fails", async () => {
    const { adapter } = makeModeration(new Error("secret SQL trace"));
    const loader = makeLoader();
    renderAdmin({ moderation: adapter, loadOverview: loader });

    expect(await screen.findByRole("alert")).toHaveTextContent(/Не удалось выполнить/);
    expect(screen.queryByText(/secret SQL trace/)).toBeNull();
    expect(loader).not.toHaveBeenCalled();
  });

  it("keeps the moderation queue available when the overview fails", async () => {
    const { adapter } = makeModeration(true);
    const loader = makeLoader(new WorkspaceError("permission"));
    renderAdmin({ moderation: adapter, loadOverview: loader });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "У этой учётной записи нет прав на это действие.",
    );
    expect(
      await screen.findByRole("region", { name: "Очередь проверки поставщиков" }),
    ).toBeTruthy();
  });
});

describe("Admin overview", () => {
  it("renders queues, counts and recent visible requests as read-only data", async () => {
    const { adapter, isModerator } = makeModeration(true);
    renderAdmin({ moderation: adapter });

    expect(
      await screen.findByRole("heading", { name: "Платформа под контролем" }),
    ).toBeVisible();
    const summary = await screen.findByRole("group", { name: "Сводка платформы" });
    expect(within(summary).getByText("Проверка поставщиков")).toBeVisible();
    expect(within(summary).getByText("Внешние операции")).toBeVisible();

    const queue = await screen.findByRole("region", {
      name: "Очередь проверки поставщиков",
    });
    expect(within(queue).getByText("Synthetic pending supplier")).toBeVisible();
    expect(within(queue).getByRole("link", { name: "Проверить" })).toHaveAttribute(
      "href",
      `/admin/moderation/${pendingOrgId}`,
    );
    expect(within(queue).queryAllByRole("textbox")).toHaveLength(0);

    expect(
      screen.getByRole("heading", { name: "Последние видимые заявки" }),
    ).toBeVisible();
    expect(screen.getByText("Synthetic buyer org")).toBeVisible();
    // Gate check plus the independent queue check.
    expect(isModerator).toHaveBeenCalledTimes(2);
  });
});

describe("Admin read-only sections", () => {
  it("lists RLS-visible organizations with honest actions and a local filter", async () => {
    const user = userEvent.setup();
    renderAdmin({}, "/admin/organizations");

    const table = await screen.findByRole("region", { name: "Организации и доступ" });
    expect(within(table).getByText("Synthetic buyer org")).toBeVisible();
    expect(within(table).getByText("Synthetic supplier org")).toBeVisible();
    expect(within(table).getByText("На рассмотрении")).toBeVisible();
    expect(within(table).getByText("Наблюдатель")).toBeVisible();
    expect(within(table).getByRole("link", { name: "Проверить" })).toHaveAttribute(
      "href",
      `/admin/moderation/${pendingOrgId}`,
    );

    const disabled = within(table).getAllByRole("button", {
      name: "Нет экрана этой записи",
    });
    expect(disabled).toHaveLength(2);
    for (const button of disabled) {
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription(/не подключён/);
    }

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Тип организации" }),
      "supplier",
    );
    expect(within(table).queryByText("Synthetic buyer org")).toBeNull();
    expect(within(table).getByText("Synthetic supplier org")).toBeVisible();
  });

  it("separates publication, price freshness and availability freshness", async () => {
    renderAdmin({}, "/admin/catalog");

    const table = await screen.findByRole("region", {
      name: "Предложения на проверке",
    });
    expect(within(table).getByText("Синтетический рис")).toBeVisible();
    expect(within(table).getByText("Черновик")).toBeVisible();
    expect(within(table).getByText(/Цена устарела — нужно подтвердить/)).toBeVisible();
    expect(within(table).getByText(/Требует проверки: было «В наличии»/)).toBeVisible();

    const disabled = within(table).getByRole("button", {
      name: "Запросить исправление",
    });
    expect(disabled).toBeDisabled();
    expect(disabled).toHaveAccessibleDescription(/только просмотр/);
    expect(within(table).queryAllByRole("spinbutton")).toHaveLength(0);
    expect(within(table).queryAllByRole("textbox")).toHaveLength(0);
  });

  it("shows requests as requests without intercepting the buyer decision", async () => {
    renderAdmin({}, "/admin/requests");

    const table = await screen.findByRole("region", { name: "Видимые заявки" });
    expect(within(table).getByText("Synthetic buyer org")).toBeVisible();
    expect(within(table).getByText("Отправлена (демо)")).toBeVisible();
    expect(within(table).getByText("3")).toBeVisible();
    expect(within(table).queryAllByRole("link")).toHaveLength(0);
    expect(
      within(table).getByRole("button", { name: "Сводка не подключена" }),
    ).toBeDisabled();
    expect(screen.getByText(/не перехватывает решение покупателя/)).toBeVisible();
  });

  it("shows an honest empty case queue and a reason-gated open action", async () => {
    renderAdmin({}, "/admin/cases");

    expect(await screen.findByRole("heading", { name: "Обращения" })).toBeVisible();
    expect(await screen.findByText(/^Обращений нет\./)).toBeVisible();
    expect(screen.getByText(/история не редактируется/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Открыть обращение" })).toBeDisabled();
  });

  it("shows operational gates without any production toggle", async () => {
    renderAdmin({}, "/admin/gates");

    const table = await screen.findByRole("region", {
      name: "Операционные допуски платформы",
    });
    expect(within(table).getByText("Платежи")).toBeVisible();
    expect(within(table).getByText("Не подключены")).toBeVisible();
    expect(within(table).getByText("Доставка")).toBeVisible();
    expect(within(table).queryAllByRole("checkbox")).toHaveLength(0);
    expect(within(table).queryAllByRole("switch")).toHaveLength(0);
    expect(within(table).queryAllByRole("button")).toHaveLength(0);
  });
});

describe("Admin moderation decision", () => {
  it("requires a reason and records an approval through the trusted adapter", async () => {
    const user = userEvent.setup();
    const { adapter, decide } = makeModeration(true);
    renderAdmin({ moderation: adapter }, `/admin/moderation/${pendingOrgId}`);

    expect(
      await screen.findByRole("heading", {
        name: "Проверка · Synthetic pending supplier",
      }),
    ).toBeVisible();
    const approve = screen.getByRole("button", { name: "Одобрить" });
    expect(approve).toBeDisabled();

    await user.type(
      screen.getByRole("textbox", { name: "Причина решения" }),
      "Синтетическая проверка профиля",
    );
    expect(approve).toBeEnabled();
    await user.click(approve);

    expect(decide).toHaveBeenCalledWith(
      client,
      pendingOrgId,
      "approve",
      "Синтетическая проверка профиля",
      pendingProfile.submissionId,
    );
    expect(await screen.findByText(/Профиль одобрен: решение записано/)).toBeVisible();
    expect(screen.getByText(/событие 00000001/)).toBeVisible();
  });

  it("keeps the receipt after the reviewed application leaves the queue", async () => {
    const user = userEvent.setup();
    const { adapter, listPending } = makeModeration(true);
    // The decided profile is no longer pending, so the reload returns nothing.
    listPending.mockResolvedValueOnce([pendingProfile]).mockResolvedValue([]);
    renderAdmin({ moderation: adapter }, `/admin/moderation/${pendingOrgId}`);

    await user.type(
      await screen.findByRole("textbox", { name: "Причина решения" }),
      "Синтетическое одобрение",
    );
    await user.click(screen.getByRole("button", { name: "Одобрить" }));

    expect(await screen.findByText(/Профиль одобрен: решение записано/)).toBeVisible();
    await vi.waitFor(() => expect(listPending).toHaveBeenCalledTimes(2));
    expect(screen.getByText(/событие 00000001/)).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Профиль недоступен" }),
    ).not.toBeInTheDocument();
  });

  it("clears the old reason and keeps the warning when the application changes", async () => {
    const user = userEvent.setup();
    const { adapter, listPending, decide } = makeModeration(true);
    const replacement: PendingSupplierProfile = {
      ...pendingProfile,
      submissionId: "56000000-0000-4000-8000-000000000002",
      displayName: "Synthetic pending supplier renamed",
    };
    listPending.mockResolvedValueOnce([pendingProfile]).mockResolvedValue([replacement]);
    decide
      .mockRejectedValueOnce(new ModerationError("stale_application"))
      .mockResolvedValue(eventId);
    renderAdmin({ moderation: adapter }, `/admin/moderation/${pendingOrgId}`);

    const reason = await screen.findByRole("textbox", { name: "Причина решения" });
    await user.type(reason, "Причина для старой заявки");
    await user.click(screen.getByRole("button", { name: "Одобрить" }));

    expect(await screen.findByText(/Поставщик отправил новую заявку/)).toBeVisible();
    await screen.findByRole("heading", {
      name: "Проверка · Synthetic pending supplier renamed",
    });
    expect(screen.getByRole("textbox", { name: "Причина решения" })).toHaveValue("");
    expect(screen.getByRole("button", { name: "Одобрить" })).toBeDisabled();
    expect(decide).toHaveBeenCalledTimes(1);
  });

  it("shows the unimplemented request-more action disabled with its reason", async () => {
    const { adapter } = makeModeration(true);
    renderAdmin({ moderation: adapter }, `/admin/moderation/${pendingOrgId}`);

    const requestMore = await screen.findByRole("button", {
      name: "Запросить сведения",
    });
    expect(requestMore).toBeDisabled();
    expect(requestMore).toHaveAccessibleDescription(/не подключён/);
  });

  it("renders the same safe not-found for an unknown or foreign profile id", async () => {
    const { adapter } = makeModeration(true);
    renderAdmin(
      { moderation: adapter },
      "/admin/moderation/00000000-0000-4000-8000-00000000dead",
    );

    expect(
      await screen.findByText("Профиль недоступен или уже рассмотрен."),
    ).toBeVisible();
    expect(screen.queryByText("Synthetic pending supplier")).toBeNull();
  });
});
