-- Local in-app inbox + outbox for OPS-NOTIFY-01.
--
-- This is a PROTOTYPE local channel, not email, SMS, push or a messenger. A
-- notification is recorded only when an existing workflow or moderation event
-- already happened; nothing is sent to any external address and no provider is
-- contacted. Recipients are derived server-side from the tenant's memberships;
-- a client never chooses a recipient.
--
-- Two private tables form the boundary:
--   * private.notification_events  -- immutable enqueue facts, deduped by
--     (tenant, event type, object, object version);
--   * private.notification_inbox   -- one row per recipient, with the local
--     delivery state (pending / acknowledged / dead_letter / consent_withheld)
--     and read state.
--
-- Optional (informational) notifications are suppressed for a recipient who
-- has not granted the optional contact consent; operational notifications that
-- need a decision are not gated by consent. There are no client table grants:
-- every read and mutation goes through an allow-listed SECURITY DEFINER RPC.

create table if not exists private.notification_events (
  event_id uuid primary key default gen_random_uuid(),
  -- The workflow or moderation event that caused this notification fact.
  source_event_id uuid not null,
  tenant_id uuid not null references public.organizations (id) on delete restrict,
  event_type text not null check (event_type in (
    'supplier_suborder.awaiting_supplier',
    'supplier_suborder.terms_accepted',
    'supplier_suborder.terms_rejected',
    'buyer_suborder.awaiting_decision',
    'buyer_suborder.terms_accepted',
    'buyer_suborder.terms_rejected',
    'supplier_profile.moderation_approved',
    'supplier_profile.moderation_rejected'
  )),
  object_type text not null check (object_type in ('supplier_suborder', 'supplier_profile')),
  object_id uuid not null,
  object_version integer not null check (object_version > 0),
  -- Small non-sensitive scalars only (versions, decisions). No PII.
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now(),
  unique (tenant_id, event_type, object_id, object_version),
  unique (source_event_id)
);

create index if not exists notification_events_tenant_idx
  on private.notification_events (tenant_id, created_at desc);

alter table private.notification_events enable row level security;
revoke all on table private.notification_events from public, anon, authenticated;

create table if not exists private.notification_inbox (
  notification_id uuid primary key default gen_random_uuid(),
  event_id uuid not null references private.notification_events (event_id) on delete restrict,
  tenant_id uuid not null references public.organizations (id) on delete restrict,
  recipient_user_id uuid not null,
  recipient_role text not null,
  event_type text not null,
  object_type text not null,
  object_id uuid not null,
  object_version integer not null,
  deep_link text not null check (deep_link ~ '^#[a-z0-9-]+$'),
  optional boolean not null,
  state text not null default 'pending'
    check (state in ('pending', 'acknowledged', 'dead_letter', 'consent_withheld')),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_delay_ms integer
    check (next_attempt_delay_ms is null or next_attempt_delay_ms >= 0),
  last_error text check (last_error is null or char_length(last_error) <= 160),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  -- Dedupe per recipient: replaying the same source fact never double-creates.
  unique (event_id, recipient_user_id)
);

create index if not exists notification_inbox_recipient_idx
  on private.notification_inbox (recipient_user_id, created_at desc);
create index if not exists notification_inbox_outbox_idx
  on private.notification_inbox (state, created_at);

alter table private.notification_inbox enable row level security;
revoke all on table private.notification_inbox from public, anon, authenticated;

-- Enqueue facts are append-only. Delivery/read state on the inbox row may
-- change, but only through the RPCs below and only along the allowed paths.
create or replace function private.reject_notification_event_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'notification events are append-only';
end;
$$;

revoke all on function private.reject_notification_event_mutation()
  from public, anon, authenticated;

drop trigger if exists notification_events_immutable on private.notification_events;
create trigger notification_events_immutable
before update or delete on private.notification_events
for each row execute function private.reject_notification_event_mutation();

create or replace function private.guard_notification_inbox_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Facts copied from the source event are immutable; only the delivery/read
  -- columns may move.
  if new.event_id is distinct from old.event_id
     or new.tenant_id is distinct from old.tenant_id
     or new.recipient_user_id is distinct from old.recipient_user_id
     or new.recipient_role is distinct from old.recipient_role
     or new.event_type is distinct from old.event_type
     or new.object_type is distinct from old.object_type
     or new.object_id is distinct from old.object_id
     or new.object_version is distinct from old.object_version
     or new.deep_link is distinct from old.deep_link
     or new.optional is distinct from old.optional
     or new.created_at is distinct from old.created_at then
    raise exception using errcode = '55000', message = 'notification facts are immutable';
  end if;

  -- A notification suppressed by consent never becomes a message and is never
  -- mutated; delivery and retry states terminate after acknowledgement or
  -- dead-lettering.
  if old.state = 'consent_withheld' then
    raise exception using errcode = '55000', message = 'withheld notification cannot change';
  end if;
  if new.state is distinct from old.state
     and not (old.state = 'pending' and new.state in ('pending', 'acknowledged', 'dead_letter')) then
    raise exception using errcode = '55000', message = 'notification state transition is invalid';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_notification_inbox_update()
  from public, anon, authenticated;

drop trigger if exists notification_inbox_guard on private.notification_inbox;
create trigger notification_inbox_guard
before update on private.notification_inbox
for each row execute function private.guard_notification_inbox_update();

-- Deletion is not exposed to any client role: the tables have `revoke all` and
-- RLS, matching the other private history tables. A trusted database owner can
-- still remove a whole tenant during local fixture cleanup, which is why no
-- delete-blocking trigger is installed here.

-- Informational events may be suppressed by opt-out; operational events that
-- need a decision are delivered regardless of the optional contact consent.
create or replace function private.notification_is_optional(p_event_type text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_event_type in (
    'buyer_suborder.terms_accepted',
    'supplier_suborder.terms_accepted'
  );
$$;

revoke all on function private.notification_is_optional(text)
  from public, anon, authenticated;

-- Latest append-only consent decision wins. No row means "not granted".
create or replace function private.notification_consent_granted(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select decision.optional_contact_consent
      from private.data_notice_decisions as decision
      where decision.user_id = p_user_id
      order by decision.decided_at desc, decision.id desc
      limit 1
    ),
    false
  );
$$;

revoke all on function private.notification_consent_granted(uuid)
  from public, anon, authenticated;

-- The single enqueue path. It records the immutable fact once and derives one
-- inbox row per eligible member of the receiving tenant. A disabled account is
-- skipped; a member without consent is recorded as consent_withheld for the
-- informational event types only.
create or replace function private.enqueue_notification(
  p_source_event_id uuid,
  p_tenant_id uuid,
  p_event_type text,
  p_object_type text,
  p_object_id uuid,
  p_object_version integer,
  p_deep_link text,
  p_payload jsonb,
  p_roles text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_id uuid;
  v_optional boolean;
  v_recipient record;
  v_state text;
begin
  if p_source_event_id is null
     or p_tenant_id is null
     or p_object_id is null
     or p_object_version is null
     or p_object_version < 1
     or p_roles is null
     or coalesce(array_length(p_roles, 1), 0) = 0 then
    raise exception using errcode = '23514', message = 'invalid notification enqueue';
  end if;

  insert into private.notification_events (
    source_event_id, tenant_id, event_type, object_type, object_id,
    object_version, payload
  ) values (
    p_source_event_id, p_tenant_id, p_event_type, p_object_type, p_object_id,
    p_object_version, coalesce(p_payload, '{}'::jsonb)
  )
  on conflict (tenant_id, event_type, object_id, object_version) do nothing
  returning event_id into v_event_id;

  -- Replay of the same fact: the recipient rows already exist.
  if v_event_id is null then
    return;
  end if;

  v_optional := private.notification_is_optional(p_event_type);

  for v_recipient in
    select membership.user_id, membership.role
    from public.organization_memberships as membership
    where membership.organization_id = p_tenant_id
      and membership.role = any(p_roles)
    order by membership.user_id
  loop
    if private.account_is_disabled(v_recipient.user_id) then
      continue;
    end if;
    if v_optional and not private.notification_consent_granted(v_recipient.user_id) then
      v_state := 'consent_withheld';
    else
      v_state := 'pending';
    end if;
    insert into private.notification_inbox (
      event_id, tenant_id, recipient_user_id, recipient_role, event_type,
      object_type, object_id, object_version, deep_link, optional, state
    ) values (
      v_event_id, p_tenant_id, v_recipient.user_id, v_recipient.role, p_event_type,
      p_object_type, p_object_id, p_object_version, p_deep_link, v_optional, v_state
    )
    on conflict (event_id, recipient_user_id) do nothing;
  end loop;
end;
$$;

revoke all on function private.enqueue_notification(
  uuid, uuid, text, text, uuid, integer, text, jsonb, text[]
) from public, anon, authenticated;

-- Source 1: supplier suborder workflow events. One event notifies either the
-- supplier org or the buyer org, depending on who has to act (or who should
-- know). Deep links point at the account section that shows the object.
create or replace function private.enqueue_workflow_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.event_type = 'request_routed' then
    perform private.enqueue_notification(
      new.event_id, new.supplier_organization_id,
      'supplier_suborder.awaiting_supplier', 'supplier_suborder',
      new.supplier_suborder_id, new.workflow_version, '#workspace-inbox',
      pg_catalog.jsonb_build_object(
        'workflow_version', new.workflow_version,
        'terms_version', new.terms_version
      ),
      array['owner', 'admin', 'order_operator']
    );
  elsif new.event_type = 'supplier_accepted' then
    perform private.enqueue_notification(
      new.event_id, new.organization_id,
      'buyer_suborder.terms_accepted', 'supplier_suborder',
      new.supplier_suborder_id, new.workflow_version, '#workspace-terms',
      pg_catalog.jsonb_build_object(
        'workflow_version', new.workflow_version,
        'terms_version', new.terms_version
      ),
      array['owner', 'admin', 'buyer', 'viewer']
    );
  elsif new.event_type = 'supplier_rejected' then
    perform private.enqueue_notification(
      new.event_id, new.organization_id,
      'buyer_suborder.terms_rejected', 'supplier_suborder',
      new.supplier_suborder_id, new.workflow_version, '#workspace-terms',
      pg_catalog.jsonb_build_object(
        'workflow_version', new.workflow_version,
        'terms_version', new.terms_version
      ),
      array['owner', 'admin', 'buyer']
    );
  elsif new.event_type = 'supplier_version_proposed' then
    perform private.enqueue_notification(
      new.event_id, new.organization_id,
      'buyer_suborder.awaiting_decision', 'supplier_suborder',
      new.supplier_suborder_id, new.workflow_version, '#workspace-terms',
      pg_catalog.jsonb_build_object(
        'workflow_version', new.workflow_version,
        'terms_version', new.terms_version
      ),
      array['owner', 'admin', 'buyer']
    );
  elsif new.event_type = 'buyer_version_accepted' then
    perform private.enqueue_notification(
      new.event_id, new.supplier_organization_id,
      'supplier_suborder.terms_accepted', 'supplier_suborder',
      new.supplier_suborder_id, new.workflow_version, '#workspace-inbox',
      pg_catalog.jsonb_build_object(
        'workflow_version', new.workflow_version,
        'terms_version', new.terms_version
      ),
      array['owner', 'admin', 'order_operator']
    );
  elsif new.event_type = 'buyer_version_rejected' then
    perform private.enqueue_notification(
      new.event_id, new.supplier_organization_id,
      'supplier_suborder.terms_rejected', 'supplier_suborder',
      new.supplier_suborder_id, new.workflow_version, '#workspace-inbox',
      pg_catalog.jsonb_build_object(
        'workflow_version', new.workflow_version,
        'terms_version', new.terms_version
      ),
      array['owner', 'admin', 'order_operator']
    );
  end if;
  return new;
end;
$$;

revoke all on function private.enqueue_workflow_notification()
  from public, anon, authenticated;

drop trigger if exists platform_supplier_suborder_events_notify
  on private.platform_supplier_suborder_workflow_events;
create trigger platform_supplier_suborder_events_notify
after insert on private.platform_supplier_suborder_workflow_events
for each row execute function private.enqueue_workflow_notification();

-- Source 2: moderation decisions. The supplier org learns the outcome; the
-- decision itself is the object version (a monotonic per-org counter).
create or replace function private.enqueue_moderation_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version integer;
begin
  select count(*)::integer into v_version
  from private.platform_moderation_events as event
  where event.supplier_organization_id = new.supplier_organization_id;

  perform private.enqueue_notification(
    new.event_id, new.supplier_organization_id,
    case new.decision
      when 'approve' then 'supplier_profile.moderation_approved'
      else 'supplier_profile.moderation_rejected'
    end,
    'supplier_profile', new.supplier_organization_id, v_version,
    '#workspace-profile',
    pg_catalog.jsonb_build_object('decision', new.decision),
    array['owner', 'admin']
  );
  return new;
end;
$$;

revoke all on function private.enqueue_moderation_notification()
  from public, anon, authenticated;

drop trigger if exists platform_moderation_events_notify
  on private.platform_moderation_events;
create trigger platform_moderation_events_notify
after insert on private.platform_moderation_events
for each row execute function private.enqueue_moderation_notification();

-- ---------------------------------------------------------------------------
-- Read / mutate RPCs (authenticated only; no table grants).
-- ---------------------------------------------------------------------------

create or replace function public.list_my_notifications(
  p_before_created_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 50
)
returns table (
  notification_id uuid,
  tenant_id uuid,
  tenant_name text,
  event_type text,
  object_type text,
  object_id uuid,
  object_version integer,
  deep_link text,
  optional boolean,
  state text,
  attempts integer,
  read_at timestamptz,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    inbox.notification_id, inbox.tenant_id, tenant.name,
    inbox.event_type, inbox.object_type,
    inbox.object_id, inbox.object_version, inbox.deep_link, inbox.optional,
    inbox.state, inbox.attempts, inbox.read_at, inbox.created_at
  from private.notification_inbox as inbox
  join public.organization_memberships as membership
    on membership.organization_id = inbox.tenant_id
   and membership.user_id = inbox.recipient_user_id
   -- A role change ends access to notices queued for the previous role.
   and membership.role = inbox.recipient_role
  join public.organizations as tenant on tenant.id = inbox.tenant_id
  where inbox.recipient_user_id = (select auth.uid())
    and inbox.state <> 'consent_withheld'
    and not private.account_is_disabled((select auth.uid()))
    and (
      p_before_created_at is null
      or (inbox.created_at, inbox.notification_id)
        < (p_before_created_at, coalesce(p_before_id, '00000000-0000-0000-0000-000000000000'::uuid))
    )
  order by inbox.created_at desc, inbox.notification_id desc
  limit greatest(1, least(coalesce(p_limit, 50), 100));
$$;

revoke all on function public.list_my_notifications(timestamptz, uuid, integer)
  from public, anon;
grant execute on function public.list_my_notifications(timestamptz, uuid, integer)
  to authenticated;

create or replace function public.my_notification_unread_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from private.notification_inbox as inbox
  join public.organization_memberships as membership
    on membership.organization_id = inbox.tenant_id
   and membership.user_id = inbox.recipient_user_id
   and membership.role = inbox.recipient_role
  where inbox.recipient_user_id = (select auth.uid())
    and inbox.state <> 'consent_withheld'
    and inbox.read_at is null
    and not private.account_is_disabled((select auth.uid()));
$$;

revoke all on function public.my_notification_unread_count() from public, anon;
grant execute on function public.my_notification_unread_count() to authenticated;

create or replace function public.mark_my_notification_read(p_notification_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_account();
begin
  update private.notification_inbox as inbox
     set read_at = coalesce(inbox.read_at, now())
   where inbox.notification_id = p_notification_id
     and inbox.recipient_user_id = v_uid
     and inbox.state <> 'consent_withheld'
     and exists (
       select 1
       from public.organization_memberships as membership
       where membership.organization_id = inbox.tenant_id
         and membership.user_id = v_uid
         and membership.role = inbox.recipient_role
     );
  return found;
end;
$$;

revoke all on function public.mark_my_notification_read(uuid) from public, anon;
grant execute on function public.mark_my_notification_read(uuid) to authenticated;

create or replace function public.mark_all_my_notifications_read()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_account();
  v_count integer;
begin
  with updated as (
    update private.notification_inbox as inbox
       set read_at = now()
     where inbox.recipient_user_id = v_uid
       and inbox.state <> 'consent_withheld'
       and inbox.read_at is null
       and exists (
         select 1
         from public.organization_memberships as membership
         where membership.organization_id = inbox.tenant_id
           and membership.user_id = v_uid
           and membership.role = inbox.recipient_role
       )
    returning 1
  )
  select count(*)::integer into v_count from updated;
  return coalesce(v_count, 0);
end;
$$;

revoke all on function public.mark_all_my_notifications_read() from public, anon;
grant execute on function public.mark_all_my_notifications_read() to authenticated;

-- Trusted local delivery queue. Only a platform moderator may see it, and the
-- projection never exposes the recipient user id or any payload.
create or replace function public.list_notification_outbox(
  p_active_only boolean default false,
  p_before_created_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 50
)
returns table (
  notification_id uuid,
  tenant_id uuid,
  event_type text,
  object_type text,
  object_id uuid,
  object_version integer,
  recipient_role text,
  optional boolean,
  state text,
  attempts integer,
  next_attempt_delay_ms integer,
  last_error text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_moderator() then
    raise exception using errcode = '42501', message = 'moderator role required';
  end if;
  return query
    select
      inbox.notification_id, inbox.tenant_id, inbox.event_type, inbox.object_type,
      inbox.object_id, inbox.object_version, inbox.recipient_role, inbox.optional,
      inbox.state, inbox.attempts, inbox.next_attempt_delay_ms, inbox.last_error,
      inbox.created_at
    from private.notification_inbox as inbox
    where inbox.state <> 'consent_withheld'
      and (
        not coalesce(p_active_only, false)
        or inbox.state in ('pending', 'dead_letter')
      )
      and (
        p_before_created_at is null
        or (inbox.created_at, inbox.notification_id)
          < (p_before_created_at, coalesce(p_before_id, '00000000-0000-0000-0000-000000000000'::uuid))
      )
    order by inbox.created_at desc, inbox.notification_id desc
    limit greatest(1, least(coalesce(p_limit, 50), 100));
end;
$$;

revoke all on function public.list_notification_outbox(boolean, timestamptz, uuid, integer)
  from public, anon;
grant execute on function public.list_notification_outbox(boolean, timestamptz, uuid, integer)
  to authenticated;

create or replace function public.acknowledge_notification_delivery(
  p_notification_id uuid,
  p_expected_attempts integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inbox private.notification_inbox%rowtype;
begin
  if not private.is_platform_moderator() then
    raise exception using errcode = '42501', message = 'moderator role required';
  end if;

  select * into v_inbox
  from private.notification_inbox as inbox
  where inbox.notification_id = p_notification_id
  for update;
  if not found then
    raise exception using errcode = '55000', message = 'notification_not_found';
  end if;
  if v_inbox.state <> 'pending' then
    raise exception using errcode = '55000', message = 'notification_not_pending';
  end if;
  if p_expected_attempts is null or v_inbox.attempts <> p_expected_attempts then
    raise exception using errcode = '40001', message = 'notification_changed';
  end if;

  update private.notification_inbox as inbox
     set state = 'acknowledged',
         attempts = inbox.attempts + 1,
         next_attempt_delay_ms = null,
         last_error = null
   where inbox.notification_id = p_notification_id;
  return true;
end;
$$;

revoke all on function public.acknowledge_notification_delivery(uuid, integer)
  from public, anon;
grant execute on function public.acknowledge_notification_delivery(uuid, integer)
  to authenticated;

create or replace function public.record_notification_failure(
  p_notification_id uuid,
  p_expected_attempts integer,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inbox private.notification_inbox%rowtype;
  v_attempts integer;
  v_state text;
  v_delay integer;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not private.is_platform_moderator() then
    raise exception using errcode = '42501', message = 'moderator role required';
  end if;
  if char_length(v_reason) not between 1 and 160 then
    raise exception using errcode = '23514', message = 'invalid notification failure reason';
  end if;

  select * into v_inbox
  from private.notification_inbox as inbox
  where inbox.notification_id = p_notification_id
  for update;
  if not found then
    raise exception using errcode = '55000', message = 'notification_not_found';
  end if;
  if v_inbox.state <> 'pending' then
    raise exception using errcode = '55000', message = 'notification_not_pending';
  end if;
  if p_expected_attempts is null or v_inbox.attempts <> p_expected_attempts then
    raise exception using errcode = '40001', message = 'notification_changed';
  end if;

  v_attempts := v_inbox.attempts + 1;
  if v_attempts >= 3 then
    v_state := 'dead_letter';
    v_delay := null;
  else
    -- Local reversible backoff: [0, 1000, 5000]. Not an SLA or a timer.
    v_state := 'pending';
    v_delay := case v_attempts when 1 then 1000 else 5000 end;
  end if;

  update private.notification_inbox as inbox
     set state = v_state,
         attempts = v_attempts,
         next_attempt_delay_ms = v_delay,
         last_error = left(v_reason, 160)
   where inbox.notification_id = p_notification_id;

  return pg_catalog.jsonb_build_object('state', v_state, 'attempts', v_attempts);
end;
$$;

revoke all on function public.record_notification_failure(uuid, integer, text)
  from public, anon;
grant execute on function public.record_notification_failure(uuid, integer, text)
  to authenticated;

comment on table private.notification_events is
  'Local OPS-NOTIFY enqueue facts. Append-only; nothing is sent externally.';
comment on table private.notification_inbox is
  'Local OPS-NOTIFY per-recipient inbox/delivery state. Nothing is sent externally.';
comment on function public.list_my_notifications(timestamptz, uuid, integer) is
  'Allow-listed, keyset-paginated inbox projection for the calling member only.';
comment on function public.list_notification_outbox(boolean, timestamptz, uuid, integer) is
  'Trusted, keyset-paginated local delivery queue; shows no recipient id.';
