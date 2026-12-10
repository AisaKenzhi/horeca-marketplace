-- Early (non-consuming) abuse checks for the side-effecting account-path RPCs.
--
-- The write-boundary triggers in 20261203130000_local_abuse_limits.sql remain
-- the authoritative consumer: they are atomic and cover every code path,
-- including direct calls to the private workers. This migration adds a
-- non-consuming peek so an over-limit call fails fast BEFORE the RPC parses a
-- large CSV payload or takes catalog/cart row locks. The peek is placed after
-- each worker's idempotent replay lookup, so a retry of an already-completed
-- attempt is never punished by the limiter (matching the demo-path contract).

-- Peek the same rate + quota pair as the triggers without touching counters:
-- raise 53400 when the current windows are already exhausted, do nothing
-- otherwise. Missing window rows read as zero. No writes, no prune, no locks.
create or replace function private.peek_local_abuse_limit(
  p_scope text,
  p_rate_max integer,
  p_rate_window_seconds integer,
  p_quota_max integer,
  p_quota_window_seconds integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_rate_start timestamptz;
  v_quota_start timestamptz;
  v_rate_hits integer;
  v_quota_hits integer;
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'not authorized';
  end if;
  if p_scope is null or p_scope !~ '^[a-z][a-z0-9_]{2,63}$' then
    raise exception using errcode = '22023', message = 'invalid abuse scope';
  end if;
  if p_rate_max is null or p_rate_max not between 1 and 1000000
     or p_quota_max is null or p_quota_max not between 1 and 1000000 then
    raise exception using errcode = '22023', message = 'invalid abuse limit';
  end if;
  if p_rate_window_seconds is null
     or p_rate_window_seconds not between 1 and 604800
     or p_quota_window_seconds is null
     or p_quota_window_seconds not between p_rate_window_seconds and 604800 then
    raise exception using errcode = '22023', message = 'invalid abuse window';
  end if;

  v_rate_start := pg_catalog.to_timestamp(
    pg_catalog.floor(
      extract(epoch from v_now) / p_rate_window_seconds
    ) * p_rate_window_seconds
  );
  v_quota_start := pg_catalog.to_timestamp(
    pg_catalog.floor(
      extract(epoch from v_now) / p_quota_window_seconds
    ) * p_quota_window_seconds
  );

  select coalesce(max(window_row.hits), 0) into v_rate_hits
    from private.local_abuse_windows as window_row
   where window_row.scope = p_scope || '_rate'
     and window_row.actor_id = v_uid
     and window_row.window_start = v_rate_start;
  select coalesce(max(window_row.hits), 0) into v_quota_hits
    from private.local_abuse_windows as window_row
   where window_row.scope = p_scope || '_quota'
     and window_row.actor_id = v_uid
     and window_row.window_start = v_quota_start;

  if v_rate_hits + 1 > p_rate_max then
    raise exception using errcode = '53400', message = 'local_rate_limit_exceeded';
  end if;
  if v_quota_hits + 1 > p_quota_max then
    raise exception using errcode = '53400', message = 'local_rate_limit_exceeded';
  end if;
end;
$$;

comment on function private.peek_local_abuse_limit(text, integer, integer, integer, integer) is
  'Non-consuming early check of the same rate + quota pair as the write-boundary triggers. Raises 53400 when exhausted; never changes counters. Not granted to clients.';

revoke all on function private.peek_local_abuse_limit(text, integer, integer, integer, integer)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The three workers below are re-created verbatim from their defining
-- migrations (20261124011812_supplier_catalog_imports.sql,
-- 20261124074719_buyer_platform_procurement_requests.sql) with exactly one
-- addition each: a peek call right after the idempotent replay lookup, before
-- any payload parsing, row locking or catalog writes. Grants and ownership are
-- preserved by CREATE OR REPLACE.
-- ---------------------------------------------------------------------------
create or replace function private.preview_supplier_catalog_import_worker(
  p_organization_id uuid,
  p_idempotency_key uuid,
  p_rows jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text;
  v_supplier_status text;
  v_fingerprint text;
  v_job public.supplier_catalog_imports%rowtype;
  v_preview jsonb := '[]'::jsonb;
  v_row jsonb;
  v_values jsonb;
  v_errors jsonb;
  v_changes jsonb;
  v_sku text;
  v_title text;
  v_category text;
  v_sell_unit text;
  v_pack_unit text;
  v_availability text;
  v_action text;
  v_row_number integer;
  v_existing public.catalog_offers%rowtype;
  v_exists boolean;
  v_count integer := 0;
  v_duplicate_count integer;
  v_blocked boolean := false;
  v_summary jsonb;
  v_numeric numeric;
  v_field record;
  v_error_item jsonb;
begin
  if v_uid is null or p_organization_id is null or p_idempotency_key is null then
    raise exception using errcode = '42501', message = 'not authorized';
  end if;

  select membership.role
  into v_role
  from public.organization_memberships as membership
  where membership.organization_id = p_organization_id
    and membership.user_id = v_uid
    and membership.role in ('owner', 'admin', 'catalog_operator')
  for share;
  if not found then
    raise exception using errcode = '42501', message = 'not authorized';
  end if;

  select profile.verification_status
  into v_supplier_status
  from public.supplier_profiles as profile
  join public.organizations as organization
    on organization.id = profile.organization_id
  where profile.organization_id = p_organization_id
    and organization.organization_type = 'supplier'
  for share of profile;
  if not found or v_supplier_status is null
     or v_supplier_status not in ('pending', 'approved') then
    raise exception using errcode = '42501', message = 'not authorized';
  end if;

  -- The 512 KB UI cap applies to raw CSV; normalized JSON repeats field names and
  -- row metadata and may escape cell text. Keep a strict 4 MB RPC-envelope cap.
  if pg_catalog.jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception using errcode = '23514', message = 'invalid import payload';
  elsif pg_catalog.jsonb_array_length(p_rows) < 1
     or pg_catalog.jsonb_array_length(p_rows) > 2000
     or pg_catalog.octet_length(p_rows::text) > 4000000 then
    raise exception using errcode = '23514', message = 'invalid import payload';
  end if;

  v_fingerprint := pg_catalog.md5(p_rows::text);
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(p_organization_id::text),
    pg_catalog.hashtext(p_idempotency_key::text)
  );

  select *
  into v_job
  from public.supplier_catalog_imports as job
  where job.supplier_organization_id = p_organization_id
    and job.idempotency_key = p_idempotency_key
  for update;

  if found then
    if v_job.payload_fingerprint <> v_fingerprint then
      raise exception using errcode = 'P0001', message = 'idempotency key conflict';
    end if;
    return pg_catalog.jsonb_build_object(
      'import_id', v_job.id,
      'status', v_job.status,
      'summary', v_job.preview -> 'summary',
      'rows', v_job.preview -> 'rows'
    );
  end if;

  -- Fail fast before parsing the payload: an over-limit actor is rejected
  -- without the row work. The write-boundary trigger stays authoritative and
  -- the idempotent replay above never reaches this point.
  perform private.peek_local_abuse_limit('catalog_import_preview', 20, 60, 400, 86400);

  for v_row in
    select input_row.value
    from pg_catalog.jsonb_array_elements(p_rows) as input_row(value)
  loop
    v_count := v_count + 1;
    v_values := null;
    v_sku := null;
    v_title := null;
    v_category := null;
    v_sell_unit := null;
    v_pack_unit := null;
    v_availability := null;
    v_row_number := null;
    v_exists := false;
    v_action := 'error';
    v_changes := '[]'::jsonb;

    if pg_catalog.jsonb_typeof(v_row) <> 'object' then
      v_errors := pg_catalog.jsonb_build_array('malformed_row');
    elsif (select pg_catalog.count(*) from pg_catalog.jsonb_object_keys(v_row)) <> 3
       or not (v_row ?& array['row_number', 'values', 'client_errors']) then
      v_errors := pg_catalog.jsonb_build_array('malformed_row');
    else
      v_errors := '[]'::jsonb;
      if pg_catalog.jsonb_typeof(v_row -> 'client_errors') <> 'array' then
        v_errors := v_errors || pg_catalog.jsonb_build_array('malformed_client_errors');
      else
        for v_error_item in
          select item.value
          from pg_catalog.jsonb_array_elements(v_row -> 'client_errors') as item(value)
        loop
          if pg_catalog.jsonb_typeof(v_error_item) <> 'string' then
            v_errors := v_errors || pg_catalog.jsonb_build_array('malformed_client_error');
          else
            v_errors := v_errors || pg_catalog.jsonb_build_array(v_error_item #>> '{}');
          end if;
        end loop;
      end if;

      if pg_catalog.jsonb_typeof(v_row -> 'row_number') <> 'number'
         or coalesce(v_row ->> 'row_number', '') !~ '^[1-9][0-9]{0,5}$' then
        v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_row_number');
      else
        v_row_number := (v_row ->> 'row_number')::integer;
      end if;

      v_values := v_row -> 'values';
      if pg_catalog.jsonb_typeof(v_values) <> 'object' then
        v_errors := v_errors || pg_catalog.jsonb_build_array('malformed_values');
      elsif (select pg_catalog.count(*) from pg_catalog.jsonb_object_keys(v_values)) <> 12
         or not (v_values ?& array[
           'sku', 'title', 'category', 'sell_unit_label', 'units_per_sell_unit',
           'pack_amount', 'pack_base_unit', 'price_amount', 'currency', 'moq',
           'order_step', 'availability'
         ]) then
        v_errors := v_errors || pg_catalog.jsonb_build_array('missing_or_extra_fields');
      else
        for v_field in
          select item.key, item.value
          from pg_catalog.jsonb_each(v_values) as item(key, value)
        loop
          if pg_catalog.jsonb_typeof(v_field.value) <> 'string' then
            v_errors := v_errors || pg_catalog.jsonb_build_array('field_must_be_text');
          end if;
        end loop;

        v_sku := v_values ->> 'sku';
        v_title := v_values ->> 'title';
        v_category := v_values ->> 'category';
        v_sell_unit := v_values ->> 'sell_unit_label';
        v_pack_unit := v_values ->> 'pack_base_unit';
        v_availability := coalesce(nullif(v_values ->> 'availability', ''), 'unknown');

        if v_sku is null or v_sku <> pg_catalog.btrim(v_sku)
           or pg_catalog.char_length(pg_catalog.btrim(coalesce(v_sku, ''))) not between 1 and 80 then
          v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_sku');
        end if;
        if v_title is null or pg_catalog.char_length(pg_catalog.btrim(v_title)) not between 1 and 180 then
          v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_title');
        end if;
        if v_category is null or pg_catalog.char_length(pg_catalog.btrim(v_category)) not between 1 and 80 then
          v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_category');
        end if;
        if v_sell_unit is null or pg_catalog.char_length(pg_catalog.btrim(v_sell_unit)) not between 1 and 120 then
          v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_sell_unit');
        end if;

        if coalesce(v_values ->> 'units_per_sell_unit', '') !~ '^[0-9]{1,10}$' then
          v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_integer');
        else
          v_numeric := (v_values ->> 'units_per_sell_unit')::numeric;
          if v_numeric not between 1 and 2147483647 then
            v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_integer');
          end if;
        end if;
        if coalesce(v_values ->> 'moq', '') !~ '^[0-9]{1,10}$' then
          v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_integer');
        else
          v_numeric := (v_values ->> 'moq')::numeric;
          if v_numeric not between 1 and 2147483647 then
            v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_integer');
          end if;
        end if;
        if coalesce(v_values ->> 'order_step', '') !~ '^[0-9]{1,10}$' then
          v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_integer');
        else
          v_numeric := (v_values ->> 'order_step')::numeric;
          if v_numeric not between 1 and 2147483647 then
            v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_integer');
          end if;
        end if;

        if coalesce(v_values ->> 'pack_amount', '') !~ '^[0-9]{1,9}(\.[0-9]{1,3})?$' then
          v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_pack_amount');
        else
          v_numeric := (v_values ->> 'pack_amount')::numeric;
          if v_numeric <= 0 then
            v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_pack_amount');
          end if;
        end if;
        if coalesce(v_pack_unit, '') not in ('kg', 'l', 'piece') then
          v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_pack_unit');
        end if;
        if v_availability not in ('in_stock', 'low_stock', 'out_of_stock', 'on_request', 'unknown') then
          v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_availability');
        end if;
        if coalesce(v_values ->> 'price_amount', '') !~ '^[0-9]{1,12}(\.[0-9]{1,4})?$' then
          v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_price');
        else
          v_numeric := (v_values ->> 'price_amount')::numeric;
          if v_numeric <= 0 then
            v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_price');
          end if;
        end if;
        if coalesce(v_values ->> 'currency', '') !~ '^[A-Z]{3}$' then
          v_errors := v_errors || pg_catalog.jsonb_build_array('invalid_currency');
        end if;
      end if;
    end if;

    if v_sku is not null then
      select pg_catalog.count(*)
      into v_duplicate_count
      from pg_catalog.jsonb_array_elements(p_rows) as input_row(value)
      where input_row.value -> 'values' ->> 'sku' = v_sku;
      if v_duplicate_count > 1 then
        v_errors := v_errors || pg_catalog.jsonb_build_array('duplicate_sku');
      end if;
    end if;

    if pg_catalog.jsonb_array_length(v_errors) > 0 then
      v_action := 'error';
    else
      select *
      into v_existing
      from public.catalog_offers as offer
      where offer.supplier_organization_id = p_organization_id
        and offer.supplier_sku = v_sku;
      v_exists := found;

      if not v_exists then
        v_action := 'create';
        v_changes := pg_catalog.jsonb_build_array('Новая позиция');
      else
        if v_existing.title is distinct from v_title then
          v_changes := v_changes || pg_catalog.jsonb_build_array(
            'Название: ' || v_existing.title || ' → ' || v_title
          );
        end if;
        if v_existing.category is distinct from v_category then
          v_changes := v_changes || pg_catalog.jsonb_build_array(
            'Категория: ' || v_existing.category || ' → ' || v_category
          );
        end if;
        if v_existing.sell_unit_label is distinct from v_sell_unit then
          v_changes := v_changes || pg_catalog.jsonb_build_array(
            'Продаваемая единица: ' || v_existing.sell_unit_label || ' → ' || v_sell_unit
          );
        end if;
        if v_existing.units_per_sell_unit is distinct from (v_values ->> 'units_per_sell_unit')::integer then
          v_changes := v_changes || pg_catalog.jsonb_build_array('Количество единиц в продаже изменено');
        end if;
        if v_existing.pack_amount is distinct from (v_values ->> 'pack_amount')::numeric then
          v_changes := v_changes || pg_catalog.jsonb_build_array('Размер упаковки изменён');
        end if;
        if v_existing.pack_base_unit is distinct from v_pack_unit then
          v_changes := v_changes || pg_catalog.jsonb_build_array('Базовая единица упаковки изменена');
        end if;
        if v_existing.price_amount is distinct from (v_values ->> 'price_amount')::numeric then
          v_changes := v_changes || pg_catalog.jsonb_build_array('Цена изменена');
        end if;
        if v_existing.currency is distinct from (v_values ->> 'currency') then
          v_changes := v_changes || pg_catalog.jsonb_build_array('Валюта изменена');
        end if;
        if v_existing.moq is distinct from (v_values ->> 'moq')::integer then
          v_changes := v_changes || pg_catalog.jsonb_build_array('Минимальный заказ изменён');
        end if;
        if v_existing.order_step is distinct from (v_values ->> 'order_step')::integer then
          v_changes := v_changes || pg_catalog.jsonb_build_array('Шаг заказа изменён');
        end if;
        if v_existing.availability is distinct from v_availability then
          v_changes := v_changes || pg_catalog.jsonb_build_array('Доступность изменена');
        end if;

        if pg_catalog.jsonb_array_length(v_changes) = 0 then
          v_action := 'unchanged';
        elsif v_supplier_status = 'pending' then
          v_action := 'error';
          v_errors := v_errors || pg_catalog.jsonb_build_array('approval_required_for_existing_offer');
        else
          v_action := 'update';
        end if;
      end if;
    end if;

    if v_action = 'error' then
      v_blocked := true;
    end if;
    v_preview := v_preview || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'row_number', coalesce(v_row_number, v_count),
        'sku', v_sku,
        'action', v_action,
        'status', case v_action
          when 'create' then 'added'
          when 'update' then 'updated'
          when 'unchanged' then 'unchanged'
          else 'error'
        end,
        'errors', v_errors,
        'changes', v_changes,
        'expected_version', case when v_exists then v_existing.version else null end
      )
    );
  end loop;

  select pg_catalog.jsonb_build_object(
    'added', pg_catalog.count(*) filter (where entry.value ->> 'action' = 'create'),
    'updated', pg_catalog.count(*) filter (where entry.value ->> 'action' = 'update'),
    'unchanged', pg_catalog.count(*) filter (where entry.value ->> 'action' = 'unchanged'),
    'errors', pg_catalog.count(*) filter (where entry.value ->> 'action' = 'error')
  )
  into v_summary
  from pg_catalog.jsonb_array_elements(v_preview) as entry(value);

  insert into public.supplier_catalog_imports (
    supplier_organization_id,
    created_by,
    idempotency_key,
    payload_fingerprint,
    payload,
    preview,
    status
  )
  values (
    p_organization_id,
    v_uid,
    p_idempotency_key,
    v_fingerprint,
    p_rows,
    pg_catalog.jsonb_build_object('summary', v_summary, 'rows', v_preview),
    case when v_blocked then 'blocked' else 'previewed' end
  )
  returning * into v_job;

  return pg_catalog.jsonb_build_object(
    'import_id', v_job.id,
    'status', v_job.status,
    'summary', v_summary,
    'rows', v_preview
  );
end;
$$;
create or replace function private.apply_supplier_catalog_import_worker(
  p_organization_id uuid,
  p_import_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text;
  v_supplier_status text;
  v_job public.supplier_catalog_imports%rowtype;
  v_item jsonb;
  v_values jsonb;
  v_offer public.catalog_offers%rowtype;
  v_found boolean;
  v_product uuid;
  v_created integer := 0;
  v_updated integer := 0;
  v_result jsonb;
  v_lock_sku text;
begin
  if v_uid is null or p_organization_id is null or p_import_id is null then
    raise exception using errcode = '42501', message = 'not authorized';
  end if;

  select membership.role
  into v_role
  from public.organization_memberships as membership
  where membership.organization_id = p_organization_id
    and membership.user_id = v_uid
    and membership.role in ('owner', 'admin', 'catalog_operator')
  for share;
  if not found then
    raise exception using errcode = '42501', message = 'not authorized';
  end if;

  select profile.verification_status
  into v_supplier_status
  from public.supplier_profiles as profile
  join public.organizations as organization
    on organization.id = profile.organization_id
  where profile.organization_id = p_organization_id
    and organization.organization_type = 'supplier'
  for share of profile;
  if not found or v_supplier_status is null
     or v_supplier_status not in ('pending', 'approved') then
    raise exception using errcode = '42501', message = 'not authorized';
  end if;

  select *
  into v_job
  from public.supplier_catalog_imports as job
  where job.id = p_import_id
    and job.supplier_organization_id = p_organization_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'not authorized';
  end if;
  if v_job.status = 'applied' then
    return v_job.result;
  end if;
  if v_job.status <> 'previewed' then
    raise exception using errcode = '23514', message = 'import is blocked';
  end if;

  -- Fail fast before advisory locks and catalog writes. The update-boundary
  -- trigger stays authoritative and the applied replay above is never limited.
  perform private.peek_local_abuse_limit('catalog_import_apply', 10, 60, 200, 86400);

  -- Serialize concurrent previews for the same tenant/SKU, including absent rows.
  -- Lock the complete set in bytewise order before row locks to avoid deadlocks.
  for v_lock_sku in
    select distinct (preview_row.value ->> 'sku') collate "C" as sku
    from pg_catalog.jsonb_array_elements(v_job.preview -> 'rows') as preview_row(value)
    where preview_row.value ->> 'action' in ('create', 'update', 'unchanged')
    order by 1
  loop
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext(p_organization_id::text),
      pg_catalog.hashtext(v_lock_sku)
    );
  end loop;

  -- Lock and validate every previewed offer before performing any write.
  for v_item in
    select preview_row.value
    from pg_catalog.jsonb_array_elements(v_job.preview -> 'rows') as preview_row(value)
    order by (preview_row.value ->> 'sku') collate "C"
  loop
    if v_item ->> 'action' = 'error' then
      raise exception using errcode = '23514', message = 'import is blocked';
    end if;
    if v_item ->> 'action' = 'update' and v_supplier_status <> 'approved' then
      raise exception using errcode = '42501', message = 'approval required';
    end if;
    if v_item ->> 'action' not in ('create', 'update', 'unchanged') then
      raise exception using errcode = '23514', message = 'invalid staged action';
    end if;

    select *
    into v_offer
    from public.catalog_offers as offer
    where offer.supplier_organization_id = p_organization_id
      and offer.supplier_sku = v_item ->> 'sku'
    for update;
    v_found := found;

    if v_item ->> 'action' = 'create' and v_found then
      raise exception using errcode = '40001', message = 'stale preview';
    elsif v_item ->> 'action' in ('update', 'unchanged')
       and (not v_found or v_offer.version is distinct from (v_item ->> 'expected_version')::integer) then
      raise exception using errcode = '40001', message = 'stale preview';
    end if;
  end loop;

  -- All rows passed validation and version checks. Any SQL error still rolls back
  -- the complete function call, including Product, Offer, and job status writes.
  for v_item in
    select preview_row.value
    from pg_catalog.jsonb_array_elements(v_job.preview -> 'rows') as preview_row(value)
  loop
    if v_item ->> 'action' not in ('create', 'update') then
      continue;
    end if;

    select payload_row.value -> 'values'
    into v_values
    from pg_catalog.jsonb_array_elements(v_job.payload) as payload_row(value)
    where payload_row.value -> 'values' ->> 'sku' = v_item ->> 'sku'
    limit 1;
    if not found then
      raise exception using errcode = '23514', message = 'invalid staged row';
    end if;

    if v_item ->> 'action' = 'create' then
      insert into public.catalog_products(name, category)
      values (v_values ->> 'title', v_values ->> 'category')
      returning id into v_product;

      insert into public.catalog_offers (
        supplier_organization_id,
        product_id,
        supplier_sku,
        title,
        category,
        sell_unit_label,
        units_per_sell_unit,
        pack_amount,
        pack_base_unit,
        price_amount,
        currency,
        moq,
        order_step,
        availability,
        is_published
      )
      values (
        p_organization_id,
        v_product,
        v_values ->> 'sku',
        v_values ->> 'title',
        v_values ->> 'category',
        v_values ->> 'sell_unit_label',
        (v_values ->> 'units_per_sell_unit')::integer,
        (v_values ->> 'pack_amount')::numeric,
        v_values ->> 'pack_base_unit',
        (v_values ->> 'price_amount')::numeric,
        v_values ->> 'currency',
        (v_values ->> 'moq')::integer,
        (v_values ->> 'order_step')::integer,
        coalesce(nullif(v_values ->> 'availability', ''), 'unknown'),
        false
      );
      v_created := v_created + 1;
    else
      select *
      into v_offer
      from public.catalog_offers as offer
      where offer.supplier_organization_id = p_organization_id
        and offer.supplier_sku = v_item ->> 'sku'
      for update;

      if v_offer.product_id is null then
        insert into public.catalog_products(name, category)
        values (v_values ->> 'title', v_values ->> 'category')
        returning id into v_product;
      else
        v_product := v_offer.product_id;
      end if;

      update public.catalog_offers
      set product_id = v_product,
          title = v_values ->> 'title',
          category = v_values ->> 'category',
          sell_unit_label = v_values ->> 'sell_unit_label',
          units_per_sell_unit = (v_values ->> 'units_per_sell_unit')::integer,
          pack_amount = (v_values ->> 'pack_amount')::numeric,
          pack_base_unit = v_values ->> 'pack_base_unit',
          price_amount = (v_values ->> 'price_amount')::numeric,
          currency = v_values ->> 'currency',
          moq = (v_values ->> 'moq')::integer,
          order_step = (v_values ->> 'order_step')::integer,
          availability = coalesce(nullif(v_values ->> 'availability', ''), 'unknown')
      where id = v_offer.id;
      v_updated := v_updated + 1;
    end if;
  end loop;

  v_result := pg_catalog.jsonb_build_object(
    'import_id', v_job.id,
    'status', 'applied',
    'summary', v_job.preview -> 'summary'
  );
  update public.supplier_catalog_imports
  set status = 'applied', result = v_result, applied_at = now()
  where id = v_job.id;

  return v_result;
end;
$$;
create or replace function private.create_buyer_procurement_request(
  p_organization_id uuid,
  p_cart_id uuid,
  p_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cart public.buyer_draft_carts%rowtype;
  v_existing public.buyer_procurement_requests%rowtype;
  v_payload jsonb;
  v_fingerprint text;
  v_now timestamptz;
  v_item_count integer;
  v_blocked_count integer;
  v_inserted_count integer;
  v_request_id uuid;
begin
  if (select auth.uid()) is null
     or not private.has_org_role(p_organization_id, array['owner', 'admin', 'buyer']::text[])
     or not exists (
       select 1 from public.organizations as organization
       where organization.id = p_organization_id and organization.organization_type = 'buyer'
     ) then
    raise exception using errcode = '42501', message = 'buyer membership required';
  end if;
  if p_cart_id is null or p_idempotency_key is null then
    raise exception using errcode = '23514', message = 'cart and idempotency key are required';
  end if;

  -- Lock parent first, then cart lines, then offer/profile rows in stable ID order.
  select cart.* into v_cart
    from public.buyer_draft_carts as cart
   where cart.organization_id = p_organization_id and cart.id = p_cart_id
   for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'draft cart not found';
  end if;

  select pg_catalog.jsonb_build_object(
    'organization_id', p_organization_id,
    'cart_id', v_cart.id,
    'buyer_location_id', v_cart.buyer_location_id,
    'items', coalesce(
      pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'item_id', item.id,
          'catalog_offer_id', item.catalog_offer_id,
          'quantity', item.quantity,
          'catalog_offer_version', item.catalog_offer_version
        ) order by item.id
      ),
      '[]'::jsonb
    )
  )
    into v_payload
    from public.buyer_draft_cart_items as item
   where item.organization_id = p_organization_id and item.cart_id = p_cart_id;
  v_fingerprint := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(v_payload::text, 'UTF8')),
    'hex'
  );

  select request.* into v_existing
    from public.buyer_procurement_requests as request
   where request.organization_id = p_organization_id
     and request.idempotency_key = p_idempotency_key;
  if found then
    if v_existing.draft_cart_id is distinct from p_cart_id
       or v_existing.payload_fingerprint is distinct from v_fingerprint then
      raise exception using errcode = 'P0001', message = 'idempotency key conflict';
    end if;
    return v_existing.id;
  end if;

  -- Fail fast before request lines and routing writes. The insert-boundary
  -- trigger stays authoritative and the idempotent replay above is free.
  perform private.peek_local_abuse_limit('buyer_request_submit', 12, 60, 300, 86400);

  if exists (
    select 1 from public.buyer_procurement_requests as request
    where request.organization_id = p_organization_id and request.draft_cart_id = p_cart_id
  ) or v_cart.submitted_at is not null then
    raise exception using errcode = '55000', message = 'draft cart already submitted and frozen';
  end if;
  if v_cart.buyer_location_id is null then
    raise exception using errcode = '23514', message = 'select a buyer location before submitting';
  end if;

  perform item.id
    from public.buyer_draft_cart_items as item
   where item.organization_id = p_organization_id and item.cart_id = p_cart_id
   order by item.id
   for update;
  select count(*)::integer into v_item_count
    from public.buyer_draft_cart_items as item
   where item.organization_id = p_organization_id and item.cart_id = p_cart_id;
  if v_item_count = 0 then
    raise exception using errcode = '23514', message = 'cannot submit an empty draft cart';
  end if;

  perform offer.id
    from public.catalog_offers as offer
   where offer.id in (
     select item.catalog_offer_id
       from public.buyer_draft_cart_items as item
      where item.organization_id = p_organization_id and item.cart_id = p_cart_id
   )
   order by offer.id
   for update;

  perform profile.organization_id
    from public.supplier_profiles as profile
   where profile.organization_id in (
     select offer.supplier_organization_id
       from public.buyer_draft_cart_items as item
       join public.catalog_offers as offer on offer.id = item.catalog_offer_id
      where item.organization_id = p_organization_id and item.cart_id = p_cart_id
   )
   order by profile.organization_id
   for share;

  v_now := clock_timestamp();
  select count(*) filter (
           where offer.id is null
              or not offer.is_published
              or profile.verification_status is distinct from 'approved'
              or offer.version is distinct from item.catalog_offer_version
              or offer.price_amount is null
              or offer.currency is null
              or offer.price_observed_at > v_now
              or offer.price_observed_at < v_now - interval '24 hours'
              or (offer.price_valid_until is not null and offer.price_valid_until <= v_now)
              or offer.availability is distinct from 'in_stock'
              or offer.availability_observed_at > v_now
              or offer.availability_observed_at < v_now - interval '24 hours'
              or item.quantity < offer.moq
              or item.quantity % offer.order_step <> 0
         )::integer
    into v_blocked_count
    from public.buyer_draft_cart_items as item
    left join public.catalog_offers as offer on offer.id = item.catalog_offer_id
    left join public.supplier_profiles as profile
      on profile.organization_id = offer.supplier_organization_id
   where item.organization_id = p_organization_id and item.cart_id = p_cart_id;
  if v_blocked_count > 0 then
    raise exception using
      errcode = '40001',
      message = 'catalog terms changed or are not current; review the draft cart again';
  end if;

  insert into public.buyer_procurement_requests (
    organization_id, draft_cart_id, buyer_location_id, source_list_name,
    idempotency_key, payload_fingerprint, submitted_by, submitted_at
  ) values (
    p_organization_id, p_cart_id, v_cart.buyer_location_id, v_cart.source_list_name,
    p_idempotency_key, v_fingerprint, auth.uid(), v_now
  )
  on conflict (organization_id, idempotency_key) do nothing
  returning id into v_request_id;

  if v_request_id is null then
    select request.* into v_existing
      from public.buyer_procurement_requests as request
     where request.organization_id = p_organization_id
       and request.idempotency_key = p_idempotency_key;
    if not found
       or v_existing.draft_cart_id is distinct from p_cart_id
       or v_existing.payload_fingerprint is distinct from v_fingerprint then
      raise exception using errcode = 'P0001', message = 'idempotency key conflict';
    end if;
    return v_existing.id;
  end if;

  insert into public.buyer_procurement_request_lines (
    organization_id, request_id, catalog_offer_id, quantity, title,
    sell_unit_label, units_per_sell_unit, pack_amount, pack_base_unit,
    price_amount, currency, availability, catalog_offer_version,
    price_observed_at, availability_observed_at
  )
  select
    item.organization_id, v_request_id, offer.id, item.quantity, offer.title,
    offer.sell_unit_label, offer.units_per_sell_unit, offer.pack_amount,
    offer.pack_base_unit, offer.price_amount, offer.currency, offer.availability,
    offer.version, offer.price_observed_at, offer.availability_observed_at
  from public.buyer_draft_cart_items as item
  join public.catalog_offers as offer on offer.id = item.catalog_offer_id
  where item.organization_id = p_organization_id and item.cart_id = p_cart_id;
  get diagnostics v_inserted_count = row_count;
  if v_inserted_count <> v_item_count then
    raise exception using errcode = '40001', message = 'catalog changed during request creation';
  end if;

  insert into private.platform_supplier_suborders (
    organization_id, buyer_request_id, supplier_organization_id
  )
  select distinct p_organization_id, v_request_id, offer.supplier_organization_id
    from public.buyer_draft_cart_items as item
    join public.catalog_offers as offer on offer.id = item.catalog_offer_id
   where item.organization_id = p_organization_id and item.cart_id = p_cart_id
   order by offer.supplier_organization_id;

  insert into private.platform_supplier_suborder_lines (
    organization_id, buyer_request_id, supplier_suborder_id,
    supplier_organization_id, buyer_request_line_id, catalog_offer_id, quantity
  )
  select
    p_organization_id, v_request_id, suborder.id,
    offer.supplier_organization_id, request_line.id, offer.id, item.quantity
  from public.buyer_draft_cart_items as item
  join public.catalog_offers as offer on offer.id = item.catalog_offer_id
  join public.buyer_procurement_request_lines as request_line
    on request_line.organization_id = p_organization_id
   and request_line.request_id = v_request_id
   and request_line.catalog_offer_id = offer.id
  join private.platform_supplier_suborders as suborder
    on suborder.organization_id = p_organization_id
   and suborder.buyer_request_id = v_request_id
   and suborder.supplier_organization_id = offer.supplier_organization_id
  where item.organization_id = p_organization_id and item.cart_id = p_cart_id;

  perform pg_catalog.set_config('app.platform_procurement_request_cart_id', p_cart_id::text, true);
  update public.buyer_draft_carts as cart
     set submitted_at = v_now
   where cart.organization_id = p_organization_id
     and cart.id = p_cart_id
     and cart.submitted_at is null;
  get diagnostics v_inserted_count = row_count;
  perform pg_catalog.set_config('app.platform_procurement_request_cart_id', '', true);
  if v_inserted_count <> 1 then
    raise exception using errcode = '55000', message = 'draft cart could not be frozen';
  end if;

  return v_request_id;
end;
$$;
