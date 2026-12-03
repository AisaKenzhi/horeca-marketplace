-- Local abuse limits for side-effecting account-path writes.
--
-- The account path is the security boundary (RLS/grants/RPC), so its limits
-- live in the database, not in the browser. Two dimensions are tracked per
-- authenticated actor: a short burst window and a daily quota window. Windows
-- are epoch-aligned and stored in a private table that clients cannot read or
-- write; only SECURITY DEFINER functions reach it.
--
-- Scope for this local-only task: buyer request submission and supplier CSV
-- import preview/apply. These are the side-effecting writes named by the
-- roadmap (CSV limits, rate/quota, idempotent retries). No hosted, staging or
-- pilot environment is touched and no SLA is claimed.

drop table if exists private.local_abuse_windows;

create table private.local_abuse_windows (
  scope text not null check (char_length(scope) between 3 and 64),
  actor_id uuid not null references auth.users (id) on delete cascade,
  window_start timestamptz not null,
  -- Zero is allowed only for a freshly reserved window row; a denied attempt
  -- leaves both dimensions at their previous value.
  hits integer not null check (hits >= 0),
  primary key (scope, actor_id, window_start)
);

comment on table private.local_abuse_windows is
  'Local-only fixed-window counters for authenticated side-effecting writes. Private: no client read or write; rows older than 7 days are pruned on the next consume for that actor.';

alter table private.local_abuse_windows enable row level security;
revoke all on table private.local_abuse_windows from public, anon, authenticated;

-- Lookup path for the bounded per-actor prune; the primary key already serves
-- the (scope, actor_id, window_start) upsert.
create index local_abuse_windows_actor_start_idx
  on private.local_abuse_windows (actor_id, window_start);

-- Consume one unit from BOTH dimensions or none:
--   * reserve the two window rows (0 hits) so they can be locked;
--   * lock them in a fixed order (rate then quota) to serialize consumers;
--   * decide on both counters before writing, so a quota denial never burns a
--     burst unit and a burst denial never burns a daily unit.
-- Windows are aligned to the Unix epoch, so the same UTC instant always maps
-- to the same window independent of the session time zone.
create or replace function private.consume_local_abuse_limits(
  p_scope text,
  p_rate_max integer,
  p_rate_window_seconds integer,
  p_quota_max integer,
  p_quota_window_seconds integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_rate_scope text;
  v_quota_scope text;
  v_rate_start timestamptz;
  v_quota_start timestamptz;
  v_rate_hits integer;
  v_quota_hits integer;
  v_retry_seconds integer;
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

  v_rate_scope := p_scope || '_rate';
  v_quota_scope := p_scope || '_quota';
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

  -- Bounded retention: only this actor's stale windows are pruned, so the table
  -- cannot grow without limit during a long-lived local stack.
  delete from private.local_abuse_windows as window_row
   where window_row.actor_id = v_uid
     and window_row.window_start < v_now - interval '7 days';

  insert into private.local_abuse_windows as window_row (scope, actor_id, window_start, hits)
  values (v_rate_scope, v_uid, v_rate_start, 0)
  on conflict (scope, actor_id, window_start) do nothing;
  insert into private.local_abuse_windows as window_row (scope, actor_id, window_start, hits)
  values (v_quota_scope, v_uid, v_quota_start, 0)
  on conflict (scope, actor_id, window_start) do nothing;

  select window_row.hits into v_rate_hits
    from private.local_abuse_windows as window_row
   where window_row.scope = v_rate_scope
     and window_row.actor_id = v_uid
     and window_row.window_start = v_rate_start
   for update;
  select window_row.hits into v_quota_hits
    from private.local_abuse_windows as window_row
   where window_row.scope = v_quota_scope
     and window_row.actor_id = v_uid
     and window_row.window_start = v_quota_start
   for update;

  if v_rate_hits + 1 > p_rate_max then
    v_retry_seconds := pg_catalog.ceil(
      extract(
        epoch from (
          v_rate_start + pg_catalog.make_interval(secs => p_rate_window_seconds) - v_now
        )
      )
    )::integer;
    return pg_catalog.jsonb_build_object(
      'allowed', false,
      'reason', 'rate',
      'retry_after_seconds', greatest(1, v_retry_seconds)
    );
  end if;
  if v_quota_hits + 1 > p_quota_max then
    v_retry_seconds := pg_catalog.ceil(
      extract(
        epoch from (
          v_quota_start + pg_catalog.make_interval(secs => p_quota_window_seconds) - v_now
        )
      )
    )::integer;
    return pg_catalog.jsonb_build_object(
      'allowed', false,
      'reason', 'quota',
      'retry_after_seconds', greatest(1, v_retry_seconds)
    );
  end if;

  update private.local_abuse_windows as window_row
     set hits = window_row.hits + 1
   where window_row.scope = v_rate_scope
     and window_row.actor_id = v_uid
     and window_row.window_start = v_rate_start;
  update private.local_abuse_windows as window_row
     set hits = window_row.hits + 1
   where window_row.scope = v_quota_scope
     and window_row.actor_id = v_uid
     and window_row.window_start = v_quota_start;

  return pg_catalog.jsonb_build_object(
    'allowed', true,
    'reason', null,
    'retry_after_seconds', 0
  );
end;
$$;

comment on function private.consume_local_abuse_limits(text, integer, integer, integer, integer) is
  'Local-only atomic rate + quota counter for auth.uid(): increments both windows only when both allow, otherwise increments neither. Not granted to clients.';

revoke all on function private.consume_local_abuse_limits(text, integer, integer, integer, integer)
  from public, anon, authenticated;

-- Enforce a rate + quota pair for one scope, raising SQLSTATE 53400 (the
-- client maps it to the typed rate_limited error) instead of leaking details.
create or replace function private.enforce_local_abuse_limit(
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
  v_result jsonb;
begin
  v_result := private.consume_local_abuse_limits(
    p_scope,
    p_rate_max,
    p_rate_window_seconds,
    p_quota_max,
    p_quota_window_seconds
  );
  if not (v_result ->> 'allowed')::boolean then
    raise exception using errcode = '53400', message = 'local_rate_limit_exceeded';
  end if;
end;
$$;

comment on function private.enforce_local_abuse_limit(text, integer, integer, integer, integer) is
  'Local-only rate + quota enforcement for one side-effecting scope. Raises 53400 local_rate_limit_exceeded; clients map it to a typed error. Not granted to clients.';

revoke all on function private.enforce_local_abuse_limit(text, integer, integer, integer, integer)
  from public, anon, authenticated;

-- Buyer request submission: a request is created once per draft cart, and an
-- idempotent replay returns the existing request without inserting, so retries
-- never consume budget.
create or replace function private.enforce_buyer_request_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  perform private.enforce_local_abuse_limit(
    'buyer_request_submit', 12, 60, 300, 86400
  );
  return new;
end;
$$;

comment on function private.enforce_buyer_request_rate_limit() is
  'Local-only abuse limit on authenticated buyer request inserts (12/min, 300/day per user). System seeds without auth.uid() are exempt.';

revoke all on function private.enforce_buyer_request_rate_limit() from public, anon, authenticated;

drop trigger if exists buyer_request_local_abuse_limit on public.buyer_procurement_requests;
create trigger buyer_request_local_abuse_limit
  before insert on public.buyer_procurement_requests
  for each row execute function private.enforce_buyer_request_rate_limit();

-- Supplier CSV import preview: each preview inserts one import job, so the
-- insert is the abuse-relevant action. A replay of the same idempotency key
-- returns the existing job without inserting and is not limited.
create or replace function private.enforce_catalog_import_preview_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  perform private.enforce_local_abuse_limit(
    'catalog_import_preview', 20, 60, 400, 86400
  );
  return new;
end;
$$;

comment on function private.enforce_catalog_import_preview_rate_limit() is
  'Local-only abuse limit on authenticated CSV import previews (20/min, 400/day per user). System seeds without auth.uid() are exempt.';

revoke all on function private.enforce_catalog_import_preview_rate_limit() from public, anon, authenticated;

drop trigger if exists catalog_import_preview_local_abuse_limit on public.supplier_catalog_imports;
create trigger catalog_import_preview_local_abuse_limit
  before insert on public.supplier_catalog_imports
  for each row execute function private.enforce_catalog_import_preview_rate_limit();

-- Supplier CSV import apply: the apply worker flips a previewed job to applied
-- exactly once; an already-applied replay returns early, so retries never
-- consume budget.
create or replace function private.enforce_catalog_import_apply_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if new.status = 'applied' and old.status is distinct from 'applied' then
    perform private.enforce_local_abuse_limit(
      'catalog_import_apply', 10, 60, 200, 86400
    );
  end if;
  return new;
end;
$$;

comment on function private.enforce_catalog_import_apply_rate_limit() is
  'Local-only abuse limit on authenticated CSV import applies (10/min, 200/day per user). Replays and system updates without auth.uid() are exempt.';

revoke all on function private.enforce_catalog_import_apply_rate_limit() from public, anon, authenticated;

drop trigger if exists catalog_import_apply_local_abuse_limit on public.supplier_catalog_imports;
create trigger catalog_import_apply_local_abuse_limit
  before update on public.supplier_catalog_imports
  for each row execute function private.enforce_catalog_import_apply_rate_limit();
