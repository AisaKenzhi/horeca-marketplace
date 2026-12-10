// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceError, type WorkspaceClient } from "@/data/supabase/workspace";
import { PrivacyPanel, type PrivacyPanelOrganization } from "./PrivacyPanel";

vi.mock("@/data/supabase/workspace", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/data/supabase/workspace")>();
  return {
    ...actual,
    archiveOrganization: vi.fn(),
    closeMyAccount: vi.fn(),
    exportMyData: vi.fn(),
    listOrganizationMembers: vi.fn(),
    loadPrivacyStatus: vi.fn(),
    recordDataNoticeDecision: vi.fn(),
    transferOrganizationOwnership: vi.fn(),
  };
});

import {
  archiveOrganization,
  closeMyAccount,
  exportMyData,
  listOrganizationMembers,
  loadPrivacyStatus,
  recordDataNoticeDecision,
  transferOrganizationOwnership,
} from "@/data/supabase/workspace";

const client = {} as WorkspaceClient;
const userId = "user-1";
const organization: PrivacyPanelOrganization = {
  id: "org-1",
  name: "Synthetic organization",
  role: "owner",
  archivedAt: null,
};

function renderPanel(org: PrivacyPanelOrganization | null = organization) {
  return render(
    <PrivacyPanel
      client={client}
      userId={userId}
      email="owner@example.test"
      organization={org}
    />,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(loadPrivacyStatus).mockResolvedValue(null);
  vi.mocked(listOrganizationMembers).mockResolvedValue([]);
  vi.mocked(recordDataNoticeDecision).mockResolvedValue();
  vi.mocked(exportMyData).mockResolvedValue({ export_version: "2026-12-02" });
  vi.mocked(closeMyAccount).mockResolvedValue({
    mode: "pseudonymized",
    archivedOrganizationIds: ["org-1"],
    anonymizedOrganizationIds: ["org-1"],
  });
  vi.mocked(transferOrganizationOwnership).mockResolvedValue();
  vi.mocked(archiveOrganization).mockResolvedValue();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("PrivacyPanel", () => {
  it("shows the data notice and the missing acknowledgement state", async () => {
    renderPanel();

    expect(
      await screen.findByRole("heading", { name: "Данные и конфиденциальность" }),
    ).toBeVisible();
    expect(screen.getByText(/Уведомление ещё не подтверждено\./)).toBeVisible();
    expect(
      screen.getByText(/Необязательное согласие на контакт: выключено/),
    ).toBeVisible();
    expect(loadPrivacyStatus).toHaveBeenCalledWith(client);
  });

  it("requires an explicit acknowledgement before saving the decision", async () => {
    const user = userEvent.setup();
    renderPanel();

    const save = await screen.findByRole("button", { name: "Сохранить решение" });
    expect(save).toBeDisabled();
    await user.click(screen.getByLabelText(/Согласен\(на\) на необязательный контакт/));
    expect(save).toBeDisabled();

    await user.click(screen.getByLabelText(/Я прочитал\(а\) уведомление/));
    await user.click(save);

    await waitFor(() =>
      expect(recordDataNoticeDecision).toHaveBeenCalledWith(client, true, true),
    );
    expect(await screen.findByText(/Решение по уведомлению сохранено/)).toBeVisible();
  });

  it("reflects a previously saved opt-out decision and lets consent be revoked", async () => {
    vi.mocked(loadPrivacyStatus).mockResolvedValue({
      noticeVersion: "2026-12-02",
      noticeAcknowledged: true,
      optionalContactConsent: true,
      decidedAt: "2026-12-02T10:00:00.000Z",
      closed: false,
      deletionMode: null,
    });
    const user = userEvent.setup();
    renderPanel();

    await screen.findByText(/Уведомление подтверждено/);
    expect(screen.getByLabelText(/Я прочитал\(а\) уведомление/)).toBeChecked();
    expect(
      screen.getByLabelText(/Согласен\(на\) на необязательный контакт/),
    ).toBeChecked();

    await user.click(screen.getByLabelText(/Согласен\(на\) на необязательный контакт/));
    await user.click(screen.getByRole("button", { name: "Сохранить решение" }));

    await waitFor(() =>
      expect(recordDataNoticeDecision).toHaveBeenCalledWith(client, true, false),
    );
  });

  it("exports the caller data and shows the JSON in the page", async () => {
    vi.mocked(exportMyData).mockResolvedValue({
      export_version: "2026-12-02",
      user: { email: "owner@example.test" },
    });
    const user = userEvent.setup();
    renderPanel();

    await user.click(
      await screen.findByRole("button", { name: "Экспортировать мои данные (JSON)" }),
    );

    await waitFor(() => expect(exportMyData).toHaveBeenCalledWith(client));
    expect(await screen.findByText(/"export_version"/)).toBeVisible();
    expect(screen.getByText(/"email": "owner@example.test"/)).toBeVisible();
  });

  it("lets an owner transfer ownership to another member", async () => {
    vi.mocked(listOrganizationMembers).mockResolvedValue([
      {
        user_id: "user-1",
        email: "owner@example.test",
        role: "owner",
        created_at: "2026-12-02T00:00:00.000Z",
      },
      {
        user_id: "user-2",
        email: "member@example.test",
        role: "buyer",
        created_at: "2026-12-02T00:00:00.000Z",
      },
    ]);
    const user = userEvent.setup();
    renderPanel();

    await waitFor(() =>
      expect(
        screen.getByRole("option", { name: /member@example.test/ }),
      ).toBeInTheDocument(),
    );
    await user.selectOptions(screen.getByLabelText("Новый владелец"), "user-2");
    await user.type(screen.getByLabelText("Причина передачи"), "Synthetic transfer");
    await user.click(screen.getByRole("button", { name: "Передать владение" }));

    await waitFor(() =>
      expect(transferOrganizationOwnership).toHaveBeenCalledWith(
        client,
        "org-1",
        "user-2",
        "Synthetic transfer",
      ),
    );
    expect(await screen.findByText(/Владение передано участнику/)).toBeVisible();
  });

  it("archives the organization only after the confirmation checkbox", async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.type(screen.getByLabelText("Причина архивации"), "Synthetic archive");
    const archive = screen.getByRole("button", { name: "Архивировать организацию" });
    expect(archive).toBeDisabled();

    await user.click(screen.getByLabelText(/Понимаю, что публикация организации/));
    await user.click(archive);

    await waitFor(() =>
      expect(archiveOrganization).toHaveBeenCalledWith(
        client,
        "org-1",
        "Synthetic archive",
      ),
    );
    expect(await screen.findByText(/Организация архивирована/)).toBeVisible();
  });

  it("requires the typed confirmation and a reason before closing the account", async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.type(
      screen.getByLabelText("Причина закрытия"),
      "Synthetic closure reason",
    );
    const close = screen.getByRole("button", { name: "Закрыть аккаунт" });
    expect(close).toBeDisabled();

    await user.type(screen.getByLabelText(/Введите ЗАКРЫТЬ/), "закрыть");
    expect(close).toBeDisabled();

    await user.clear(screen.getByLabelText(/Введите ЗАКРЫТЬ/));
    await user.type(screen.getByLabelText(/Введите ЗАКРЫТЬ/), "ЗАКРЫТЬ");
    expect(close).toBeEnabled();
    await user.click(close);

    await waitFor(() =>
      expect(closeMyAccount).toHaveBeenCalledWith(client, "Synthetic closure reason"),
    );
    expect(await screen.findByText(/Аккаунт закрыт: вход отключён/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Завершить сеанс" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Закрыть аккаунт" }),
    ).not.toBeInTheDocument();
  });

  it("reports a shared organization in safe user-facing language", async () => {
    vi.mocked(closeMyAccount).mockRejectedValue(
      new WorkspaceError("ownership_transfer_required"),
    );
    const user = userEvent.setup();
    renderPanel();

    await user.type(
      screen.getByLabelText("Причина закрытия"),
      "Synthetic closure reason",
    );
    await user.type(screen.getByLabelText(/Введите ЗАКРЫТЬ/), "ЗАКРЫТЬ");
    await user.click(screen.getByRole("button", { name: "Закрыть аккаунт" }));

    expect(
      await screen.findByText(/передайте владение организацией другому участнику/),
    ).toBeVisible();
    expect(screen.queryByText(/ownership_transfer_required/)).not.toBeInTheDocument();
  });

  it("hides the closed-state actions when the account is already closed", async () => {
    vi.mocked(loadPrivacyStatus).mockResolvedValue({
      noticeVersion: "2026-12-02",
      noticeAcknowledged: true,
      optionalContactConsent: false,
      decidedAt: "2026-12-02T10:00:00.000Z",
      closed: true,
      deletionMode: "deleted",
    });
    renderPanel();

    expect(await screen.findByText(/Аккаунт закрыт/)).toBeVisible();
    expect(screen.getByText(/Учётная запись удалена/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Завершить сеанс" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Сохранить решение" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Экспортировать мои данные (JSON)" }),
    ).not.toBeInTheDocument();
    expect(closeMyAccount).not.toHaveBeenCalled();
  });

  it("tells a sole owner that the organization will be archived on closure", async () => {
    renderPanel();
    await screen.findByText(/Других участников нет: передача недоступна/);
    expect(
      screen.queryByRole("button", { name: "Передать владение" }),
    ).not.toBeInTheDocument();
  });

  it("keeps the transfer available for an archived organization but not re-archiving", async () => {
    vi.mocked(listOrganizationMembers).mockResolvedValue([
      {
        user_id: "user-2",
        email: "member@example.test",
        role: "buyer",
        created_at: "2026-12-02T00:00:00.000Z",
      },
    ]);
    renderPanel({ ...organization, archivedAt: "2026-12-02T10:00:00.000Z" });

    expect(
      await screen.findByText(/повторная архивация недоступна, а владение/),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Архивировать организацию" }),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: "Передать владение" }),
    ).toBeVisible();
    expect(listOrganizationMembers).toHaveBeenCalledWith(client, "org-1");
  });
});
