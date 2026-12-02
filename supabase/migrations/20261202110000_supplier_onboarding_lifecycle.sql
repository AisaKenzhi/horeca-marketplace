-- SUP-ONBOARD-01: supplier profile onboarding lifecycle.
--
-- New supplier profiles start as a local draft. The supplier owner/admin
-- submits the profile for review; only then does it appear in the moderator
-- queue. Moderation keeps the existing pending -> approved/rejected boundary.
-- A rejected profile can be revised and resubmitted as a new application.
--
-- All states are LOCAL PROTOTYPE statuses. 'approved' is not a legal
-- verification, quality certification or supplier admission decision.

-- 1. Status domain gains 'draft'; new profiles default to a draft.
alter table public.supplier_profiles
  drop constraint supplier_profiles_verification_status_check;

alter table public.supplier_profiles
  add constraint supplier_profiles_verification_status_check
  check (verification_status in ('draft', 'pending', 'approved', 'rejected'));

alter table public.supplier_profiles
  alter column verification_status set default 'draft';

-- 2. Client inserts must create a draft, never a self-assigned status.
drop policy supplier_profiles_insert_pending on public.supplier_profiles;

create policy supplier_profiles_insert_draft
  on public.supplier_profiles for insert to authenticated
  with check (
    verification_status = 'draft'
    and private.has_org_role(organization_id, array['owner', 'admin']::text[])
    and exists (
      select 1
      from public.organizations as organization
      where organization.id = organization_id
        and organization.organization_type = 'supplier'
    )
  );

-- 3. Append-only submission history: one row per application, so a resubmit
--    never overwrites when or how often a profile was sent to review.
create table private.supplier_profile_submissions (
  submission_id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.supplier_profiles (organization_id) on delete cascade,
  submitted_by uuid not null default auth.uid() references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table private.supplier_profile_submissions enable row level security;
revoke all on table private.supplier_profile_submissions from anon, authenticated;

create index supplier_profile_submissions_organization_idx
  on private.supplier_profile_submissions (organization_id, created_at);

create or replace function private.reject_submission_history_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'submission history is append-only';
end;
$$;

drop trigger if exists supplier_profile_submissions_immutable
  on private.supplier_profile_submissions;
create trigger supplier_profile_submissions_immutable
before update or delete on private.supplier_profile_submissions
for each row execute function private.reject_submission_history_mutation();

-- 4. Submission RPC: draft/rejected -> pending, membership-checked, audited.
create or replace function public.submit_supplier_profile_for_review(
  p_organization_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_status text;
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'auth required';
  end if;

  if not private.has_org_role(
    p_organization_id,
    array['owner', 'admin']::text[]
  ) then
    raise exception using
      errcode = '42501',
      message = 'supplier owner or admin required';
  end if;

  select profile.verification_status
  into v_status
  from public.supplier_profiles as profile
  where profile.organization_id = p_organization_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'profile not found';
  end if;

  -- A pending application must not be duplicated; an approved profile has
  -- nothing to submit.
  if v_status = 'pending' then
    raise exception using errcode = '55000', message = 'already pending';
  end if;
  if v_status not in ('draft', 'rejected') then
    raise exception using errcode = '23514', message = 'profile is not submittable';
  end if;

  update public.supplier_profiles
  set verification_status = 'pending'
  where organization_id = p_organization_id;

  insert into private.supplier_profile_submissions (organization_id, submitted_by)
  values (p_organization_id, v_uid);

  return true;
end;
$$;

revoke all on function public.submit_supplier_profile_for_review(uuid) from public, anon;
grant execute on function public.submit_supplier_profile_for_review(uuid) to authenticated;

comment on function public.submit_supplier_profile_for_review(uuid) is
  'Local prototype onboarding step only; submitting does not verify or admit a supplier.';

-- 5. Submission history is immutable history: a login referenced by it is
--    pseudonymized at account closure instead of deleted. Same body as the
--    privacy migration's close_my_account with the added reference scan.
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
