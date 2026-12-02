import { describe, expect, it, vi } from "vitest";
import {
  archiveOrganization,
  closeMyAccount,
  exportMyData,
  loadPrivacyStatus,
  PRIVACY_NOTICE_VERSION,
  recordDataNoticeDecision,
  transferOrganizationOwnership,
  WorkspaceError,
  workspaceErrorMessage,
  type WorkspaceClient,
} from "./workspace";

function createClient(result: { data: unknown; error: unknown }) {
  const rpc = vi.fn(() => Promise.resolve(result));
  const client = { rpc } as unknown as WorkspaceClient;
  return { client, rpc };
}

const privacyRow = {
  notice_version: "2026-12-02",
  notice_acknowledged: true,
  optional_contact_consent: false,
  decided_at: "2026-12-02T10:00:00.000Z",
  disabled_at: null,
  pseudonymized_at: null,
  deletion_mode: null,
};

describe("privacy adapters", () => {
  it("treats an empty status result as no saved decision", async () => {
    const { client, rpc } = createClient({ data: [], error: null });
    await expect(loadPrivacyStatus(client)).resolves.toBeNull();
    expect(rpc).toHaveBeenCalledWith("my_privacy_status");
  });

  it("maps the latest decision and the closed flag", async () => {
    const { client } = createClient({
      data: [
        {
          ...privacyRow,
          disabled_at: "2026-12-02T12:00:00.000Z",
          deletion_mode: "deleted",
        },
      ],
      error: null,
    });
    await expect(loadPrivacyStatus(client)).resolves.toEqual({
      noticeVersion: "2026-12-02",
      noticeAcknowledged: true,
      optionalContactConsent: false,
      decidedAt: "2026-12-02T10:00:00.000Z",
      closed: true,
      deletionMode: "deleted",
    });
  });

  it("records the notice version with an explicit acknowledgement and consent", async () => {
    const { client, rpc } = createClient({ data: "decision-id", error: null });
    await recordDataNoticeDecision(client, true, false);
    expect(rpc).toHaveBeenCalledWith("record_data_notice_decision", {
      p_notice_version: PRIVACY_NOTICE_VERSION,
      p_notice_acknowledged: true,
      p_optional_contact_consent: false,
    });
  });

  it("maps a closed-account guard to its own safe error", async () => {
    const { client } = createClient({
      data: null,
      error: { code: "42501", message: "account_closed" },
    });
    await expect(recordDataNoticeDecision(client, true, true)).rejects.toMatchObject<
      Partial<WorkspaceError>
    >({ code: "account_closed" });
    expect(workspaceErrorMessage(new WorkspaceError("account_closed"))).toMatch(
      /Аккаунт закрыт/,
    );
  });

  it("returns the exported document as JSON", async () => {
    const exported = {
      export_version: "2026-12-02",
      user: { email: "synthetic@example.test" },
    };
    const { client, rpc } = createClient({ data: exported, error: null });
    await expect(exportMyData(client)).resolves.toEqual(exported);
    expect(rpc).toHaveBeenCalledWith("export_my_data");
  });

  it("validates the closure reason before calling the database", async () => {
    const { client, rpc } = createClient({ data: null, error: null });
    await expect(closeMyAccount(client, "  ")).rejects.toMatchObject<
      Partial<WorkspaceError>
    >({
      code: "invalid",
    });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("maps the closure result including archived organizations", async () => {
    const { client, rpc } = createClient({
      data: {
        mode: "pseudonymized",
        user_id: "user-1",
        archived_organization_ids: ["org-1"],
        anonymized_organization_ids: ["org-1"],
      },
      error: null,
    });
    await expect(closeMyAccount(client, " Synthetic closure ")).resolves.toEqual({
      mode: "pseudonymized",
      archivedOrganizationIds: ["org-1"],
      anonymizedOrganizationIds: ["org-1"],
    });
    expect(rpc).toHaveBeenCalledWith("close_my_account", {
      p_reason: "Synthetic closure",
    });
  });

  it("maps a shared-organization refusal to the transfer requirement", async () => {
    const { client } = createClient({
      data: null,
      error: { code: "55000", message: "ownership_transfer_required" },
    });
    await expect(closeMyAccount(client, "Synthetic closure")).rejects.toMatchObject<
      Partial<WorkspaceError>
    >({ code: "ownership_transfer_required" });
    expect(
      workspaceErrorMessage(new WorkspaceError("ownership_transfer_required")),
    ).toMatch(/передайте владение/);
  });

  it("sends only the transfer target and reason through the RPC", async () => {
    const { client, rpc } = createClient({ data: true, error: null });
    await transferOrganizationOwnership(client, "org-1", "user-2", "Synthetic transfer");
    expect(rpc).toHaveBeenCalledWith("transfer_organization_ownership", {
      p_organization_id: "org-1",
      p_new_owner_user_id: "user-2",
      p_reason: "Synthetic transfer",
    });
  });

  it("rejects a transfer that the database did not apply", async () => {
    const { client } = createClient({ data: false, error: null });
    await expect(
      transferOrganizationOwnership(client, "org-1", "user-2", "Synthetic transfer"),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "operation_failed" });
  });

  it("maps a blocked publication of an archived organization", async () => {
    const { client } = createClient({
      data: null,
      error: { code: "55000", message: "organization_archived" },
    });
    await expect(
      archiveOrganization(client, "org-1", "Synthetic archive"),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "organization_archived" });
    expect(workspaceErrorMessage(new WorkspaceError("organization_archived"))).toMatch(
      /публикация предложений недоступна/,
    );
  });

  it("maps an already archived organization and archives once", async () => {
    const { client, rpc } = createClient({
      data: null,
      error: { code: "55000", message: "already_archived" },
    });
    await expect(
      archiveOrganization(client, "org-1", "Synthetic archive"),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "already_archived" });
    expect(workspaceErrorMessage(new WorkspaceError("already_archived"))).toMatch(
      /уже архивирована/,
    );
    expect(rpc).toHaveBeenCalledWith("archive_organization", {
      p_organization_id: "org-1",
      p_reason: "Synthetic archive",
    });
  });
});
