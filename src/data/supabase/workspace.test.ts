import { describe, expect, it, vi } from "vitest";
import type {
  BuyerLocationRow,
  CatalogOfferRow,
  MembershipRole,
  SupplierProfileRow,
  OrganizationType,
  VerificationStatus,
} from "./database.types";
import {
  canManageSupplierCatalog,
  deleteBuyerLocation,
  loadLatestSupplierProfileReview,
  submitSupplierProfileForReview,
  updateBuyerLocation,
  updateCatalogOfferTerms,
  updateSupplierProfileDisplayName,
  WorkspaceError,
  type WorkspaceClient,
} from "./workspace";

const updatedOffer: CatalogOfferRow = {
  id: "offer-1",
  supplier_organization_id: "supplier-1",
  product_id: null,
  supplier_sku: "SKU-1",
  title: "Flour",
  category: "Grocery",
  sell_unit_label: "bag",
  units_per_sell_unit: 1,
  pack_amount: 5,
  pack_base_unit: "kg",
  price_amount: 17.25,
  currency: "KZT",
  moq: 1,
  order_step: 1,
  availability: "low_stock",
  price_valid_until: null,
  is_published: true,
  price_observed_at: "2026-11-24T00:00:00.000Z",
  availability_observed_at: "2026-11-24T00:00:00.000Z",
  version: 2,
  created_at: "2026-11-23T00:00:00.000Z",
  updated_at: "2026-11-24T00:00:00.000Z",
};

const supplierProfileRow: SupplierProfileRow = {
  organization_id: "supplier-1",
  display_name: "Fresh supplier",
  verification_status: "pending",
  created_at: "2026-11-24T00:00:00.000Z",
};

const locationRow: BuyerLocationRow = {
  id: "location-1",
  organization_id: "buyer-1",
  name: "Warsaw kitchen",
  address: "Test address",
  delivery_zone: "Warsaw",
  created_at: "2026-11-24T00:00:00.000Z",
};

interface MockOptions {
  role?: MembershipRole | null;
  organizationType?: OrganizationType | null;
  verificationStatus?: VerificationStatus | null;
  updateData?: CatalogOfferRow | null;
  updateError?: { code: string } | null;
  referenceRows?: readonly { id: string }[] | null;
  deleteError?: { code: string } | null;
}

class QueryBuilder {
  private deleted = false;

  constructor(
    private readonly table: string,
    private readonly options: MockOptions,
    private readonly updates: unknown[],
    private readonly filters: { table: string; column: string; value: unknown }[],
  ) {}

  select() {
    return this;
  }

  limit() {
    return Promise.resolve({
      data: this.options.referenceRows ?? [],
      error: null,
    });
  }

  delete() {
    this.deleted = true;
    return this;
  }

  then(resolve: (value: { data: null; error: unknown }) => unknown): unknown {
    return Promise.resolve({
      data: null,
      error: this.deleted ? (this.options.deleteError ?? null) : null,
    }).then(resolve);
  }

  eq(column: string, value: unknown) {
    this.filters.push({ table: this.table, column, value });
    return this;
  }

  update(values: unknown) {
    this.updates.push({ table: this.table, values });
    return this;
  }

  maybeSingle() {
    if (this.table === "organization_memberships") {
      return {
        data: this.options.role ? { role: this.options.role } : null,
        error: null,
      };
    }
    if (this.table === "organizations") {
      return {
        data: this.options.organizationType
          ? { organization_type: this.options.organizationType }
          : null,
        error: null,
      };
    }
    if (this.table === "supplier_profiles") {
      return {
        data: this.options.verificationStatus
          ? { verification_status: this.options.verificationStatus }
          : null,
        error: null,
      };
    }
    return { data: null, error: null };
  }

  single() {
    if (this.table === "supplier_profiles") {
      return { data: supplierProfileRow, error: this.options.updateError ?? null };
    }
    if (this.table === "buyer_locations") {
      return { data: locationRow, error: this.options.updateError ?? null };
    }
    return {
      data:
        this.options.updateData === undefined ? updatedOffer : this.options.updateData,
      error: this.options.updateError ?? null,
    };
  }
}

function createClient(
  options: MockOptions = {},
  rpcResult: { data: unknown; error: unknown } = { data: [updatedOffer], error: null },
) {
  const updates: unknown[] = [];
  const filters: { table: string; column: string; value: unknown }[] = [];
  const rpc = vi.fn(() => Promise.resolve(rpcResult));
  const client = {
    from: (table: string) => new QueryBuilder(table, options, updates, filters),
    rpc,
  } as unknown as WorkspaceClient;
  return { client, updates, filters, rpc };
}

const terms = {
  priceAmount: 17.25,
  currency: "KZT",
  availability: "low_stock" as const,
};

describe("supplier catalog edit access", () => {
  it("recognizes only the privileged catalog-management roles", () => {
    expect(canManageSupplierCatalog("owner")).toBe(true);
    expect(canManageSupplierCatalog("admin")).toBe(true);
    expect(canManageSupplierCatalog("catalog_operator")).toBe(true);
    expect(canManageSupplierCatalog("order_operator")).toBe(false);
    expect(canManageSupplierCatalog("viewer")).toBe(false);
  });

  it("sends only editable terms plus the expected version through the narrow RPC", async () => {
    const { client, rpc } = createClient({
      role: "catalog_operator",
      organizationType: "supplier",
      verificationStatus: "approved",
    });

    await expect(
      updateCatalogOfferTerms(client, "supplier-1", "offer-1", terms, 7),
    ).resolves.toEqual(updatedOffer);

    expect(rpc).toHaveBeenCalledWith("update_catalog_offer_terms_versioned", {
      p_organization_id: "supplier-1",
      p_offer_id: "offer-1",
      p_price_amount: 17.25,
      p_currency: "KZT",
      p_availability: "low_stock",
      p_expected_version: 7,
    });
  });

  it("rejects an invalid expected version before any RPC", async () => {
    const { client, rpc } = createClient({
      role: "owner",
      organizationType: "supplier",
      verificationStatus: "approved",
    });
    await expect(
      updateCatalogOfferTerms(client, "supplier-1", "offer-1", terms, 0),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "invalid" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["order_operator", "supplier", "approved"],
    ["catalog_operator", "supplier", "pending"],
    ["catalog_operator", "buyer", "approved"],
  ] as const)(
    "blocks role=%s org=%s status=%s in the data layer before RPC",
    async (role, organizationType, verificationStatus) => {
      const { client, rpc } = createClient({
        role,
        organizationType,
        verificationStatus,
      });
      await expect(
        updateCatalogOfferTerms(client, "supplier-1", "offer-1", terms, 1),
      ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "permission" });
      expect(rpc).not.toHaveBeenCalled();
    },
  );

  it("maps a stale-version RPC conflict to stale_preview", async () => {
    const { client } = createClient(
      { role: "owner", organizationType: "supplier", verificationStatus: "approved" },
      { data: null, error: { code: "40001", message: "version changed" } },
    );
    await expect(
      updateCatalogOfferTerms(client, "supplier-1", "offer-1", terms, 1),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "stale_preview" });
  });
});

import {
  canManageOrganization,
  generateInvitationToken,
  invitationLink,
  listOrganizationMembers,
  listOrganizationInvitations,
  createOrganizationInvitation,
  revokeOrganizationInvitation,
  changeOrganizationMemberRole,
  removeOrganizationMember,
  acceptOrganizationInvitation,
} from "./workspace";

describe("organization access RPC contract", () => {
  it("gates organization management to owner and admin", () => {
    expect(canManageOrganization("owner")).toBe(true);
    expect(canManageOrganization("admin")).toBe(true);
    expect(canManageOrganization("buyer")).toBe(false);
    expect(canManageOrganization("viewer")).toBe(false);
  });

  it("generates a 43-character URL-safe cryptographic token and fragment link", () => {
    const token = generateInvitationToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(invitationLink(token)).toBe(
      `${window.location.origin}/account#invite=${token}`,
    );
  });

  it("uses only the named RPCs for membership and invitation actions", async () => {
    const rpc = vi.fn((name: string) =>
      Promise.resolve({
        data: name.startsWith("list_")
          ? []
          : name === "create_organization_invitation"
            ? [{ invitation_id: "inv-1", expires_at: "soon" }]
            : name === "accept_organization_invitation"
              ? "org-1"
              : true,
        error: null,
      }),
    );
    const from = vi.fn(() => {
      throw new Error("table access is forbidden for this feature");
    });
    const client = { rpc, from } as unknown as WorkspaceClient;
    await listOrganizationMembers(client, "org");
    await listOrganizationInvitations(client, "org");
    await createOrganizationInvitation(
      client,
      "org",
      "test@example.invalid",
      "buyer",
      "secret",
    );
    await revokeOrganizationInvitation(client, "org", "inv");
    await changeOrganizationMemberRole(client, "org", "user", "viewer");
    await removeOrganizationMember(client, "org", "user");
    await acceptOrganizationInvitation(client, "secret");
    expect(rpc.mock.calls.map(([name]) => name)).toEqual([
      "list_organization_members",
      "list_organization_invitations",
      "create_organization_invitation",
      "revoke_organization_invitation",
      "change_organization_member_role",
      "remove_organization_member",
      "accept_organization_invitation",
    ]);
    expect(from).not.toHaveBeenCalled();
  });

  it("treats empty invitation rows and false mutation results as failures", async () => {
    const rpc = vi.fn((name: string) =>
      Promise.resolve({
        data: name === "create_organization_invitation" ? [] : false,
        error: null,
      }),
    );
    const client = { rpc } as unknown as WorkspaceClient;

    await expect(
      createOrganizationInvitation(
        client,
        "org",
        "manager@example.invalid",
        "buyer",
        "A".repeat(43),
      ),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "operation_failed" });
    await expect(
      revokeOrganizationInvitation(client, "org", "invitation"),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "operation_failed" });
    await expect(
      changeOrganizationMemberRole(client, "org", "member", "viewer"),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "operation_failed" });
    await expect(removeOrganizationMember(client, "org", "member")).rejects.toMatchObject<
      Partial<WorkspaceError>
    >({ code: "operation_failed" });
  });
});

import {
  applySupplierCatalogImport,
  previewSupplierCatalogImport,
  type SupplierCatalogImportPayloadRow,
} from "./workspace";

const importId = "50000000-0000-4000-8000-000000000001";
const idempotencyKey = "50000000-0000-4000-8000-000000000002";
const importPayload: SupplierCatalogImportPayloadRow[] = [
  {
    row_number: 2,
    values: {
      sku: "SYNTHETIC-SKU",
      title: "Synthetic item",
      category: "Test",
      sell_unit_label: "case",
      units_per_sell_unit: "1",
      pack_amount: "1",
      pack_base_unit: "piece",
      price_amount: "10.25",
      currency: "EUR",
      moq: "1",
      order_step: "1",
      availability: "unknown",
    },
    client_errors: [],
  },
];
const importPreview = {
  import_id: importId,
  status: "previewed",
  summary: { added: 1, updated: 0, unchanged: 0, errors: 0 },
  rows: [
    {
      row_number: 2,
      sku: "SYNTHETIC-SKU",
      status: "added",
      errors: [],
      changes: ["новая позиция"],
      expected_version: null,
    },
  ],
};

describe("persistent supplier catalog import client boundary", () => {
  function supplierClient(role: MembershipRole = "catalog_operator") {
    const base = createClient({
      role,
      organizationType: "supplier",
      verificationStatus: "approved",
    });
    const rpc = vi.fn().mockResolvedValue({ data: importPreview, error: null });
    const client = {
      from: base.client.from.bind(base.client),
      rpc,
    } as unknown as WorkspaceClient;
    return { client, rpc, filters: base.filters };
  }

  it("persists the mapped full-row payload to the server preview RPC for the selected tenant", async () => {
    const { client, rpc, filters } = supplierClient();

    await expect(
      previewSupplierCatalogImport(client, "supplier-1", idempotencyKey, importPayload),
    ).resolves.toMatchObject({
      import_id: importId,
      status: "previewed",
      summary: { added: 1, errors: 0 },
    });

    expect(rpc).toHaveBeenCalledWith("preview_supplier_catalog_import", {
      p_organization_id: "supplier-1",
      p_idempotency_key: idempotencyKey,
      p_rows: [
        {
          row_number: 2,
          values: { ...importPayload[0]!.values },
          client_errors: [],
        },
      ],
    });
    expect(filters).toContainEqual({
      table: "organization_memberships",
      column: "organization_id",
      value: "supplier-1",
    });
  });

  it("denies order-only members before making an import RPC", async () => {
    const { client, rpc } = supplierClient("order_operator");

    await expect(
      previewSupplierCatalogImport(client, "supplier-1", idempotencyKey, importPayload),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "permission" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("allows pending suppliers to stage a server preview, leaving changed-SKU policy to the database", async () => {
    const base = createClient({
      role: "owner",
      organizationType: "supplier",
      verificationStatus: "pending",
    });
    const rpc = vi.fn().mockResolvedValue({ data: importPreview, error: null });
    const client = {
      from: base.client.from.bind(base.client),
      rpc,
    } as unknown as WorkspaceClient;

    await expect(
      previewSupplierCatalogImport(client, "supplier-1", idempotencyKey, importPayload),
    ).resolves.toMatchObject({ import_id: importId });
    expect(rpc).toHaveBeenCalledOnce();
  });

  it("rechecks active supplier membership before apply and passes only tenant and server-issued import IDs", async () => {
    const { client, rpc } = supplierClient();
    rpc.mockResolvedValueOnce({
      data: {
        import_id: importId,
        status: "applied",
        summary: { added: 1, updated: 0, unchanged: 0, errors: 0 },
      },
      error: null,
    });

    await expect(
      applySupplierCatalogImport(client, "supplier-1", importId),
    ).resolves.toMatchObject({ status: "applied", import_id: importId });
    expect(rpc).toHaveBeenCalledWith("apply_supplier_catalog_import", {
      p_organization_id: "supplier-1",
      p_import_id: importId,
    });
  });

  it("rejects malformed or forged import UUIDs before RPC", async () => {
    const { client, rpc } = supplierClient();

    await expect(
      applySupplierCatalogImport(client, "supplier-1", "not-an-import-id"),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "invalid" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("maps changed payload reuse to an idempotency conflict rather than an offer error", async () => {
    const { client, rpc } = supplierClient();
    rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "P0001", message: "idempotency key conflict" },
    });

    await expect(
      previewSupplierCatalogImport(client, "supplier-1", idempotencyKey, importPayload),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "idempotency_conflict" });
  });
});

describe("buyer location management", () => {
  const draft = { name: "New kitchen", address: "New address", deliveryZone: "Warsaw" };

  it("updates only editable columns, scoped to the acting organization", async () => {
    const { client, updates, filters } = createClient();

    await expect(
      updateBuyerLocation(client, "buyer-1", "location-1", draft),
    ).resolves.toEqual(locationRow);

    expect(updates).toEqual([
      {
        table: "buyer_locations",
        values: {
          name: "New kitchen",
          address: "New address",
          delivery_zone: "Warsaw",
        },
      },
    ]);
    expect(filters).toContainEqual({
      table: "buyer_locations",
      column: "organization_id",
      value: "buyer-1",
    });
    expect(filters).toContainEqual({
      table: "buyer_locations",
      column: "id",
      value: "location-1",
    });
  });

  it("rejects invalid location input before any write", async () => {
    const { client, updates } = createClient();
    await expect(
      updateBuyerLocation(client, "buyer-1", "location-1", {
        name: "",
        address: "",
        deliveryZone: "",
      }),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "invalid" });
    expect(updates).toEqual([]);
  });

  it("refuses to delete a location still used by a saved cart or request", async () => {
    const { client, filters } = createClient({ referenceRows: [{ id: "cart-1" }] });

    await expect(
      deleteBuyerLocation(client, "buyer-1", "location-1"),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "location_in_use" });
    expect(filters.some((filter) => filter.table === "buyer_draft_carts")).toBe(true);
  });

  it("deletes an unused location with tenant-scoped filters", async () => {
    const { client, filters } = createClient({ referenceRows: [] });

    await expect(
      deleteBuyerLocation(client, "buyer-1", "location-1"),
    ).resolves.toBeUndefined();

    expect(filters).toContainEqual({
      table: "buyer_locations",
      column: "organization_id",
      value: "buyer-1",
    });
    expect(filters).toContainEqual({
      table: "buyer_locations",
      column: "id",
      value: "location-1",
    });
  });
});

describe("supplier profile display name", () => {
  it("updates only the display name, scoped to the acting supplier tenant", async () => {
    const { client, updates, filters } = createClient();

    await expect(
      updateSupplierProfileDisplayName(client, "supplier-1", "New name"),
    ).resolves.toEqual(supplierProfileRow);

    expect(updates).toEqual([
      { table: "supplier_profiles", values: { display_name: "New name" } },
    ]);
    expect(filters).toContainEqual({
      table: "supplier_profiles",
      column: "organization_id",
      value: "supplier-1",
    });
  });

  it("rejects an empty or oversized name before any write", async () => {
    const { client, updates } = createClient();
    await expect(
      updateSupplierProfileDisplayName(client, "supplier-1", "  "),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "invalid" });
    expect(updates).toEqual([]);
  });
});

describe("supplier profile submission", () => {
  it("submits through the review RPC only", async () => {
    const { client, rpc } = createClient({}, { data: true, error: null });

    await expect(
      submitSupplierProfileForReview(client, "supplier-1"),
    ).resolves.toBeUndefined();

    expect(rpc).toHaveBeenCalledWith("submit_supplier_profile_for_review", {
      p_organization_id: "supplier-1",
    });
  });

  it("maps a duplicate pending application to already_submitted", async () => {
    const { client } = createClient(
      {},
      { data: null, error: { code: "55000", message: "already pending" } },
    );

    await expect(
      submitSupplierProfileForReview(client, "supplier-1"),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "already_submitted" });
  });

  it("maps a non-submittable profile to invalid", async () => {
    const { client } = createClient(
      {},
      { data: null, error: { code: "23514", message: "profile is not submittable" } },
    );

    await expect(
      submitSupplierProfileForReview(client, "supplier-1"),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "invalid" });
  });

  it("maps a missing membership to permission", async () => {
    const { client } = createClient(
      {},
      {
        data: null,
        error: { code: "42501", message: "supplier owner or admin required" },
      },
    );

    await expect(
      submitSupplierProfileForReview(client, "supplier-1"),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "permission" });
  });

  it("rejects an unexpected RPC payload as an operation failure", async () => {
    const { client } = createClient({}, { data: false, error: null });

    await expect(
      submitSupplierProfileForReview(client, "supplier-1"),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "operation_failed" });
  });
});

describe("supplier profile review feedback", () => {
  it("returns the latest review outcome through the scoped RPC", async () => {
    const { client, rpc } = createClient(
      {},
      {
        data: [
          {
            decision: "reject",
            reason: "Fix the trading name",
            decided_at: "2026-12-02T09:00:00.000Z",
          },
        ],
        error: null,
      },
    );

    await expect(loadLatestSupplierProfileReview(client, "supplier-1")).resolves.toEqual({
      decision: "reject",
      reason: "Fix the trading name",
      decidedAt: "2026-12-02T09:00:00.000Z",
    });
    expect(rpc).toHaveBeenCalledWith("latest_supplier_profile_review", {
      p_organization_id: "supplier-1",
    });
  });

  it("returns null when no decision exists yet", async () => {
    const { client } = createClient({}, { data: [], error: null });
    await expect(
      loadLatestSupplierProfileReview(client, "supplier-1"),
    ).resolves.toBeNull();
  });

  it("maps a missing membership to permission", async () => {
    const { client } = createClient(
      {},
      {
        data: null,
        error: { code: "42501", message: "supplier owner or admin required" },
      },
    );
    await expect(
      loadLatestSupplierProfileReview(client, "supplier-1"),
    ).rejects.toMatchObject<Partial<WorkspaceError>>({ code: "permission" });
  });
});
