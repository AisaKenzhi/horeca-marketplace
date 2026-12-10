-- Versioned supplier catalog term edits.
--
-- The browser has no client UPDATE grant for price/currency/availability, so
-- the existing updateCatalogOfferTerms path cannot work against a real local
-- database. This narrow SECURITY DEFINER worker performs the write after an
-- explicit tenant/role check and an expectedVersion guard. The existing
-- before-update trigger bumps version and observes freshness timestamps.

create or replace function public.update_catalog_offer_terms_versioned(
  p_organization_id uuid,
  p_offer_id uuid,
  p_price_amount numeric,
  p_currency text,
  p_availability text,
  p_expected_version integer
)
returns table (
  id uuid,
  supplier_organization_id uuid,
  product_id uuid,
  supplier_sku text,
  title text,
  category text,
  sell_unit_label text,
  units_per_sell_unit integer,
  pack_amount numeric,
  pack_base_unit text,
  price_amount numeric,
  currency text,
  moq integer,
  order_step integer,
  availability text,
  price_valid_until timestamptz,
  is_published boolean,
  price_observed_at timestamptz,
  availability_observed_at timestamptz,
  version integer,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.catalog_offers;
  v_currency text := nullif(btrim(coalesce(p_currency, '')), '');
begin
  if not private.has_org_role(
    p_organization_id,
    array['owner', 'admin', 'catalog_operator']::text[]
  ) then
    raise exception using errcode = '42501', message = 'catalog edit role required';
  end if;

  if p_expected_version is null or p_expected_version < 1
     or p_availability not in ('in_stock','low_stock','out_of_stock','on_request','unknown') then
    raise exception using errcode = '23514', message = 'invalid catalog terms';
  end if;

  if p_price_amount is null then
    if v_currency is not null then
      raise exception using errcode = '23514', message = 'currency requires a price';
    end if;
  elsif p_price_amount <= 0 or v_currency is null or v_currency !~ '^[A-Z]{3}$' then
    raise exception using errcode = '23514', message = 'invalid price or currency';
  end if;

  update public.catalog_offers as offer
     set price_amount = p_price_amount,
         currency = v_currency,
         availability = p_availability
   where offer.id = p_offer_id
     and offer.supplier_organization_id = p_organization_id
     and offer.version = p_expected_version
  returning * into v_row;

  if not found then
    raise exception using errcode = '40001', message = 'catalog offer version changed';
  end if;

  return query select
    v_row.id, v_row.supplier_organization_id, v_row.product_id, v_row.supplier_sku,
    v_row.title, v_row.category, v_row.sell_unit_label, v_row.units_per_sell_unit,
    v_row.pack_amount, v_row.pack_base_unit, v_row.price_amount, v_row.currency,
    v_row.moq, v_row.order_step, v_row.availability, v_row.price_valid_until,
    v_row.is_published, v_row.price_observed_at, v_row.availability_observed_at,
    v_row.version, v_row.created_at, v_row.updated_at;
end;
$$;

revoke all on function public.update_catalog_offer_terms_versioned(uuid, uuid, numeric, text, text, integer) from public, anon;
grant execute on function public.update_catalog_offer_terms_versioned(uuid, uuid, numeric, text, text, integer) to authenticated;

comment on function public.update_catalog_offer_terms_versioned(uuid, uuid, numeric, text, text, integer) is
  'Version-guarded supplier term edit; observations and version bump are maintained by the existing trigger.';
