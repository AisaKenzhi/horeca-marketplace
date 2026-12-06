import type { SupabaseClient } from "@supabase/supabase-js";
import type { PersistentImportRow } from "@/domain/catalogImport";
import type {
  BuyerDraftCartItemRow,
  BuyerDraftCartRow,
  BuyerProcurementRequestLineRow,
  BuyerProcurementRequestRow,
  BuyerProcurementListItemRow,
  BuyerProcurementListRow,
  BuyerLocationRow,
  CatalogAvailability,
  CatalogOfferRow,
  Database,
  Json,
  MembershipRole,
  OrganizationRow,
  OrganizationType,
  SupplierProfileRow,
} from "./database.types";
import {
  validateBuyerLocation,
  validateCatalogOffer,
  validateCatalogOfferTerms,
  validateOrganizationName,
} from "./validation";

export type WorkspaceClient = SupabaseClient<Database>;

export interface BuyerLocationDraft {
  readonly name: string;
  readonly address: string;
  readonly deliveryZone: string;
}

export interface CatalogOfferDraft {
  readonly supplierSku: string;
  readonly title: string;
  readonly category: string;
  readonly sellUnitLabel: string;
  readonly unitsPerSellUnit: number;
  readonly packAmount: number;
  readonly packBaseUnit: "kg" | "l" | "piece";
  readonly priceAmount: number | null;
  readonly currency: string | null;
  readonly moq: number;
  readonly orderStep: number;
  readonly availability:
    "in_stock" | "low_stock" | "out_of_stock" | "on_request" | "unknown";
}

export interface CatalogOfferTerms {
  readonly priceAmount: number | null;
  readonly currency: string | null;
  readonly availability: CatalogAvailability;
}

export interface OrganizationWorkspace extends OrganizationRow {
  readonly role: MembershipRole;
}

export interface WorkspaceSnapshot {
  readonly organizations: readonly OrganizationWorkspace[];
  readonly locations: readonly BuyerLocationRow[];
  readonly supplierProfiles: readonly SupplierProfileRow[];
  /** Rows visible under RLS; includes the supplier's own drafts. */
  readonly offers: readonly CatalogOfferRow[];
  /** Published offers from approved suppliers only. */
  readonly catalog: readonly CatalogOfferRow[];
}

export type WorkspaceErrorCode =
  | "invalid"
  | "offer_unavailable"
  | "permission"
  | "duplicate"
  | "unavailable"
  | "not_found"
  | "stale_preview"
  | "idempotency_conflict"
  | "already_submitted"
  | "location_in_use"
  | "account_closed"
  | "ownership_transfer_required"
  | "already_archived"
  | "organization_archived"
  | "rate_limited"
  | "operation_failed";

export function canManageSupplierCatalog(role: MembershipRole): boolean {
  return role === "owner" || role === "admin" || role === "catalog_operator";
}

export class WorkspaceError extends Error {
  constructor(readonly code: WorkspaceErrorCode) {
    super(code);
    this.name = "WorkspaceError";
  }
}

const OFFER_COLUMNS =
  "id,supplier_organization_id,product_id,supplier_sku,title,category,sell_unit_label,units_per_sell_unit,pack_amount,pack_base_unit,price_amount,currency,moq,order_step,availability,price_valid_until,is_published,price_observed_at,availability_observed_at,version,created_at,updated_at" as const;

function errorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) return null;
  const value: unknown = error.code;
  return typeof value === "string" ? value : null;
}

function mapError(error: unknown): WorkspaceError {
  const code = errorCode(error);
  const message =
    typeof error === "object" && error !== null && "message" in error
      ? error.message
      : null;
  if (code === "23514" && message === "buyer_location_in_use") {
    return new WorkspaceError("location_in_use");
  }
  if (code === "23505") return new WorkspaceError("duplicate");
  if (code === "42501") {
    if (message === "account_closed") return new WorkspaceError("account_closed");
    return new WorkspaceError("permission");
  }
  if (code === "PGRST116" || code === "P0002") return new WorkspaceError("not_found");
  if (code === "P0001") {
    if (message === "idempotency key conflict") {
      return new WorkspaceError("idempotency_conflict");
    }
    return new WorkspaceError("offer_unavailable");
  }
  if (code === "40001") return new WorkspaceError("stale_preview");
  // Local database-side abuse limiter (see the local_abuse_limits migration).
  // The SQL message is a fixed token, never object data.
  if (code === "53400") return new WorkspaceError("rate_limited");
  if (code === "55000") {
    if (message === "ownership_transfer_required") {
      return new WorkspaceError("ownership_transfer_required");
    }
    if (message === "already_archived") return new WorkspaceError("already_archived");
    if (message === "organization_archived") {
      return new WorkspaceError("organization_archived");
    }
    return new WorkspaceError("already_submitted");
  }
  if (code === "22P02" || code === "23514" || code === "23503") {
    return new WorkspaceError("invalid");
  }
  return new WorkspaceError("unavailable");
}

function unwrap<T>(data: T | null, error: unknown): T {
  if (error) throw mapError(error);
  if (data === null) throw new WorkspaceError("unavailable");
  return data;
}

async function assertSupplierCatalogEditAccess(
  client: WorkspaceClient,
  organizationId: string,
): Promise<void> {
  const membershipResult = await client
    .from("organization_memberships")
    .select("role")
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (membershipResult.error) throw mapError(membershipResult.error);
  if (!membershipResult.data || !canManageSupplierCatalog(membershipResult.data.role)) {
    throw new WorkspaceError("permission");
  }

  const [organizationResult, profileResult] = await Promise.all([
    client
      .from("organizations")
      .select("organization_type")
      .eq("id", organizationId)
      .maybeSingle(),
    client
      .from("supplier_profiles")
      .select("verification_status")
      .eq("organization_id", organizationId)
      .maybeSingle(),
  ]);
  if (organizationResult.error) throw mapError(organizationResult.error);
  if (profileResult.error) throw mapError(profileResult.error);
  if (
    organizationResult.data?.organization_type !== "supplier" ||
    profileResult.data?.verification_status !== "approved"
  ) {
    throw new WorkspaceError("permission");
  }
}

export function workspaceErrorMessage(error: unknown): string {
  if (error instanceof WorkspaceError) {
    switch (error.code) {
      case "invalid":
        return "Проверьте введённые данные и повторите попытку.";
      case "offer_unavailable":
        return "Одно или несколько предложений больше недоступны. Обновите список и попробуйте снова.";
      case "permission":
        return "У этой учётной записи нет прав на это действие.";
      case "duplicate":
        return "Такая организация, точка или SKU уже существует.";
      case "not_found":
        return "Запись больше недоступна. Обновите страницу и попробуйте ещё раз.";
      case "stale_preview":
        return "Каталог изменился или данные цены и наличия устарели. Проверьте черновую корзину заново.";
      case "idempotency_conflict":
        return "Ключ повтора уже использован для другого содержимого. Обновите черновик и повторите действие.";
      case "already_submitted":
        return "Этот черновик уже использован для запроса и заморожен. Обновите список запросов.";
      case "location_in_use":
        return "Точку нельзя удалить: она используется сохранённой корзиной или запросом. Изменение названия и адреса не меняет снимок уже отправленного запроса.";
      case "account_closed":
        return "Аккаунт закрыт: новые действия и экспорт недоступны.";
      case "ownership_transfer_required":
        return "Сначала передайте владение организацией другому участнику: у закрываемого аккаунта должен остаться действующий владелец.";
      case "already_archived":
        return "Организация уже архивирована. Повторная архивация не требуется.";
      case "organization_archived":
        return "Организация в архиве: публикация предложений недоступна.";
      case "rate_limited":
        return "Слишком много операций за короткое время. Подождите немного и повторите действие.";
      case "unavailable":
        return "Не удалось связаться с рабочим контуром. Проверьте подключение и повторите попытку.";
      case "operation_failed":
        return "Действие не выполнено. Обновите данные и проверьте права или состояние записи.";
    }
  }

  const code = errorCode(error);
  if (code === "invalid_credentials") {
    return "Не удалось войти: проверьте email и пароль.";
  }
  if (code === "email_not_confirmed") {
    return "Сначала подтвердите email по ссылке из письма.";
  }
  if (code === "weak_password") {
    return "Пароль не соответствует требованиям Supabase Auth.";
  }
  if (code === "user_already_exists") {
    return "Этот email уже зарегистрирован. Попробуйте войти.";
  }
  return "Не удалось выполнить запрос. Проверьте данные и попробуйте позже.";
}

export async function loadWorkspace(client: WorkspaceClient): Promise<WorkspaceSnapshot> {
  const [
    organizationsResult,
    membershipsResult,
    locationsResult,
    profilesResult,
    offersResult,
  ] = await Promise.all([
    client
      .from("organizations")
      .select(
        "id,name,organization_type,created_by,created_at,archived_at,archive_reason",
      )
      .order("created_at", { ascending: true }),
    client.from("organization_memberships").select("organization_id,role"),
    client
      .from("buyer_locations")
      .select("id,organization_id,name,address,delivery_zone,created_at")
      .order("created_at", { ascending: true }),
    client
      .from("supplier_profiles")
      .select("organization_id,display_name,verification_status,created_at")
      .order("created_at", { ascending: true }),
    client
      .from("catalog_offers")
      .select(OFFER_COLUMNS)
      .order("title", { ascending: true }),
  ]);

  const organizationRows = unwrap(organizationsResult.data, organizationsResult.error);
  const membershipRows = unwrap(membershipsResult.data, membershipsResult.error);
  const locations = unwrap(locationsResult.data, locationsResult.error);
  const supplierProfiles = unwrap(profilesResult.data, profilesResult.error);
  const offers = unwrap(offersResult.data, offersResult.error);

  const rolesByOrganization = new Map(
    membershipRows.map((membership) => [membership.organization_id, membership.role]),
  );
  const organizations: OrganizationWorkspace[] = organizationRows.flatMap(
    (organization) => {
      const role = rolesByOrganization.get(organization.id);
      return role ? [{ ...organization, role }] : [];
    },
  );
  const approvedSupplierIds = new Set(
    supplierProfiles
      .filter((profile) => profile.verification_status === "approved")
      .map((profile) => profile.organization_id),
  );
  const catalog = offers.filter(
    (offer) =>
      offer.is_published && approvedSupplierIds.has(offer.supplier_organization_id),
  );

  return { organizations, locations, supplierProfiles, offers, catalog };
}

export type SupplierCatalogImportRowStatus = "added" | "updated" | "unchanged" | "error";

export type SupplierCatalogImportPayloadRow = PersistentImportRow;

export interface SupplierCatalogImportPreviewRow {
  readonly row_number: number;
  readonly sku: string | null;
  readonly status: SupplierCatalogImportRowStatus;
  readonly errors: readonly string[];
  readonly changes: readonly string[];
  readonly expected_version: number | null;
}

export interface SupplierCatalogImportSummary {
  readonly added: number;
  readonly updated: number;
  readonly unchanged: number;
  readonly errors: number;
}

export interface SupplierCatalogImportPreview {
  readonly import_id: string;
  readonly status: "previewed" | "blocked" | "applied";
  readonly summary: SupplierCatalogImportSummary;
  readonly rows: readonly SupplierCatalogImportPreviewRow[];
}

export interface SupplierCatalogImportResult {
  readonly import_id: string;
  readonly status: "applied";
  readonly summary: SupplierCatalogImportSummary;
}

function isJsonObject(value: Json): value is { [key: string]: Json | undefined } {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredImportString(value: Json | undefined): string {
  if (typeof value !== "string") throw new WorkspaceError("operation_failed");
  return value;
}

function requiredImportCount(value: Json | undefined): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new WorkspaceError("operation_failed");
  }
  return value;
}

function decodeImportSummary(value: Json | undefined): SupplierCatalogImportSummary {
  if (!value || !isJsonObject(value)) throw new WorkspaceError("operation_failed");
  return {
    added: requiredImportCount(value.added),
    updated: requiredImportCount(value.updated),
    unchanged: requiredImportCount(value.unchanged),
    errors: requiredImportCount(value.errors),
  };
}

function decodeImportPreview(value: Json): SupplierCatalogImportPreview {
  if (!isJsonObject(value) || !Array.isArray(value.rows)) {
    throw new WorkspaceError("operation_failed");
  }
  const status = requiredImportString(value.status);
  if (status !== "previewed" && status !== "blocked" && status !== "applied") {
    throw new WorkspaceError("operation_failed");
  }
  const rows: SupplierCatalogImportPreviewRow[] = value.rows.map((item) => {
    if (!isJsonObject(item)) throw new WorkspaceError("operation_failed");
    const rowNumber = requiredImportCount(item.row_number);
    const rowStatus = requiredImportString(item.status);
    if (
      rowStatus !== "added" &&
      rowStatus !== "updated" &&
      rowStatus !== "unchanged" &&
      rowStatus !== "error"
    ) {
      throw new WorkspaceError("operation_failed");
    }
    if (
      !Array.isArray(item.errors) ||
      !item.errors.every((entry) => typeof entry === "string")
    ) {
      throw new WorkspaceError("operation_failed");
    }
    if (
      !Array.isArray(item.changes) ||
      !item.changes.every((entry) => typeof entry === "string")
    ) {
      throw new WorkspaceError("operation_failed");
    }
    const version = item.expected_version;
    if (
      version !== null &&
      (typeof version !== "number" || !Number.isSafeInteger(version) || version < 1)
    ) {
      throw new WorkspaceError("operation_failed");
    }
    return {
      row_number: rowNumber,
      sku: item.sku === null ? null : requiredImportString(item.sku),
      status: rowStatus,
      errors: item.errors,
      changes: item.changes,
      expected_version: version,
    };
  });
  return {
    import_id: requiredImportString(value.import_id),
    status,
    summary: decodeImportSummary(value.summary),
    rows,
  };
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

async function assertSupplierCatalogImportAccess(
  client: WorkspaceClient,
  organizationId: string,
): Promise<void> {
  const membershipResult = await client
    .from("organization_memberships")
    .select("role")
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (membershipResult.error) throw mapError(membershipResult.error);
  if (!membershipResult.data || !canManageSupplierCatalog(membershipResult.data.role)) {
    throw new WorkspaceError("permission");
  }

  const [organizationResult, profileResult] = await Promise.all([
    client
      .from("organizations")
      .select("organization_type")
      .eq("id", organizationId)
      .maybeSingle(),
    client
      .from("supplier_profiles")
      .select("verification_status")
      .eq("organization_id", organizationId)
      .maybeSingle(),
  ]);
  if (organizationResult.error) throw mapError(organizationResult.error);
  if (profileResult.error) throw mapError(profileResult.error);
  const status = profileResult.data?.verification_status;
  if (
    organizationResult.data?.organization_type !== "supplier" ||
    (status !== "pending" && status !== "approved")
  ) {
    throw new WorkspaceError("permission");
  }
}

/** Persist a server-side, tenant-scoped preview; the database revalidates every row. */
export async function previewSupplierCatalogImport(
  client: WorkspaceClient,
  organizationId: string,
  idempotencyKey: string,
  rows: readonly SupplierCatalogImportPayloadRow[],
): Promise<SupplierCatalogImportPreview> {
  if (!isUuid(idempotencyKey) || rows.length < 1 || rows.length > 2_000) {
    throw new WorkspaceError("invalid");
  }
  await assertSupplierCatalogImportAccess(client, organizationId);
  const payload: Json[] = rows.map((row) => ({
    row_number: row.row_number,
    values: { ...row.values },
    client_errors: [...row.client_errors],
  }));
  const { data, error } = await client.rpc("preview_supplier_catalog_import", {
    p_organization_id: organizationId,
    p_idempotency_key: idempotencyKey,
    p_rows: payload,
  });
  return decodeImportPreview(unwrap(data, error));
}

/** Apply only the immutable preview staged for this organization and actor scope. */
export async function applySupplierCatalogImport(
  client: WorkspaceClient,
  organizationId: string,
  importId: string,
): Promise<SupplierCatalogImportResult> {
  if (!isUuid(importId)) throw new WorkspaceError("invalid");
  await assertSupplierCatalogImportAccess(client, organizationId);
  const { data, error } = await client.rpc("apply_supplier_catalog_import", {
    p_organization_id: organizationId,
    p_import_id: importId,
  });
  const result = unwrap(data, error);
  if (!isJsonObject(result) || requiredImportString(result.status) !== "applied") {
    throw new WorkspaceError("operation_failed");
  }
  return {
    import_id: requiredImportString(result.import_id),
    status: "applied",
    summary: decodeImportSummary(result.summary),
  };
}

export async function createOrganization(
  client: WorkspaceClient,
  input: {
    readonly name: string;
    readonly type: OrganizationType;
    readonly userId: string;
  },
): Promise<OrganizationRow> {
  if (validateOrganizationName(input.name)) throw new WorkspaceError("invalid");
  const { data, error } = await client
    .from("organizations")
    .insert({
      name: input.name.trim(),
      organization_type: input.type,
      created_by: input.userId,
    })
    .select("id,name,organization_type,created_by,created_at,archived_at,archive_reason")
    .single();
  return unwrap(data, error);
}

export async function createBuyerLocation(
  client: WorkspaceClient,
  organizationId: string,
  input: BuyerLocationDraft,
): Promise<BuyerLocationRow> {
  if (validateBuyerLocation(input)) throw new WorkspaceError("invalid");
  const { data, error } = await client
    .from("buyer_locations")
    .insert({
      organization_id: organizationId,
      name: input.name.trim(),
      address: input.address.trim(),
      delivery_zone: input.deliveryZone.trim() || null,
    })
    .select("id,organization_id,name,address,delivery_zone,created_at")
    .single();
  return unwrap(data, error);
}

export async function updateBuyerLocation(
  client: WorkspaceClient,
  organizationId: string,
  locationId: string,
  input: BuyerLocationDraft,
): Promise<BuyerLocationRow> {
  if (validateBuyerLocation(input)) throw new WorkspaceError("invalid");
  const { data, error } = await client
    .from("buyer_locations")
    .update({
      name: input.name.trim(),
      address: input.address.trim(),
      delivery_zone: input.deliveryZone.trim() || null,
    })
    .eq("organization_id", organizationId)
    .eq("id", locationId)
    .select("id,organization_id,name,address,delivery_zone,created_at")
    .single();
  return unwrap(data, error);
}

/**
 * Deleting a location is only safe when no saved cart or request references it:
 * both foreign keys use ON DELETE RESTRICT. RLS and the tenant-scoped filters
 * keep this inside the acting organisation; a concurrent attachment can still
 * fail at the database boundary and is reported as a safe error.
 */
export async function deleteBuyerLocation(
  client: WorkspaceClient,
  organizationId: string,
  locationId: string,
): Promise<void> {
  for (const table of ["buyer_draft_carts", "buyer_procurement_requests"] as const) {
    const { data, error } = await client
      .from(table)
      .select("id")
      .eq("organization_id", organizationId)
      .eq("buyer_location_id", locationId)
      .limit(1);
    if (error) throw mapError(error);
    if (data && data.length > 0) throw new WorkspaceError("location_in_use");
  }
  const { error } = await client
    .from("buyer_locations")
    .delete()
    .eq("organization_id", organizationId)
    .eq("id", locationId);
  if (error) throw mapError(error);
}

export async function createSupplierProfile(
  client: WorkspaceClient,
  organizationId: string,
  displayName: string,
): Promise<SupplierProfileRow> {
  const normalized = displayName.trim();
  if (normalized.length < 2 || normalized.length > 160) {
    throw new WorkspaceError("invalid");
  }
  const { data, error } = await client
    .from("supplier_profiles")
    .insert({ organization_id: organizationId, display_name: normalized })
    .select("organization_id,display_name,verification_status,created_at")
    .single();
  return unwrap(data, error);
}

export async function submitSupplierProfileForReview(
  client: WorkspaceClient,
  organizationId: string,
): Promise<void> {
  const { data, error } = await client.rpc("submit_supplier_profile_for_review", {
    p_organization_id: organizationId,
  });
  if (error) throw mapError(error);
  if (data !== true) throw new WorkspaceError("operation_failed");
}

export interface SupplierProfileReview {
  readonly decision: "approve" | "reject";
  readonly reason: string;
  readonly decidedAt: string;
}

/**
 * Latest review outcome visible to the supplier owner/admin. The database
 * function checks membership; the moderator identity stays private.
 */
export async function loadLatestSupplierProfileReview(
  client: WorkspaceClient,
  organizationId: string,
): Promise<SupplierProfileReview | null> {
  const { data, error } = await client.rpc("latest_supplier_profile_review", {
    p_organization_id: organizationId,
  });
  if (error) throw mapError(error);
  const row = data?.[0];
  if (!row) return null;
  if (row.decision !== "approve" && row.decision !== "reject") {
    throw new WorkspaceError("operation_failed");
  }
  return {
    decision: row.decision,
    reason: row.reason,
    decidedAt: row.decided_at,
  };
}

export async function updateSupplierProfileDisplayName(
  client: WorkspaceClient,
  organizationId: string,
  displayName: string,
): Promise<SupplierProfileRow> {
  const normalized = displayName.trim();
  if (normalized.length < 2 || normalized.length > 160) {
    throw new WorkspaceError("invalid");
  }
  const { data, error } = await client
    .from("supplier_profiles")
    .update({ display_name: normalized })
    .eq("organization_id", organizationId)
    .select("organization_id,display_name,verification_status,created_at")
    .single();
  return unwrap(data, error);
}

export async function createCatalogOffer(
  client: WorkspaceClient,
  organizationId: string,
  input: CatalogOfferDraft,
): Promise<CatalogOfferRow> {
  if (validateCatalogOffer(input)) throw new WorkspaceError("invalid");
  const { data, error } = await client
    .from("catalog_offers")
    .insert({
      supplier_organization_id: organizationId,
      supplier_sku: input.supplierSku.trim(),
      title: input.title.trim(),
      category: input.category.trim(),
      sell_unit_label: input.sellUnitLabel.trim(),
      units_per_sell_unit: input.unitsPerSellUnit,
      pack_amount: input.packAmount,
      pack_base_unit: input.packBaseUnit,
      price_amount: input.priceAmount,
      currency: input.currency,
      moq: input.moq,
      order_step: input.orderStep,
      availability: input.availability,
      is_published: false,
    })
    .select(OFFER_COLUMNS)
    .single();
  return unwrap(data, error);
}

export async function setCatalogOfferPublished(
  client: WorkspaceClient,
  offerId: string,
  isPublished: boolean,
): Promise<CatalogOfferRow> {
  const { data, error } = await client
    .from("catalog_offers")
    .update({ is_published: isPublished })
    .eq("id", offerId)
    .select(OFFER_COLUMNS)
    .single();
  return unwrap(data, error);
}

export async function updateCatalogOfferTerms(
  client: WorkspaceClient,
  organizationId: string,
  offerId: string,
  input: CatalogOfferTerms,
  expectedVersion: number,
): Promise<CatalogOfferRow> {
  if (validateCatalogOfferTerms(input)) throw new WorkspaceError("invalid");
  if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
    throw new WorkspaceError("invalid");
  }
  await assertSupplierCatalogEditAccess(client, organizationId);

  // Clients have no UPDATE grant for price/currency/availability. The narrow
  // version-guarded RPC performs the write after server-side role checks.
  const { data, error } = await client.rpc("update_catalog_offer_terms_versioned", {
    p_organization_id: organizationId,
    p_offer_id: offerId,
    p_price_amount: input.priceAmount,
    p_currency: input.currency ?? "",
    p_availability: input.availability,
    p_expected_version: expectedVersion,
  });
  if (error) throw mapError(error);
  const row = data?.[0];
  if (!row) throw new WorkspaceError("unavailable");
  return row;
}

export interface OrganizationMember {
  readonly user_id: string;
  readonly email: string;
  readonly role: MembershipRole;
  readonly created_at: string;
}
export interface OrganizationInvitation {
  readonly invitation_id: string;
  readonly email: string;
  readonly role: MembershipRole;
  readonly invited_by: string;
  readonly created_at: string;
  readonly expires_at: string;
}

export function canManageOrganization(role: MembershipRole): boolean {
  return role === "owner" || role === "admin";
}

export function generateInvitationToken(): string {
  const bytes = new Uint8Array(32);
  window.crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function invitationLink(token: string): string {
  const url = new URL("/account", window.location.origin);
  url.hash = `invite=${token}`;
  return url.toString();
}

export async function listOrganizationMembers(
  client: WorkspaceClient,
  organizationId: string,
) {
  const { data, error } = await client.rpc("list_organization_members", {
    p_organization_id: organizationId,
  });
  return unwrap(data, error);
}
export async function listOrganizationInvitations(
  client: WorkspaceClient,
  organizationId: string,
) {
  const { data, error } = await client.rpc("list_organization_invitations", {
    p_organization_id: organizationId,
  });
  return unwrap(data, error);
}
export async function createOrganizationInvitation(
  client: WorkspaceClient,
  organizationId: string,
  email: string,
  role: MembershipRole,
  token: string,
) {
  const { data, error } = await client.rpc("create_organization_invitation", {
    p_organization_id: organizationId,
    p_email: email.trim(),
    p_role: role,
    p_token: token,
  });
  const rows = unwrap(data, error);
  if (rows.length !== 1) throw new WorkspaceError("operation_failed");
  return rows[0];
}

function unwrapSuccessfulMutation(data: boolean | null, error: unknown): void {
  const succeeded = unwrap(data, error);
  if (!succeeded) throw new WorkspaceError("operation_failed");
}

export async function revokeOrganizationInvitation(
  client: WorkspaceClient,
  organizationId: string,
  invitationId: string,
) {
  const { data, error } = await client.rpc("revoke_organization_invitation", {
    p_organization_id: organizationId,
    p_invitation_id: invitationId,
  });
  unwrapSuccessfulMutation(data, error);
}
export async function changeOrganizationMemberRole(
  client: WorkspaceClient,
  organizationId: string,
  userId: string,
  role: MembershipRole,
) {
  const { data, error } = await client.rpc("change_organization_member_role", {
    p_organization_id: organizationId,
    p_user_id: userId,
    p_role: role,
  });
  unwrapSuccessfulMutation(data, error);
}
export async function removeOrganizationMember(
  client: WorkspaceClient,
  organizationId: string,
  userId: string,
) {
  const { data, error } = await client.rpc("remove_organization_member", {
    p_organization_id: organizationId,
    p_user_id: userId,
  });
  unwrapSuccessfulMutation(data, error);
}
export async function acceptOrganizationInvitation(
  client: WorkspaceClient,
  token: string,
) {
  const { data, error } = await client.rpc("accept_organization_invitation", {
    p_token: token,
  });
  return unwrap(data, error);
}

export type BuyerProcurementList = BuyerProcurementListRow;
export type BuyerProcurementListItem = BuyerProcurementListItemRow;
export type BuyerProcurementListWithItems = BuyerProcurementListRow & {
  items: BuyerProcurementListItemRow[];
};

export function canReadBuyerProcurement(role: MembershipRole): boolean {
  return role === "owner" || role === "admin" || role === "buyer" || role === "viewer";
}

export function canManageBuyerProcurement(role: MembershipRole): boolean {
  return role === "owner" || role === "admin" || role === "buyer";
}

function assertProcurementListAccess(role: MembershipRole, mutate = false): void {
  if (!(mutate ? canManageBuyerProcurement(role) : canReadBuyerProcurement(role))) {
    throw new WorkspaceError("permission");
  }
}

function normalizeProcurementListName(name: string): string {
  if (typeof name !== "string") throw new WorkspaceError("invalid");
  const normalized = name.trim();
  if (normalized.length < 1 || normalized.length > 120) {
    throw new WorkspaceError("invalid");
  }
  return normalized;
}

function validateProcurementQuantity(quantity: number): void {
  if (
    !Number.isFinite(quantity) ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 1_000_000
  ) {
    throw new WorkspaceError("invalid");
  }
}

const PROCUREMENT_LIST_COLUMNS =
  "id,organization_id,name,created_by,created_at,updated_at" as const;
const PROCUREMENT_ITEM_COLUMNS =
  "id,organization_id,list_id,catalog_offer_id,quantity,created_at,updated_at" as const;

export async function loadBuyerProcurementLists(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
): Promise<BuyerProcurementListWithItems[]> {
  assertProcurementListAccess(role);
  const [listsResult, itemsResult] = await Promise.all([
    client
      .from("buyer_procurement_lists")
      .select(PROCUREMENT_LIST_COLUMNS)
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: true }),
    client
      .from("buyer_procurement_list_items")
      .select(PROCUREMENT_ITEM_COLUMNS)
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: true }),
  ]);
  const lists = unwrap(listsResult.data, listsResult.error);
  const items = unwrap(itemsResult.data, itemsResult.error);
  return lists.map((list) => ({
    ...list,
    items: items.filter((item) => item.list_id === list.id),
  }));
}

export async function createBuyerProcurementList(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
  nameInput: string,
): Promise<BuyerProcurementList> {
  assertProcurementListAccess(role, true);
  const name = normalizeProcurementListName(nameInput);
  const { data, error } = await client
    .from("buyer_procurement_lists")
    .insert({ organization_id: organizationId, name })
    .select(PROCUREMENT_LIST_COLUMNS)
    .single();
  return unwrap(data, error);
}

export async function renameBuyerProcurementList(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
  listId: string,
  nameInput: string,
): Promise<BuyerProcurementList> {
  assertProcurementListAccess(role, true);
  const name = normalizeProcurementListName(nameInput);
  const { data, error } = await client
    .from("buyer_procurement_lists")
    .update({ name })
    .eq("organization_id", organizationId)
    .eq("id", listId)
    .select(PROCUREMENT_LIST_COLUMNS)
    .single();
  return unwrap(data, error);
}

export async function deleteBuyerProcurementList(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
  listId: string,
): Promise<void> {
  assertProcurementListAccess(role, true);
  const { data, error } = await client
    .from("buyer_procurement_lists")
    .delete()
    .eq("organization_id", organizationId)
    .eq("id", listId)
    .select("id")
    .maybeSingle();
  if (error) throw mapError(error);
  if (!data) throw new WorkspaceError("not_found");
}

export async function addBuyerProcurementListItem(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
  listId: string,
  offerId: string,
  quantity: number,
): Promise<BuyerProcurementListItem> {
  assertProcurementListAccess(role, true);
  validateProcurementQuantity(quantity);
  const { data, error } = await client
    .from("buyer_procurement_list_items")
    .insert({
      organization_id: organizationId,
      list_id: listId,
      catalog_offer_id: offerId,
      quantity,
    })
    .select(PROCUREMENT_ITEM_COLUMNS)
    .single();
  return unwrap(data, error);
}

export async function updateBuyerProcurementListItemQuantity(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
  itemId: string,
  quantity: number,
): Promise<BuyerProcurementListItem> {
  assertProcurementListAccess(role, true);
  validateProcurementQuantity(quantity);
  const { data, error } = await client
    .from("buyer_procurement_list_items")
    .update({ quantity })
    .eq("organization_id", organizationId)
    .eq("id", itemId)
    .select(PROCUREMENT_ITEM_COLUMNS)
    .single();
  return unwrap(data, error);
}

export async function removeBuyerProcurementListItem(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
  itemId: string,
): Promise<void> {
  assertProcurementListAccess(role, true);
  const { data, error } = await client
    .from("buyer_procurement_list_items")
    .delete()
    .eq("organization_id", organizationId)
    .eq("id", itemId)
    .select("id")
    .maybeSingle();
  if (error) throw mapError(error);
  if (!data) throw new WorkspaceError("not_found");
}

export type BuyerDraftCart = BuyerDraftCartRow;
export type BuyerDraftCartItem = BuyerDraftCartItemRow;
export type BuyerDraftCartWithItems = BuyerDraftCartRow & {
  items: BuyerDraftCartItemRow[];
};

export type BuyerProcurementRequest = BuyerProcurementRequestRow;
export type BuyerProcurementRequestLine = BuyerProcurementRequestLineRow;
export type BuyerProcurementRequestWithLines = BuyerProcurementRequestRow & {
  lines: BuyerProcurementRequestLineRow[];
};

const BUYER_DRAFT_CART_COLUMNS =
  "id,organization_id,buyer_location_id,source_list_name,created_by,created_at,submitted_at" as const;
const BUYER_DRAFT_CART_ITEM_COLUMNS =
  "id,organization_id,cart_id,catalog_offer_id,quantity,catalog_offer_version,created_at,updated_at" as const;
const BUYER_PROCUREMENT_REQUEST_COLUMNS =
  "id,organization_id,draft_cart_id,buyer_location_id,buyer_location_name,buyer_location_address,buyer_location_delivery_zone,seller_type,request_status,source_list_name,submitted_by,submitted_at" as const;
const BUYER_PROCUREMENT_REQUEST_LINE_COLUMNS =
  "id,organization_id,request_id,catalog_offer_id,quantity,title,sell_unit_label,units_per_sell_unit,pack_amount,pack_base_unit,price_amount,currency,availability,catalog_offer_version,price_observed_at,availability_observed_at,created_at" as const;

export async function loadBuyerProcurementRequests(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
): Promise<BuyerProcurementRequestWithLines[]> {
  assertProcurementListAccess(role);
  const [requestsResult, linesResult] = await Promise.all([
    client
      .from("buyer_procurement_requests")
      .select(BUYER_PROCUREMENT_REQUEST_COLUMNS)
      .eq("organization_id", organizationId)
      .order("submitted_at", { ascending: false }),
    client
      .from("buyer_procurement_request_lines")
      .select(BUYER_PROCUREMENT_REQUEST_LINE_COLUMNS)
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: true }),
  ]);
  const requests = unwrap(requestsResult.data, requestsResult.error);
  const lines = unwrap(linesResult.data, linesResult.error);
  const linesByRequest = new Map<string, BuyerProcurementRequestLineRow[]>();
  for (const line of lines) {
    const requestLines = linesByRequest.get(line.request_id) ?? [];
    requestLines.push(line);
    linesByRequest.set(line.request_id, requestLines);
  }
  return requests.map((request) => ({
    ...request,
    lines: linesByRequest.get(request.id) ?? [],
  }));
}

export async function createBuyerProcurementRequest(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
  cartId: string,
  idempotencyKey: string,
): Promise<string> {
  assertProcurementListAccess(role, true);
  if (!isUuid(cartId) || !isUuid(idempotencyKey)) {
    throw new WorkspaceError("invalid");
  }
  const { data, error } = await client.rpc("create_buyer_procurement_request", {
    p_organization_id: organizationId,
    p_cart_id: cartId,
    p_idempotency_key: idempotencyKey,
  });
  const requestId = unwrap(data, error);
  if (!isUuid(requestId)) throw new WorkspaceError("operation_failed");
  return requestId;
}

export async function loadBuyerDraftCarts(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
): Promise<BuyerDraftCartWithItems[]> {
  assertProcurementListAccess(role);
  const [cartsResult, itemsResult] = await Promise.all([
    client
      .from("buyer_draft_carts")
      .select(BUYER_DRAFT_CART_COLUMNS)
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false }),
    client
      .from("buyer_draft_cart_items")
      .select(BUYER_DRAFT_CART_ITEM_COLUMNS)
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: true }),
  ]);
  const carts = unwrap(cartsResult.data, cartsResult.error);
  const items = unwrap(itemsResult.data, itemsResult.error);
  return carts.map((cart) => ({
    ...cart,
    items: items.filter((item) => item.cart_id === cart.id),
  }));
}

export async function createBuyerDraftCartFromList(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
  sourceListId: string,
): Promise<string> {
  assertProcurementListAccess(role, true);
  const { data, error } = await client.rpc("create_buyer_draft_cart", {
    p_organization_id: organizationId,
    p_source_list_id: sourceListId,
  });
  return unwrap(data, error);
}

export async function updateBuyerDraftCartLocation(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
  cartId: string,
  buyerLocationId: string | null,
): Promise<BuyerDraftCart> {
  assertProcurementListAccess(role, true);
  if (buyerLocationId !== null && !buyerLocationId.trim()) {
    throw new WorkspaceError("invalid");
  }
  const { data, error } = await client
    .from("buyer_draft_carts")
    .update({ buyer_location_id: buyerLocationId })
    .eq("organization_id", organizationId)
    .eq("id", cartId)
    .select(BUYER_DRAFT_CART_COLUMNS)
    .single();
  return unwrap(data, error);
}

export async function updateBuyerDraftCartItemQuantity(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
  itemId: string,
  quantity: number,
): Promise<BuyerDraftCartItem> {
  assertProcurementListAccess(role, true);
  validateProcurementQuantity(quantity);
  const { data, error } = await client.rpc("update_buyer_draft_cart_item_quantity", {
    p_organization_id: organizationId,
    p_item_id: itemId,
    p_quantity: quantity,
  });
  const updatedId = unwrap(data, error);
  if (updatedId !== itemId) throw new WorkspaceError("operation_failed");
  const refreshed = await client
    .from("buyer_draft_cart_items")
    .select(BUYER_DRAFT_CART_ITEM_COLUMNS)
    .eq("organization_id", organizationId)
    .eq("id", itemId)
    .single();
  return unwrap(refreshed.data, refreshed.error);
}

export async function removeBuyerDraftCartItem(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
  itemId: string,
): Promise<void> {
  assertProcurementListAccess(role, true);
  const { data, error } = await client.rpc("delete_buyer_draft_cart_item", {
    p_organization_id: organizationId,
    p_item_id: itemId,
  });
  unwrapSuccessfulMutation(data, error);
}

export async function deleteBuyerDraftCart(
  client: WorkspaceClient,
  organizationId: string,
  role: MembershipRole,
  cartId: string,
): Promise<void> {
  assertProcurementListAccess(role, true);
  const { data, error } = await client
    .from("buyer_draft_carts")
    .delete()
    .eq("organization_id", organizationId)
    .eq("id", cartId)
    .select("id")
    .maybeSingle();
  if (error) throw mapError(error);
  if (!data) throw new WorkspaceError("not_found");
}

// ---------------------------------------------------------------------------
// SEC-PRIVACY-01 / ACC-DELETE-01: account privacy adapters.
//
// Thin wrappers over the request-scoped RPC boundary in
// supabase/migrations/20261202090000_account_privacy_export_and_closure.sql.
// Every check (closed account, membership, owner role) lives in the database;
// these helpers only validate the local input shape and map typed errors.

/** Version of the data notice shown in the privacy panel. */
export const PRIVACY_NOTICE_VERSION = "2026-12-06";

export interface PrivacyDecision {
  readonly noticeVersion: string | null;
  readonly noticeAcknowledged: boolean | null;
  readonly optionalContactConsent: boolean | null;
  readonly decidedAt: string | null;
  readonly closed: boolean;
  readonly deletionMode: "deleted" | "pseudonymized" | null;
}

export interface AccountClosureResult {
  readonly mode: "deleted" | "pseudonymized";
  readonly archivedOrganizationIds: readonly string[];
  /** Sole-owner organizations anonymized by closure, archived earlier or not. */
  readonly anonymizedOrganizationIds: readonly string[];
}

function validatePrivacyReason(reason: string): string {
  const normalized = reason.trim();
  if (normalized.length < 3 || normalized.length > 1000) {
    throw new WorkspaceError("invalid");
  }
  return normalized;
}

export async function loadPrivacyStatus(
  client: WorkspaceClient,
): Promise<PrivacyDecision | null> {
  const { data, error } = await client.rpc("my_privacy_status");
  const rows = unwrap(data, error);
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const row = rows[0];
  if (!row) return null;
  return {
    noticeVersion: row.notice_version,
    noticeAcknowledged: row.notice_acknowledged,
    optionalContactConsent: row.optional_contact_consent,
    decidedAt: row.decided_at,
    closed: row.disabled_at !== null,
    deletionMode: row.deletion_mode,
  };
}

export async function recordDataNoticeDecision(
  client: WorkspaceClient,
  noticeAcknowledged: boolean,
  optionalContactConsent: boolean,
): Promise<void> {
  const { error } = await client.rpc("record_data_notice_decision", {
    p_notice_version: PRIVACY_NOTICE_VERSION,
    p_notice_acknowledged: noticeAcknowledged,
    p_optional_contact_consent: optionalContactConsent,
  });
  if (error) throw mapError(error);
}

export async function exportMyData(client: WorkspaceClient): Promise<Json> {
  const { data, error } = await client.rpc("export_my_data");
  if (error) throw mapError(error);
  if (data === null || data === undefined) throw new WorkspaceError("unavailable");
  return data;
}

export async function closeMyAccount(
  client: WorkspaceClient,
  reason: string,
): Promise<AccountClosureResult> {
  const normalizedReason = validatePrivacyReason(reason);
  const { data, error } = await client.rpc("close_my_account", {
    p_reason: normalizedReason,
  });
  if (error) throw mapError(error);
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new WorkspaceError("operation_failed");
  }
  const mode: unknown = data.mode;
  const archivedOrganizationIds: unknown = data.archived_organization_ids;
  const anonymizedOrganizationIds: unknown = data.anonymized_organization_ids;
  if (mode !== "deleted" && mode !== "pseudonymized") {
    throw new WorkspaceError("operation_failed");
  }
  return {
    mode,
    archivedOrganizationIds: Array.isArray(archivedOrganizationIds)
      ? archivedOrganizationIds.filter((id): id is string => typeof id === "string")
      : [],
    anonymizedOrganizationIds: Array.isArray(anonymizedOrganizationIds)
      ? anonymizedOrganizationIds.filter((id): id is string => typeof id === "string")
      : [],
  };
}

export async function transferOrganizationOwnership(
  client: WorkspaceClient,
  organizationId: string,
  newOwnerUserId: string,
  reason: string,
): Promise<void> {
  const normalizedReason = validatePrivacyReason(reason);
  const { data, error } = await client.rpc("transfer_organization_ownership", {
    p_organization_id: organizationId,
    p_new_owner_user_id: newOwnerUserId,
    p_reason: normalizedReason,
  });
  if (error) throw mapError(error);
  if (data !== true) throw new WorkspaceError("operation_failed");
}

export async function archiveOrganization(
  client: WorkspaceClient,
  organizationId: string,
  reason: string,
): Promise<void> {
  const normalizedReason = validatePrivacyReason(reason);
  const { data, error } = await client.rpc("archive_organization", {
    p_organization_id: organizationId,
    p_reason: normalizedReason,
  });
  if (error) throw mapError(error);
  if (data !== true) throw new WorkspaceError("operation_failed");
}
