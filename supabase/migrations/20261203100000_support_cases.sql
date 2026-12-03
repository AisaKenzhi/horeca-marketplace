-- Local platform support cases for OPS-SUPPORT-01.
--
-- This is a PROTOTYPE support boundary, not a refund, payout, dispute or legal
-- decision system. A trusted platform moderator is the only role with any
-- access. Cases and their notes/status/compensations are append-only private
-- rows: a mistake is corrected by a new compensating event with a reason, never
-- by editing or deleting history. There are no client table grants, no external
-- messages and no money movement.

create table if not exists private.support_cases (
  case_id uuid primary key default gen_random_uuid(),
  -- Monotonic order for the queue; created_at ties inside one transaction.
  case_seq bigint generated always as identity,
  reference text not null check (char_length(btrim(reference)) between 1 and 120),
  category text not null check (category in ('shortage', 'delivery', 'terms', 'other')),
  summary text not null check (char_length(btrim(summary)) between 3 and 500),
  opened_by uuid not null,
  -- Replaying the same key by the same moderator returns the original case
  -- instead of creating a duplicate after an ambiguous retry. The fingerprint
  -- binds the key to the exact opening payload, so a retry that EDITED the
  -- draft is a typed conflict, never a silent loss of the moderator's changes.
  idempotency_key text not null check (char_length(btrim(idempotency_key)) between 8 and 120),
  idempotency_fingerprint text not null check (char_length(idempotency_fingerprint) = 32),
  created_at timestamptz not null default now()
);

create unique index if not exists support_cases_open_idempotency
  on private.support_cases (opened_by, idempotency_key);

alter table private.support_cases enable row level security;
revoke all on table private.support_cases from anon, authenticated;

create table if not exists private.support_case_events (
  event_id uuid primary key default gen_random_uuid(),
  case_id uuid not null references private.support_cases (case_id) on delete restrict,
  event_seq bigint generated always as identity,
  event_type text not null check (
    event_type in ('opened', 'note_added', 'status_changed', 'compensated')
  ),
  -- The status after an opened/status_changed event; null for notes and
  -- compensations. The current case status is derived from the latest status
  -- event, so the case row itself stays immutable.
  status text check (status is null or status in ('open', 'in_review', 'resolved', 'cancelled')),
  reason text not null check (char_length(btrim(reason)) between 1 and 2000),
  -- A compensating event names the event it corrects. One event is corrected at
  -- most once; to correct a wrong compensation, target the compensation itself.
  corrects_event_id uuid references private.support_case_events (event_id) on delete restrict,
  -- Actor attribution is a stable uuid with no PII; the read projection exposes
  -- only the role, never the user id.
  actor_user_id uuid not null,
  created_at timestamptz not null default now(),
  check (
    (event_type in ('opened', 'status_changed') and status is not null and corrects_event_id is null)
    or (event_type = 'note_added' and status is null and corrects_event_id is null)
    or (event_type = 'compensated' and status is null and corrects_event_id is not null)
  )
);

alter table private.support_case_events enable row level security;
revoke all on table private.support_case_events from anon, authenticated;

create unique index if not exists support_case_events_one_compensation
  on private.support_case_events (corrects_event_id)
  where corrects_event_id is not null;

create or replace function private.reject_support_history_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'support history is append-only';
end;
$$;

drop trigger if exists support_cases_immutable on private.support_cases;
create trigger support_cases_immutable
before update or delete on private.support_cases
for each row execute function private.reject_support_history_mutation();

drop trigger if exists support_case_events_immutable on private.support_case_events;
create trigger support_case_events_immutable
before update or delete on private.support_case_events
for each row execute function private.reject_support_history_mutation();

-- Shared guard: only a trusted platform moderator may read or write cases.
create or replace function private.require_support_moderator()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_moderator() then
    raise exception using errcode = '42501', message = 'moderator role required';
  end if;
end;
$$;

revoke all on function private.require_support_moderator() from public, anon, authenticated;

create or replace function private.support_case_version(p_case_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)
  from private.support_case_events as event
  where event.case_id = p_case_id;
$$;

revoke all on function private.support_case_version(uuid) from public, anon, authenticated;

create or replace function private.support_case_status(p_case_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select event.status
  from private.support_case_events as event
  where event.case_id = p_case_id
    and event.status is not null
  order by event.event_seq desc
  limit 1;
$$;

revoke all on function private.support_case_status(uuid) from public, anon, authenticated;

create or replace function public.list_support_cases()
returns table (
  case_id uuid,
  reference text,
  category text,
  status text,
  summary text,
  version bigint,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_support_moderator();

  return query
    select
      support_case.case_id,
      support_case.reference,
      support_case.category,
      private.support_case_status(support_case.case_id),
      support_case.summary,
      private.support_case_version(support_case.case_id),
      support_case.created_at,
      (
        select event.created_at
        from private.support_case_events as event
        where event.case_id = support_case.case_id
        order by event.event_seq desc
        limit 1
      )
    from private.support_cases as support_case
    order by support_case.case_seq desc;
end;
$$;

revoke all on function public.list_support_cases() from public, anon;
grant execute on function public.list_support_cases() to authenticated;

create or replace function public.get_support_case(p_case_id uuid)
returns table (
  case_id uuid,
  reference text,
  category text,
  status text,
  summary text,
  version bigint,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_support_moderator();

  if p_case_id is null then
    raise exception using errcode = '23514', message = 'invalid case id';
  end if;

  return query
    select
      support_case.case_id,
      support_case.reference,
      support_case.category,
      private.support_case_status(support_case.case_id),
      support_case.summary,
      private.support_case_version(support_case.case_id),
      support_case.created_at,
      (
        select event.created_at
        from private.support_case_events as event
        where event.case_id = support_case.case_id
        order by event.event_seq desc
        limit 1
      )
    from private.support_cases as support_case
    where support_case.case_id = p_case_id;

  if not found then
    raise exception using errcode = 'P0002', message = 'case not found';
  end if;
end;
$$;

revoke all on function public.get_support_case(uuid) from public, anon;
grant execute on function public.get_support_case(uuid) to authenticated;

create or replace function public.list_support_case_events(p_case_id uuid)
returns table (
  event_id uuid,
  event_seq bigint,
  event_type text,
  status text,
  reason text,
  corrects_event_id uuid,
  actor_role text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_support_moderator();

  if not exists (
    select 1 from private.support_cases as support_case
    where support_case.case_id = p_case_id
  ) then
    raise exception using errcode = 'P0002', message = 'case not found';
  end if;

  return query
    select
      event.event_id,
      event.event_seq,
      event.event_type,
      event.status,
      event.reason,
      event.corrects_event_id,
      'platform_moderator'::text,
      event.created_at
    from private.support_case_events as event
    where event.case_id = p_case_id
    order by event.event_seq;
end;
$$;

revoke all on function public.list_support_case_events(uuid) from public, anon;
grant execute on function public.list_support_case_events(uuid) to authenticated;

create or replace function public.open_support_case(
  p_reference text,
  p_category text,
  p_summary text,
  p_reason text,
  p_idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_case_id uuid;
  v_fingerprint text;
  v_existing_fingerprint text;
begin
  perform private.require_support_moderator();

  if char_length(btrim(coalesce(p_reference, ''))) not between 1 and 120
     or p_category is null
     or p_category not in ('shortage', 'delivery', 'terms', 'other')
     or char_length(btrim(coalesce(p_summary, ''))) not between 3 and 500
     or char_length(btrim(coalesce(p_reason, ''))) not between 1 and 2000
     or char_length(btrim(coalesce(p_idempotency_key, ''))) not between 8 and 120 then
    raise exception using errcode = '23514', message = 'invalid support case';
  end if;

  v_fingerprint := md5(
    btrim(p_reference) || chr(10) || p_category || chr(10) ||
    btrim(p_summary) || chr(10) || btrim(p_reason)
  );

  -- A retry with the same key AND the same payload by the same moderator is a
  -- replay, not a new case. The unique index closes the small race between the
  -- check and insert.
  select support_case.case_id, support_case.idempotency_fingerprint
    into v_case_id, v_existing_fingerprint
  from private.support_cases as support_case
  where support_case.opened_by = (select auth.uid())
    and support_case.idempotency_key = btrim(p_idempotency_key);
  if found then
    if v_existing_fingerprint <> v_fingerprint then
      raise exception using errcode = '55000', message = 'idempotency_conflict';
    end if;
    return v_case_id;
  end if;

  begin
    insert into private.support_cases (
      reference, category, summary, opened_by, idempotency_key, idempotency_fingerprint
    )
    values (
      btrim(p_reference), p_category, btrim(p_summary),
      (select auth.uid()), btrim(p_idempotency_key), v_fingerprint
    )
    returning case_id into v_case_id;
  exception when unique_violation then
    select support_case.case_id, support_case.idempotency_fingerprint
      into v_case_id, v_existing_fingerprint
    from private.support_cases as support_case
    where support_case.opened_by = (select auth.uid())
      and support_case.idempotency_key = btrim(p_idempotency_key);
    if v_existing_fingerprint <> v_fingerprint then
      raise exception using errcode = '55000', message = 'idempotency_conflict';
    end if;
    return v_case_id;
  end;

  insert into private.support_case_events (case_id, event_type, status, reason, actor_user_id)
  values (v_case_id, 'opened', 'open', btrim(p_reason), (select auth.uid()));

  return v_case_id;
end;
$$;

revoke all on function public.open_support_case(text, text, text, text, text)
  from public, anon;
grant execute on function public.open_support_case(text, text, text, text, text)
  to authenticated;

create or replace function public.add_support_case_note(
  p_case_id uuid,
  p_note text,
  p_expected_version bigint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_id uuid;
begin
  perform private.require_support_moderator();

  if char_length(btrim(coalesce(p_note, ''))) not between 1 and 2000
     or p_expected_version is null or p_expected_version < 0 then
    raise exception using errcode = '23514', message = 'invalid note';
  end if;

  -- Serialize writes on the case, then compare the caller's version with the
  -- event count so a concurrent note cannot be overwritten silently.
  perform 1 from private.support_cases as support_case
  where support_case.case_id = p_case_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'case not found';
  end if;

  if private.support_case_version(p_case_id) <> p_expected_version then
    raise exception using errcode = '55000', message = 'case_changed';
  end if;

  insert into private.support_case_events (case_id, event_type, reason, actor_user_id)
  values (p_case_id, 'note_added', btrim(p_note), (select auth.uid()))
  returning event_id into v_event_id;

  return v_event_id;
end;
$$;

revoke all on function public.add_support_case_note(uuid, text, bigint) from public, anon;
grant execute on function public.add_support_case_note(uuid, text, bigint) to authenticated;

create or replace function public.change_support_case_status(
  p_case_id uuid,
  p_status text,
  p_reason text,
  p_expected_version bigint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_id uuid;
  v_current text;
begin
  perform private.require_support_moderator();

  if p_status is null
     or p_status not in ('open', 'in_review', 'resolved', 'cancelled')
     or char_length(btrim(coalesce(p_reason, ''))) not between 1 and 2000
     or p_expected_version is null or p_expected_version < 0 then
    raise exception using errcode = '23514', message = 'invalid status change';
  end if;

  perform 1 from private.support_cases as support_case
  where support_case.case_id = p_case_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'case not found';
  end if;

  if private.support_case_version(p_case_id) <> p_expected_version then
    raise exception using errcode = '55000', message = 'case_changed';
  end if;

  v_current := private.support_case_status(p_case_id);

  -- Only forward moves plus a reasoned reopen. Anything else needs a new
  -- correction, not a silent jump in status.
  if p_status = v_current then
    raise exception using errcode = '55000', message = 'case_status_unchanged';
  end if;
  if not (
    (v_current = 'open' and p_status in ('in_review', 'resolved', 'cancelled'))
    or (v_current = 'in_review' and p_status in ('resolved', 'cancelled'))
    or (v_current in ('resolved', 'cancelled') and p_status = 'in_review')
  ) then
    raise exception using errcode = '55000', message = 'invalid case transition';
  end if;

  insert into private.support_case_events (case_id, event_type, status, reason, actor_user_id)
  values (p_case_id, 'status_changed', p_status, btrim(p_reason), (select auth.uid()))
  returning event_id into v_event_id;

  return v_event_id;
end;
$$;

revoke all on function public.change_support_case_status(uuid, text, text, bigint)
  from public, anon;
grant execute on function public.change_support_case_status(uuid, text, text, bigint)
  to authenticated;

create or replace function public.record_support_case_compensation(
  p_case_id uuid,
  p_corrects_event_id uuid,
  p_reason text,
  p_expected_version bigint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_id uuid;
begin
  perform private.require_support_moderator();

  if char_length(btrim(coalesce(p_reason, ''))) not between 1 and 2000
     or p_expected_version is null or p_expected_version < 0 then
    raise exception using errcode = '23514', message = 'invalid compensation';
  end if;

  perform 1 from private.support_cases as support_case
  where support_case.case_id = p_case_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'case not found';
  end if;

  if private.support_case_version(p_case_id) <> p_expected_version then
    raise exception using errcode = '55000', message = 'case_changed';
  end if;

  if not exists (
    select 1
    from private.support_case_events as event
    where event.event_id = p_corrects_event_id
      and event.case_id = p_case_id
  ) then
    raise exception using errcode = 'P0002', message = 'event not found';
  end if;

  if exists (
    select 1
    from private.support_case_events as event
    where event.corrects_event_id = p_corrects_event_id
  ) then
    raise exception using errcode = '55000', message = 'event_already_compensated';
  end if;

  insert into private.support_case_events (
    case_id, event_type, reason, corrects_event_id, actor_user_id
  )
  values (
    p_case_id, 'compensated', btrim(p_reason), p_corrects_event_id, (select auth.uid())
  )
  returning event_id into v_event_id;

  return v_event_id;
end;
$$;

revoke all on function public.record_support_case_compensation(uuid, uuid, text, bigint)
  from public, anon;
grant execute on function public.record_support_case_compensation(uuid, uuid, text, bigint)
  to authenticated;

comment on table private.support_cases is
  'Local prototype support cases only; no refunds, payouts, external messages or legal decisions.';

comment on function public.open_support_case(text, text, text, text, text) is
  'Creates a local synthetic support case; the moderator role and reason are checked server-side.';

comment on function public.record_support_case_compensation(uuid, uuid, text, bigint) is
  'Append-only correction of one case event with a reason; never edits or deletes history.';

-- OPS-SUPPORT-01: support case events are append-only and reference the acting
-- moderator by a stable uuid. Account closure must therefore pseudonymize (not
-- delete) a login referenced by a support event, exactly like moderation
-- history. This replaces the privacy migration's function with that added scan.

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
    or exists (select 1 from private.supplier_profile_submissions where submitted_by = v_uid)
    or exists (select 1 from private.platform_supplier_suborder_terms where created_by = v_uid)
    or exists (
      select 1
      from private.platform_supplier_suborder_workflow_events
      where actor_user_id = v_uid
    )
    or exists (select 1 from private.platform_moderation_events where moderator_user_id = v_uid)
    or exists (select 1 from private.support_case_events where actor_user_id = v_uid)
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
