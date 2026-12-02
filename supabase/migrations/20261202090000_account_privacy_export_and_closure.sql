-- SEC-PRIVACY-01 / ACC-DELETE-01: local account privacy boundary.
--
-- This migration implements the account-side privacy minimum for the LOCAL
-- prototype: the data notice, an optional contact consent, export of the
-- caller's own rows, and account closure that either deletes an unreferenced
-- login or pseudonymizes and disables a referenced one. Immutable procurement
-- and workflow history keeps a stable pseudonymous user id; it is never edited
-- or cascade-deleted. Nothing here runs against a hosted project.
--
-- No client role can read the private tables. Every public routine derives the
-- actor from auth.uid(), checks membership itself and validates its inputs; the
-- browser is not the boundary.

create table if not exists private.account_privacy_states (
  user_id uuid primary key,
  disabled_at timestamptz,
  pseudonymized_at timestamptz,
  closed_at timestamptz,
  deletion_mode text check (deletion_mode is null or deletion_mode in ('deleted', 'pseudonymized')),
  check (
    (disabled_at is null and pseudonymized_at is null and closed_at is null and deletion_mode is null)
    or (disabled_at is not null and closed_at is not null and deletion_mode is not null)
  )
);

create table if not exists private.data_notice_decisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  notice_version text not null
    check (char_length(btrim(notice_version)) between 1 and 40),
  notice_acknowledged boolean not null,
  optional_contact_consent boolean not null default false,
  -- clock_timestamp keeps two decisions saved in one transaction ordered.
  decided_at timestamptz not null default clock_timestamp()
);

create table if not exists private.account_privacy_events (
  event_id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  event_type text not null check (
    event_type in (
      'notice_recorded', 'exported', 'account_closed',
      'organization_transferred', 'organization_archived'
    )
  ),
  organization_id uuid,
  reason text check (reason is null or char_length(btrim(reason)) between 1 and 1000),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

comment on table private.account_privacy_states is
  'Local closure state keyed by the stable auth user id. Kept after account rows are removed for audit.';
comment on table private.data_notice_decisions is
  'Append-only data-notice acknowledgements and optional contact consent, one row per saved decision.';
comment on table private.account_privacy_events is
  'Append-only privacy audit. A reason may contain user text, so the table is private and never exposed directly.';

alter table private.account_privacy_states enable row level security;
alter table private.data_notice_decisions enable row level security;
alter table private.account_privacy_events enable row level security;
revoke all on table private.account_privacy_states from public, anon, authenticated;
revoke all on table private.data_notice_decisions from public, anon, authenticated;
revoke all on table private.account_privacy_events from public, anon, authenticated;

-- Keep the organization archive flag next to the organization itself. Archiving
-- is not deletion: rows and immutable snapshots remain readable to members.
alter table public.organizations
  add column if not exists archived_at timestamptz,
  add column if not exists archive_reason text
    check (archive_reason is null or char_length(btrim(archive_reason)) between 1 and 1000);

comment on column public.organizations.archived_at is
  'Set when the last owner closes their account or archives the organization. Data stays for history; publication stops.';

create index if not exists organizations_active_idx
  on public.organizations (organization_type, created_at)
  where archived_at is null;

create or replace function private.reject_privacy_history_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'privacy history is append-only';
end;
$$;

drop trigger if exists data_notice_decisions_immutable on private.data_notice_decisions;
create trigger data_notice_decisions_immutable
before update or delete on private.data_notice_decisions
for each row execute function private.reject_privacy_history_mutation();

drop trigger if exists account_privacy_events_immutable on private.account_privacy_events;
create trigger account_privacy_events_immutable
before update or delete on private.account_privacy_events
for each row execute function private.reject_privacy_history_mutation();

create or replace function private.account_is_disabled(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from private.account_privacy_states as state
    where state.user_id = p_user_id
      and state.disabled_at is not null
  );
$$;

revoke all on function private.account_is_disabled(uuid) from public, anon, authenticated;

-- Shared guard: every new privacy routine refuses a closed account even if an
-- old JWT is still in memory.
create or replace function private.require_active_account()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'authentication required';
  end if;
  if private.account_is_disabled(v_uid) then
    raise exception using errcode = '42501', message = 'account_closed';
  end if;
  return v_uid;
end;
$$;

revoke all on function private.require_active_account() from public, anon, authenticated;

create or replace function private.record_privacy_event(
  p_user_id uuid,
  p_event_type text,
  p_organization_id uuid,
  p_reason text,
  p_metadata jsonb
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  insert into private.account_privacy_events (
    user_id, event_type, organization_id, reason, metadata
  )
  values (
    p_user_id, p_event_type, p_organization_id,
    nullif(btrim(coalesce(p_reason, '')), ''),
    coalesce(p_metadata, '{}'::jsonb)
  )
  returning event_id;
$$;

revoke all on function private.record_privacy_event(uuid, text, uuid, text, jsonb)
  from public, anon, authenticated;

create or replace function public.my_privacy_status()
returns table (
  notice_version text,
  notice_acknowledged boolean,
  optional_contact_consent boolean,
  decided_at timestamptz,
  disabled_at timestamptz,
  pseudonymized_at timestamptz,
  deletion_mode text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    return;
  end if;
  return query
  select
    decision.notice_version,
    decision.notice_acknowledged,
    decision.optional_contact_consent,
    decision.decided_at,
    state.disabled_at,
    state.pseudonymized_at,
    state.deletion_mode
  from (select 1) as singleton
  left join lateral (
    select d.notice_version, d.notice_acknowledged, d.optional_contact_consent, d.decided_at
    from private.data_notice_decisions as d
    where d.user_id = v_uid
    order by d.decided_at desc, d.id desc
    limit 1
  ) as decision on true
  left join private.account_privacy_states as state on state.user_id = v_uid;
end;
$$;

revoke all on function public.my_privacy_status() from public, anon;
grant execute on function public.my_privacy_status() to authenticated;

create or replace function public.record_data_notice_decision(
  p_notice_version text,
  p_notice_acknowledged boolean,
  p_optional_contact_consent boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_account();
  v_version text := btrim(coalesce(p_notice_version, ''));
  v_id uuid;
begin
  if char_length(v_version) not between 1 and 40 then
    raise exception using errcode = '23514', message = 'invalid notice version';
  end if;
  insert into private.data_notice_decisions (
    user_id, notice_version, notice_acknowledged, optional_contact_consent
  )
  values (
    v_uid, v_version, coalesce(p_notice_acknowledged, false),
    coalesce(p_optional_contact_consent, false)
  )
  returning id into v_id;

  perform private.record_privacy_event(
    v_uid, 'notice_recorded', null, null,
    jsonb_build_object(
      'notice_version', v_version,
      'notice_acknowledged', coalesce(p_notice_acknowledged, false),
      'optional_contact_consent', coalesce(p_optional_contact_consent, false)
    )
  );
  return v_id;
end;
$$;

revoke all on function public.record_data_notice_decision(text, boolean, boolean)
  from public, anon;
grant execute on function public.record_data_notice_decision(text, boolean, boolean)
  to authenticated;

create or replace function public.export_my_data()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_account();
  v_email text;
  v_email_verified boolean;
  v_created_at timestamptz;
begin
  select
    u.email::text,
    u.email_confirmed_at is not null,
    u.created_at
  into v_email, v_email_verified, v_created_at
  from auth.users as u
  where u.id = v_uid;

  perform private.record_privacy_event(
    v_uid, 'exported', null, null,
    jsonb_build_object('export_version', '2026-12-02')
  );

  return jsonb_build_object(
    'export_version', '2026-12-02',
    'exported_at', now(),
    'user', jsonb_build_object(
      'id', v_uid,
      'email', v_email,
      'created_at', v_created_at
    ),
    'notice_decisions', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'notice_version', d.notice_version,
          'notice_acknowledged', d.notice_acknowledged,
          'optional_contact_consent', d.optional_contact_consent,
          'decided_at', d.decided_at
        )
        order by d.decided_at, d.id
      )
      from private.data_notice_decisions as d
      where d.user_id = v_uid
    ), '[]'::jsonb),
    'memberships', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'organization_id', o.id,
          'organization_name', o.name,
          'organization_type', o.organization_type,
          'role', m.role,
          'created_at', m.created_at
        )
        order by m.created_at, o.id
      )
      from public.organization_memberships as m
      join public.organizations as o on o.id = m.organization_id
      where m.user_id = v_uid
    ), '[]'::jsonb),
    'buyer_locations', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', l.id,
          'organization_id', l.organization_id,
          'name', l.name,
          'address', l.address,
          'delivery_zone', l.delivery_zone,
          'created_at', l.created_at
        )
        order by l.created_at, l.id
      )
      from public.buyer_locations as l
      where l.organization_id in (
        select m.organization_id
        from public.organization_memberships as m
        where m.user_id = v_uid
      )
    ), '[]'::jsonb),
    'saved_lists', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', l.id,
          'organization_id', l.organization_id,
          'name', l.name,
          'created_at', l.created_at,
          'updated_at', l.updated_at,
          'items', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'catalog_offer_id', item.catalog_offer_id,
                'quantity', item.quantity,
                'created_at', item.created_at
              )
              order by item.created_at, item.id
            )
            from public.buyer_procurement_list_items as item
            where item.list_id = l.id
          ), '[]'::jsonb)
        )
        order by l.created_at, l.id
      )
      from public.buyer_procurement_lists as l
      where l.created_by = v_uid
        and exists (
          select 1
          from public.organization_memberships as membership
          where membership.organization_id = l.organization_id
            and membership.user_id = v_uid
        )
    ), '[]'::jsonb),
    'draft_carts', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', c.id,
          'organization_id', c.organization_id,
          'source_list_name', c.source_list_name,
          'created_at', c.created_at,
          'items', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'catalog_offer_id', item.catalog_offer_id,
                'quantity', item.quantity,
                'catalog_offer_version', item.catalog_offer_version,
                'created_at', item.created_at
              )
              order by item.created_at, item.id
            )
            from public.buyer_draft_cart_items as item
            where item.cart_id = c.id
          ), '[]'::jsonb)
        )
        order by c.created_at, c.id
      )
      from public.buyer_draft_carts as c
      where c.created_by = v_uid
        and exists (
          select 1
          from public.organization_memberships as membership
          where membership.organization_id = c.organization_id
            and membership.user_id = v_uid
        )
    ), '[]'::jsonb),
    'requests', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'organization_id', r.organization_id,
          'buyer_location_id', r.buyer_location_id,
          'buyer_location_name', r.buyer_location_name,
          'buyer_location_address', r.buyer_location_address,
          'buyer_location_delivery_zone', r.buyer_location_delivery_zone,
          'request_status', r.request_status,
          'source_list_name', r.source_list_name,
          'submitted_at', r.submitted_at,
          'lines', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'catalog_offer_id', line.catalog_offer_id,
                'title', line.title,
                'quantity', line.quantity,
                'sell_unit_label', line.sell_unit_label,
                'price_amount', line.price_amount,
                'currency', line.currency,
                'catalog_offer_version', line.catalog_offer_version,
                'created_at', line.created_at
              )
              order by line.created_at, line.id
            )
            from public.buyer_procurement_request_lines as line
            where line.request_id = r.id
          ), '[]'::jsonb)
        )
        order by r.submitted_at, r.id
      )
      from public.buyer_procurement_requests as r
      where r.submitted_by = v_uid
    ), '[]'::jsonb),
    'supplier_imports', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', i.id,
          'supplier_organization_id', i.supplier_organization_id,
          'status', i.status,
          'created_at', i.created_at,
          'applied_at', i.applied_at
        )
        order by i.created_at, i.id
      )
      from public.supplier_catalog_imports as i
      where i.created_by = v_uid
    ), '[]'::jsonb),
    'invitations_for_my_email', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'organization_id', i.organization_id,
          'role', i.role,
          'created_at', i.created_at,
          'expires_at', i.expires_at,
          'revoked_at', i.revoked_at,
          'accepted_at', i.accepted_at
        )
        order by i.created_at, i.id
      )
      from public.organization_invitations as i
      where v_email_verified
        and v_email is not null
        and lower(i.email) = lower(v_email)
    ), '[]'::jsonb),
    'privacy_events', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'event_type', e.event_type,
          'organization_id', e.organization_id,
          'created_at', e.created_at,
          'metadata', e.metadata
        )
        order by e.created_at, e.event_id
      )
      from private.account_privacy_events as e
      where e.user_id = v_uid
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

create or replace function public.close_my_account(p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_account();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_email text;
  v_email_verified boolean;
  v_org record;
  v_archived uuid[] := '{}';
  v_anonymized uuid[] := '{}';
  v_referenced boolean := false;
  v_mode text;
begin
  if char_length(v_reason) not between 3 and 1000 then
    raise exception using errcode = '23514', message = 'invalid closure reason';
  end if;

  select
    u.email::text,
    u.email_confirmed_at is not null
  into v_email, v_email_verified
  from auth.users as u
  where u.id = v_uid;

  -- Serialize closure with ownership transfer and archiving: both lock the same
  -- organization rows first, in id order, so a concurrent transfer either lands
  -- before this re-check or waits and sees the closed account.
  perform 1
  from public.organizations as organization
  where organization.id in (
    select membership.organization_id
    from public.organization_memberships as membership
    where membership.user_id = v_uid
  )
  order by organization.id
  for update;

  -- A shared organization must keep a human owner. Refuse before any write so
  -- the caller can transfer ownership (archived organizations included) and
  -- retry.
  for v_org in
    select membership.organization_id
    from public.organization_memberships as membership
    where membership.user_id = v_uid and membership.role = 'owner'
    order by membership.organization_id
  loop
    if exists (
      select 1
      from public.organization_memberships as other
      where other.organization_id = v_org.organization_id
        and other.user_id <> v_uid
    ) then
      raise exception using
        errcode = '55000',
        message = 'ownership_transfer_required';
    end if;
  end loop;

  -- Sole-member organizations keep their immutable history but stop looking
  -- like live, contactable tenants. An organization archived by hand is still
  -- anonymized here; its archive metadata is preserved.
  for v_org in
    select organization.id, organization.archived_at
    from public.organizations as organization
    join public.organization_memberships as membership
      on membership.organization_id = organization.id
    where membership.user_id = v_uid
      and membership.role = 'owner'
    order by organization.id
  loop
    if v_org.archived_at is null then
      update public.organizations
      set archived_at = now(),
          archive_reason = v_reason
      where id = v_org.id;
      v_archived := array_append(v_archived, v_org.id);
    end if;

    update public.organizations
    set name = 'Архив организации ' || left(v_org.id::text, 8)
    where id = v_org.id;

    update public.catalog_offers
    set is_published = false
    where supplier_organization_id = v_org.id and is_published;

    update public.supplier_profiles
    set display_name = 'Архив поставщика ' || left(v_org.id::text, 8)
    where organization_id = v_org.id;

    -- Location names are unique per organization, so keep the suffix stable
    -- per row instead of giving several rows the same archived name.
    update public.buyer_locations
    set name = 'Архив точки ' || id::text,
        address = 'Адрес удалён',
        delivery_zone = null
    where organization_id = v_org.id;

    v_anonymized := array_append(v_anonymized, v_org.id);
  end loop;

  -- Working records the caller authored are disposable, except a draft cart
  -- that an immutable request points at; submitted requests, imports and
  -- workflow events are history and stay.
  delete from public.buyer_draft_carts as cart
  where cart.created_by = v_uid
    and not exists (
      select 1
      from public.buyer_procurement_requests as request
      where request.organization_id = cart.organization_id
        and request.draft_cart_id = cart.id
    );
  delete from public.buyer_procurement_lists where created_by = v_uid;
  -- An unverified email cannot act on invitations addressed to it; only the
  -- inviter identity and verified addresses can remove them.
  delete from public.organization_invitations
  where invited_by = v_uid
     or (
       v_email_verified
       and v_email is not null
       and lower(email) = lower(v_email)
     );

  select
    exists (select 1 from public.organizations where created_by = v_uid)
    or exists (select 1 from public.buyer_draft_carts where created_by = v_uid)
    or exists (select 1 from public.buyer_procurement_requests where submitted_by = v_uid)
    or exists (select 1 from public.supplier_catalog_imports where created_by = v_uid)
    or exists (select 1 from private.platform_supplier_suborder_terms where created_by = v_uid)
    or exists (
      select 1 from private.platform_supplier_suborder_workflow_events
      where actor_user_id = v_uid
    )
    or exists (select 1 from private.platform_moderation_events where moderator_user_id = v_uid)
  into v_referenced;

  if v_referenced then
    -- Pseudonymize the login, ban future sign-ins and drop tenant access. The
    -- stable uuid keeps immutable history attributable without PII.
    v_mode := 'pseudonymized';
    update auth.users
    set email = 'closed+' || v_uid::text || '@deleted.invalid',
        email_change = '',
        email_change_token_new = '',
        email_change_token_current = '',
        confirmation_token = '',
        recovery_token = '',
        raw_user_meta_data = '{}'::jsonb,
        banned_until = now() + interval '100 years',
        updated_at = now()
    where id = v_uid;
    delete from public.organization_memberships where user_id = v_uid;
    delete from private.platform_moderators where user_id = v_uid;
  else
    -- No immutable row references the login, so the auth row can go. The
    -- closure state and audit event keep the stable id.
    v_mode := 'deleted';
    delete from auth.users where id = v_uid;
  end if;

  insert into private.account_privacy_states (
    user_id, disabled_at, pseudonymized_at, closed_at, deletion_mode
  )
  values (
    v_uid,
    now(),
    case when v_mode = 'pseudonymized' then now() else null end,
    now(),
    v_mode
  )
  on conflict (user_id) do update
  set disabled_at = excluded.disabled_at,
      pseudonymized_at = excluded.pseudonymized_at,
      closed_at = excluded.closed_at,
      deletion_mode = excluded.deletion_mode;

  perform private.record_privacy_event(
    v_uid, 'account_closed', null, v_reason,
    jsonb_build_object(
      'mode', v_mode,
      'archived_organization_ids', to_jsonb(v_archived),
      'anonymized_organization_ids', to_jsonb(v_anonymized)
    )
  );

  return jsonb_build_object(
    'mode', v_mode,
    'user_id', v_uid,
    'archived_organization_ids', to_jsonb(v_archived),
    'anonymized_organization_ids', to_jsonb(v_anonymized)
  );
end;
$$;

revoke all on function public.close_my_account(text) from public, anon;
grant execute on function public.close_my_account(text) to authenticated;

create or replace function public.transfer_organization_ownership(
  p_organization_id uuid,
  p_new_owner_user_id uuid,
  p_reason text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_account();
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if p_organization_id is null or p_new_owner_user_id is null
     or p_new_owner_user_id = v_uid then
    raise exception using errcode = '23514', message = 'invalid transfer';
  end if;
  if char_length(v_reason) not between 3 and 1000 then
    raise exception using errcode = '23514', message = 'invalid transfer reason';
  end if;

  -- Archived organizations keep a human owner too: the transfer of an
  -- archived organization is allowed and does not change its archive state.
  perform 1
  from public.organizations as o
  where o.id = p_organization_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'organization unavailable';
  end if;

  if not exists (
    select 1 from public.organization_memberships as m
    where m.organization_id = p_organization_id
      and m.user_id = v_uid
      and m.role = 'owner'
  ) then
    raise exception using errcode = '42501', message = 'owner role required';
  end if;

  if not exists (
    select 1 from public.organization_memberships as m
    where m.organization_id = p_organization_id
      and m.user_id = p_new_owner_user_id
  ) or private.account_is_disabled(p_new_owner_user_id) then
    raise exception using errcode = '42501', message = 'new owner must be an active member';
  end if;

  update public.organization_memberships
  set role = 'admin'
  where organization_id = p_organization_id and user_id = v_uid;

  update public.organization_memberships
  set role = 'owner'
  where organization_id = p_organization_id and user_id = p_new_owner_user_id;

  perform private.record_privacy_event(
    v_uid, 'organization_transferred', p_organization_id, v_reason,
    jsonb_build_object('new_owner_user_id', p_new_owner_user_id)
  );
  return true;
end;
$$;

revoke all on function public.transfer_organization_ownership(uuid, uuid, text)
  from public, anon;
grant execute on function public.transfer_organization_ownership(uuid, uuid, text)
  to authenticated;

create or replace function public.archive_organization(
  p_organization_id uuid,
  p_reason text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_account();
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if p_organization_id is null or char_length(v_reason) not between 3 and 1000 then
    raise exception using errcode = '23514', message = 'invalid archive request';
  end if;

  perform 1
  from public.organizations as o
  where o.id = p_organization_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'organization unavailable';
  end if;

  if not exists (
    select 1 from public.organization_memberships as m
    where m.organization_id = p_organization_id
      and m.user_id = v_uid
      and m.role = 'owner'
  ) then
    raise exception using errcode = '42501', message = 'owner role required';
  end if;

  if exists (
    select 1 from public.organizations as o
    where o.id = p_organization_id and o.archived_at is not null
  ) then
    raise exception using errcode = '55000', message = 'already_archived';
  end if;

  update public.organizations
  set archived_at = now(), archive_reason = v_reason
  where id = p_organization_id;

  update public.catalog_offers
  set is_published = false
  where supplier_organization_id = p_organization_id and is_published;

  perform private.record_privacy_event(
    v_uid, 'organization_archived', p_organization_id, v_reason, '{}'::jsonb
  );
  return true;
end;
$$;

revoke all on function public.archive_organization(uuid, text) from public, anon;
grant execute on function public.archive_organization(uuid, text) to authenticated;

-- Closed accounts must not regain tenant access through organization creation
-- while their token is still valid. The check lives in the policy, not the UI.
create or replace function private.account_is_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from private.account_privacy_states as state
    where state.user_id = (select auth.uid())
      and state.disabled_at is not null
  );
$$;

revoke all on function private.account_is_active() from public, anon;
grant execute on function private.account_is_active() to authenticated;

drop policy organizations_insert_self on public.organizations;
create policy organizations_insert_self
  on public.organizations for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and private.account_is_active()
  );

-- An archived organization cannot return to the public catalog: offers of an
-- archived organization never transition to published, whatever the client.
create or replace function private.reject_archived_offer_publication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_published and exists (
    select 1
    from public.organizations as organization
    where organization.id = new.supplier_organization_id
      and organization.archived_at is not null
  ) then
    raise exception using
      errcode = '55000',
      message = 'organization_archived';
  end if;
  return new;
end;
$$;

revoke all on function private.reject_archived_offer_publication() from public, anon, authenticated;

drop trigger if exists catalog_offers_block_archived_publication on public.catalog_offers;
create trigger catalog_offers_block_archived_publication
before insert or update on public.catalog_offers
for each row execute function private.reject_archived_offer_publication();
