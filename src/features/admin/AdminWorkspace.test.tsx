// @vitest-environment jsdom
import { createClient } from "@supabase/supabase-js";
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/data/supabase/database.types";
import type { ModerationAdapter } from "@/data/supabase/moderation";
import { WorkspaceError, type WorkspaceSnapshot } from "@/data/supabase/workspace";
import type { AdminOverview, AdminOverviewLoader } from "./adminOverview";
import { AdminWorkspace } from "./AdminWorkspace";

const client = createClient<Database>("http://admin-ui.test", "local-publishable-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const createdAt = "2026-11-30T09:00:00.000Z";
const eventId = "55000000-0000-4000-8000-000000000001";
const overview: AdminOverview = {
  snapshot: {
    organizations: [
      {
        id: "10000000-0000-4000-8000-000000000001",
        name: "Synthetic buyer org",
        organization_type: "buyer",
        created_by: "20000000-0000-4000-8000-000000000001",
        created_at: createdAt,
        role: "viewer",
      },
      {
        id: "10000000-0000-4000-8000-000000000002",
        name: "Synthetic supplier org",
        organization_type: "supplier",
        created_by: "20000000-0000-4000-8000-000000000001",
        created_at: createdAt,
        role: "owner",
      },
    ],
    locations: [],
    supplierProfiles: [],
    offers: [],
    catalog: [],
  } satisfies WorkspaceSnapshot,
  requests: [
    {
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
} {
  const isModerator = vi.fn<ModerationAdapter["isModerator"]>();
  if (verdict instanceof Error) isModerator.mockRejectedValue(verdict);
  else isModerator.mockResolvedValue(verdict);
  return {
    adapter: {
      isModerator,
      listPending: vi.fn<ModerationAdapter["listPending"]>().mockResolvedValue([]),
      decide: vi.fn<ModerationAdapter["decide"]>().mockResolvedValue(eventId),
    },
    isModerator,
  };
}

function makeLoader(result: AdminOverview | Error = overview): AdminOverviewLoader {
  const loader = vi.fn<AdminOverviewLoader>();
  if (result instanceof Error) loader.mockRejectedValue(result);
  else loader.mockResolvedValue(result);
  return loader;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("AdminWorkspace", () => {
  it("stays closed when the trusted RPC denies the role", async () => {
    const { adapter: moderation, isModerator } = makeModeration(false);
    const loader = makeLoader();
    const { container } = render(
      <AdminWorkspace client={client} moderation={moderation} loadOverview={loader} />,
    );

    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
    expect(isModerator).toHaveBeenCalledWith(client);
    expect(loader).not.toHaveBeenCalled();
    expect(screen.queryByText("Synthetic buyer org")).toBeNull();
  });

  it("renders a read-only overview and rechecks the role in the moderation queue", async () => {
    const { adapter: moderation, isModerator } = makeModeration(true);
    const loader = makeLoader();
    render(
      <AdminWorkspace client={client} moderation={moderation} loadOverview={loader} />,
    );

    const admin = await screen.findByRole("region", { name: "Организации и роли" });
    expect(await within(admin).findByText("Synthetic buyer org")).toBeTruthy();
    expect(within(admin).getByText("Наблюдатель")).toBeTruthy();
    expect(within(admin).queryAllByRole("button")).toHaveLength(0);
    expect(within(admin).queryAllByRole("textbox")).toHaveLength(0);
    expect(within(admin).getByText(/только собственные membership-записи/)).toBeTruthy();

    const requests = await screen.findByRole("region", { name: "Запросы и аудит" });
    expect(within(requests).getByText("Synthetic buyer org")).toBeTruthy();
    expect(within(requests).getByText("submitted")).toBeTruthy();
    expect(within(requests).queryAllByRole("button")).toHaveLength(0);
    expect(within(requests).queryAllByRole("textbox")).toHaveLength(0);

    const system = await screen.findByRole("region", { name: "Состояние системы" });
    expect(within(system).queryAllByRole("button")).toHaveLength(0);

    expect(
      await screen.findByRole("region", { name: "Очередь проверки поставщиков" }),
    ).toBeTruthy();
    expect(isModerator).toHaveBeenCalledTimes(2);
  });

  it("shows a safe error and never loads data when the role check fails", async () => {
    const { adapter: moderation } = makeModeration(new Error("secret SQL trace"));
    const loader = makeLoader();
    render(
      <AdminWorkspace client={client} moderation={moderation} loadOverview={loader} />,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(/Не удалось выполнить/);
    expect(screen.queryByText(/secret SQL trace/)).toBeNull();
    expect(loader).not.toHaveBeenCalled();
  });

  it("shows a safe overview error while keeping the moderation queue available", async () => {
    const { adapter: moderation } = makeModeration(true);
    const loader = makeLoader(new WorkspaceError("permission"));
    render(
      <AdminWorkspace client={client} moderation={moderation} loadOverview={loader} />,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "У этой учётной записи нет прав на это действие.",
    );
    expect(screen.queryByText("Synthetic buyer org")).toBeNull();
    expect(
      await screen.findByRole("region", { name: "Очередь проверки поставщиков" }),
    ).toBeTruthy();
  });

  it("hides the moderation queue when its own trusted check fails", async () => {
    const isModerator = vi
      .fn<ModerationAdapter["isModerator"]>()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    const moderation: ModerationAdapter = {
      isModerator,
      listPending: vi.fn<ModerationAdapter["listPending"]>().mockResolvedValue([]),
      decide: vi.fn<ModerationAdapter["decide"]>().mockResolvedValue(eventId),
    };
    render(
      <AdminWorkspace
        client={client}
        moderation={moderation}
        loadOverview={makeLoader()}
      />,
    );

    await screen.findByRole("region", { name: "Организации и роли" });
    await vi.waitFor(() =>
      expect(screen.queryByText("Очередь проверки поставщиков")).toBeNull(),
    );
  });
});
