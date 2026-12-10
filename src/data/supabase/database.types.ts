export type Json =
  string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type OrganizationType = "buyer" | "supplier";
export type MembershipRole =
  | "owner"
  | "admin"
  | "buyer"
  | "viewer"
  | "receiver"
  | "catalog_operator"
  | "order_operator";
export type VerificationStatus = "draft" | "pending" | "approved" | "rejected";
export type CatalogAvailability =
  "in_stock" | "low_stock" | "out_of_stock" | "on_request" | "unknown";
export type PackBaseUnit = "kg" | "l" | "piece";

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type OrganizationRow = {
  id: string;
  name: string;
  organization_type: OrganizationType;
  created_by: string;
  created_at: string;
  archived_at: string | null;
  archive_reason: string | null;
};

export type PrivacyDeletionMode = "deleted" | "pseudonymized";

export type PrivacyStatusRow = {
  notice_version: string | null;
  notice_acknowledged: boolean | null;
  optional_contact_consent: boolean | null;
  decided_at: string | null;
  disabled_at: string | null;
  pseudonymized_at: string | null;
  deletion_mode: PrivacyDeletionMode | null;
};

export type OrganizationMembershipRow = {
  id: string;
  organization_id: string;
  user_id: string;
  role: MembershipRole;
  created_at: string;
};

export type BuyerLocationRow = {
  id: string;
  organization_id: string;
  name: string;
  address: string;
  delivery_zone: string | null;
  created_at: string;
};

export type SupplierProfileRow = {
  organization_id: string;
  display_name: string;
  verification_status: VerificationStatus;
  created_at: string;
};

export type CatalogOfferRow = {
  id: string;
  supplier_organization_id: string;
  product_id: string | null;
  supplier_sku: string;
  title: string;
  category: string;
  sell_unit_label: string;
  units_per_sell_unit: number;
  pack_amount: number;
  pack_base_unit: PackBaseUnit;
  price_amount: number | null;
  currency: string | null;
  moq: number;
  order_step: number;
  availability: CatalogAvailability;
  price_valid_until: string | null;
  is_published: boolean;
  price_observed_at: string;
  availability_observed_at: string;
  version: number;
  created_at: string;
  updated_at: string;
};

export type BuyerProcurementListRow = {
  id: string;
  organization_id: string;
  name: string;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type BuyerProcurementListItemRow = {
  id: string;
  organization_id: string;
  list_id: string;
  catalog_offer_id: string;
  quantity: number;
  created_at: string;
  updated_at: string;
};

export type BuyerDraftCartRow = {
  id: string;
  organization_id: string;
  buyer_location_id: string | null;
  source_list_name: string;
  created_by: string;
  created_at: string;
  submitted_at: string | null;
};

export type BuyerDraftCartItemRow = {
  id: string;
  organization_id: string;
  cart_id: string;
  catalog_offer_id: string;
  quantity: number;
  catalog_offer_version: number;
  created_at: string;
  updated_at: string;
};

export type BuyerProcurementRequestRow = {
  id: string;
  organization_id: string;
  draft_cart_id: string;
  buyer_location_id: string;
  buyer_location_name: string;
  buyer_location_address: string;
  buyer_location_delivery_zone: string | null;
  seller_type: "platform";
  request_status: "submitted";
  source_list_name: string;
  submitted_by: string;
  submitted_at: string;
};

export type BuyerProcurementRequestLineRow = {
  id: string;
  organization_id: string;
  request_id: string;
  catalog_offer_id: string;
  quantity: number;
  title: string;
  sell_unit_label: string;
  units_per_sell_unit: number;
  pack_amount: number;
  pack_base_unit: PackBaseUnit;
  price_amount: number;
  currency: string;
  availability: "in_stock";
  catalog_offer_version: number;
  price_observed_at: string;
  availability_observed_at: string;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      organizations: Table<
        OrganizationRow,
        {
          name: string;
          organization_type: OrganizationType;
          created_by: string;
        },
        never
      >;
      organization_memberships: Table<OrganizationMembershipRow, never, never>;
      buyer_locations: Table<
        BuyerLocationRow,
        {
          organization_id: string;
          name: string;
          address: string;
          delivery_zone?: string | null;
        },
        Partial<Pick<BuyerLocationRow, "name" | "address" | "delivery_zone">>
      >;
      supplier_profiles: Table<
        SupplierProfileRow,
        {
          organization_id: string;
          display_name: string;
        },
        Partial<Pick<SupplierProfileRow, "display_name">>
      >;
      catalog_offers: Table<
        CatalogOfferRow,
        {
          supplier_organization_id: string;
          product_id?: never;
          supplier_sku: string;
          title: string;
          category: string;
          sell_unit_label: string;
          units_per_sell_unit: number;
          pack_amount: number | string;
          pack_base_unit: PackBaseUnit;
          price_amount?: number | string | null;
          currency?: string | null;
          moq: number;
          order_step: number;
          availability?: CatalogAvailability;
          price_valid_until?: string | null;
          is_published?: boolean;
        },
        Partial<
          Pick<
            CatalogOfferRow,
            "is_published" | "price_amount" | "currency" | "availability"
          >
        >
      >;
      buyer_procurement_lists: Table<
        BuyerProcurementListRow,
        { organization_id: string; name: string; created_by?: string },
        Partial<Pick<BuyerProcurementListRow, "name">>
      >;
      buyer_procurement_list_items: Table<
        BuyerProcurementListItemRow,
        {
          organization_id: string;
          list_id: string;
          catalog_offer_id: string;
          quantity: number;
        },
        Partial<Pick<BuyerProcurementListItemRow, "quantity">>
      >;
      buyer_draft_carts: Table<
        BuyerDraftCartRow,
        {
          organization_id: string;
          source_list_name: string;
          created_by?: string;
          buyer_location_id?: string | null;
        },
        Partial<Pick<BuyerDraftCartRow, "buyer_location_id">>
      >;
      buyer_draft_cart_items: Table<
        BuyerDraftCartItemRow,
        {
          organization_id: string;
          cart_id: string;
          catalog_offer_id: string;
          quantity: number;
          catalog_offer_version: number;
        },
        Partial<Pick<BuyerDraftCartItemRow, "quantity">>
      >;
      buyer_procurement_requests: Table<BuyerProcurementRequestRow, never, never>;
      buyer_procurement_request_lines: Table<
        BuyerProcurementRequestLineRow,
        never,
        never
      >;
    };
    Views: { [_ in never]: never };
    Functions: {
      list_organization_members: {
        Args: { p_organization_id: string };
        Returns: {
          user_id: string;
          email: string;
          role: MembershipRole;
          created_at: string;
        }[];
      };
      list_organization_invitations: {
        Args: { p_organization_id: string };
        Returns: {
          invitation_id: string;
          email: string;
          role: MembershipRole;
          invited_by: string;
          created_at: string;
          expires_at: string;
        }[];
      };
      create_organization_invitation: {
        Args: {
          p_organization_id: string;
          p_email: string;
          p_role: MembershipRole;
          p_token: string;
        };
        Returns: { invitation_id: string; expires_at: string }[];
      };
      revoke_organization_invitation: {
        Args: { p_organization_id: string; p_invitation_id: string };
        Returns: boolean;
      };
      change_organization_member_role: {
        Args: { p_organization_id: string; p_user_id: string; p_role: MembershipRole };
        Returns: boolean;
      };
      remove_organization_member: {
        Args: { p_organization_id: string; p_user_id: string };
        Returns: boolean;
      };
      accept_organization_invitation: { Args: { p_token: string }; Returns: string };
      create_buyer_draft_cart: {
        Args: { p_organization_id: string; p_source_list_id: string };
        Returns: string;
      };
      create_buyer_procurement_request: {
        Args: {
          p_organization_id: string;
          p_cart_id: string;
          p_idempotency_key: string;
        };
        Returns: string;
      };
      update_buyer_draft_cart_item_quantity: {
        Args: {
          p_organization_id: string;
          p_item_id: string;
          p_quantity: number;
        };
        Returns: string;
      };
      delete_buyer_draft_cart_item: {
        Args: { p_organization_id: string; p_item_id: string };
        Returns: boolean;
      };
      preview_supplier_catalog_import: {
        Args: {
          p_organization_id: string;
          p_idempotency_key: string;
          p_rows: Json;
        };
        Returns: Json;
      };
      apply_supplier_catalog_import: {
        Args: { p_organization_id: string; p_import_id: string };
        Returns: Json;
      };
      update_catalog_offer_terms_versioned: {
        Args: {
          p_organization_id: string;
          p_offer_id: string;
          p_price_amount: number | null;
          p_currency: string;
          p_availability: string;
          p_expected_version: number;
        };
        Returns: CatalogOfferRow[];
      };
      list_supplier_suborders: {
        Args: { p_supplier_organization_id: string };
        Returns: {
          supplier_suborder_id: string;
          status: string;
          workflow_version: number;
          current_terms_version: number;
          terms_reason: string | null;
          response_deadline_at: string | null;
          created_at: string;
          updated_at: string;
          lines: Json;
        }[];
      };
      list_buyer_supplier_suborder_workflows: {
        Args: { p_buyer_organization_id: string; p_buyer_request_id: string };
        Returns: {
          supplier_suborder_id: string;
          status: string;
          workflow_version: number;
          current_terms_version: number;
          terms_reason: string | null;
          response_deadline_at: string | null;
          created_at: string;
          updated_at: string;
          lines: Json;
        }[];
      };
      accept_supplier_suborder: {
        Args: {
          p_supplier_organization_id: string;
          p_supplier_suborder_id: string;
          p_expected_version: number;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      reject_supplier_suborder: {
        Args: {
          p_supplier_organization_id: string;
          p_supplier_suborder_id: string;
          p_reason: string;
          p_expected_version: number;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      propose_supplier_suborder_version: {
        Args: {
          p_supplier_organization_id: string;
          p_supplier_suborder_id: string;
          p_reason: string;
          p_response_deadline_at: string;
          p_lines: Json;
          p_expected_version: number;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      accept_buyer_supplier_suborder_version: {
        Args: {
          p_buyer_organization_id: string;
          p_supplier_suborder_id: string;
          p_terms_version: number;
          p_expected_version: number;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      reject_buyer_supplier_suborder_version: {
        Args: {
          p_buyer_organization_id: string;
          p_supplier_suborder_id: string;
          p_terms_version: number;
          p_reason: string;
          p_expected_version: number;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      is_platform_moderator: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      list_pending_supplier_profiles: {
        Args: Record<PropertyKey, never>;
        Returns: {
          organization_id: string;
          display_name: string;
          verification_status: string;
          submission_id: string | null;
          created_at: string;
        }[];
      };
      decide_supplier_verification: {
        Args: {
          p_organization_id: string;
          p_decision: string;
          p_reason: string;
          p_submission_id: string | null;
        };
        Returns: string;
      };
      latest_supplier_profile_review: {
        Args: { p_organization_id: string };
        Returns: {
          decision: string;
          reason: string;
          decided_at: string;
        }[];
      };
      submit_supplier_profile_for_review: {
        Args: { p_organization_id: string };
        Returns: boolean;
      };
      list_support_cases: {
        Args: Record<PropertyKey, never>;
        Returns: {
          case_id: string;
          reference: string;
          category: string;
          status: string;
          summary: string;
          version: number;
          created_at: string;
          updated_at: string | null;
        }[];
      };
      get_support_case: {
        Args: { p_case_id: string };
        Returns: {
          case_id: string;
          reference: string;
          category: string;
          status: string;
          summary: string;
          version: number;
          created_at: string;
          updated_at: string | null;
        }[];
      };
      list_support_case_events: {
        Args: { p_case_id: string };
        Returns: {
          event_id: string;
          event_seq: number;
          event_type: string;
          status: string | null;
          reason: string;
          corrects_event_id: string | null;
          actor_role: string;
          created_at: string;
        }[];
      };
      open_support_case: {
        Args: {
          p_reference: string;
          p_category: string;
          p_summary: string;
          p_reason: string;
          p_idempotency_key: string;
        };
        Returns: string;
      };
      add_support_case_note: {
        Args: { p_case_id: string; p_note: string; p_expected_version: number };
        Returns: string;
      };
      change_support_case_status: {
        Args: {
          p_case_id: string;
          p_status: string;
          p_reason: string;
          p_expected_version: number;
        };
        Returns: string;
      };
      record_support_case_compensation: {
        Args: {
          p_case_id: string;
          p_corrects_event_id: string;
          p_reason: string;
          p_expected_version: number;
        };
        Returns: string;
      };
      my_privacy_status: {
        Args: Record<PropertyKey, never>;
        Returns: PrivacyStatusRow[];
      };
      record_data_notice_decision: {
        Args: {
          p_notice_version: string;
          p_notice_acknowledged: boolean;
          p_optional_contact_consent: boolean;
        };
        Returns: string;
      };
      export_my_data: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      close_my_account: {
        Args: { p_reason: string };
        Returns: Json;
      };
      transfer_organization_ownership: {
        Args: {
          p_organization_id: string;
          p_new_owner_user_id: string;
          p_reason: string;
        };
        Returns: boolean;
      };
      archive_organization: {
        Args: { p_organization_id: string; p_reason: string };
        Returns: boolean;
      };
      list_my_notifications: {
        Args: {
          p_before_created_at?: string | null;
          p_before_id?: string | null;
          p_limit?: number;
        };
        Returns: {
          notification_id: string;
          tenant_id: string;
          tenant_name: string;
          event_type: string;
          object_type: string;
          object_id: string;
          object_version: number;
          deep_link: string;
          optional: boolean;
          state: string;
          attempts: number;
          read_at: string | null;
          created_at: string;
        }[];
      };
      my_notification_unread_count: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      mark_my_notification_read: {
        Args: { p_notification_id: string };
        Returns: boolean;
      };
      mark_all_my_notifications_read: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      list_notification_outbox: {
        Args: {
          p_active_only?: boolean;
          p_before_created_at?: string | null;
          p_before_id?: string | null;
          p_limit?: number;
        };
        Returns: {
          notification_id: string;
          tenant_id: string;
          event_type: string;
          object_type: string;
          object_id: string;
          object_version: number;
          recipient_role: string;
          optional: boolean;
          state: string;
          attempts: number;
          next_attempt_delay_ms: number | null;
          last_error: string | null;
          created_at: string;
        }[];
      };
      acknowledge_notification_delivery: {
        Args: { p_notification_id: string; p_expected_attempts: number };
        Returns: boolean;
      };
      record_notification_failure: {
        Args: {
          p_notification_id: string;
          p_expected_attempts: number;
          p_reason: string;
        };
        Returns: Json;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
