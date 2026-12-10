-- SUP-ONBOARD-01: supplier onboarding lifecycle on the local synthetic stack.
-- draft -> pending -> approved/rejected, with duplicate, self-service,
-- leakage and privacy-closure coverage.
begin;
select plan(39);

insert into auth.users (id,instance_id,aud,role,email,encrypted_password,email_confirmed_at) values
 ('5f000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','onboard-owner@example.test','',now()),
 ('5f000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','onboard-catalog@example.test','',now()),
 ('5f000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','onboard-outsider@example.test','',now()),
 ('5f000000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','onboard-moderator@example.test','',now()),
 ('5f000000-0000-4000-8000-000000000005','00000000-0000-0000-0000-000000000000','authenticated','authenticated','onboard-buyer@example.test','',now()),
 ('5f000000-0000-4000-8000-000000000006','00000000-0000-0000-0000-000000000000','authenticated','authenticated','onboard-sole@example.test','',now());

-- Fixtures are written as the trusted postgres role. Organizations are created
-- per creator with the matching synthetic JWT claim so the ownership trigger
-- stays honest; behaviour checks below switch to authenticated.
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000001',true);
insert into public.organizations(id,name,organization_type,created_by) values
 ('60000000-0000-4000-8000-000000000001','Onboard Supplier A','supplier','5f000000-0000-4000-8000-000000000001'),
 ('60000000-0000-4000-8000-000000000002','Onboard Supplier B','supplier','5f000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000003',true);
insert into public.organizations(id,name,organization_type,created_by) values
 ('60000000-0000-4000-8000-000000000003','Onboard Outsider Supplier','supplier','5f000000-0000-4000-8000-000000000003');
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000005',true);
insert into public.organizations(id,name,organization_type,created_by) values
 ('60000000-0000-4000-8000-000000000004','Onboard Buyer','buyer','5f000000-0000-4000-8000-000000000005');
-- The organizations trigger adds each creator as an owner membership.
insert into public.organization_memberships(organization_id,user_id,role) values
 ('60000000-0000-4000-8000-000000000001','5f000000-0000-4000-8000-000000000002','catalog_operator'),
 ('60000000-0000-4000-8000-000000000002','5f000000-0000-4000-8000-000000000006','buyer');

-- Only a trusted SQL writer can grant the platform moderator role.
insert into private.platform_moderators(user_id,granted_by) values
 ('5f000000-0000-4000-8000-000000000004','5f000000-0000-4000-8000-000000000004');

select ok(
  not has_table_privilege('anon','private.supplier_profile_submissions','SELECT')
  and not has_table_privilege('authenticated','private.supplier_profile_submissions','SELECT')
  and not has_table_privilege('authenticated','private.supplier_profile_submissions','INSERT')
  and not has_table_privilege('authenticated','private.supplier_profile_submissions','UPDATE')
  and not has_table_privilege('authenticated','private.supplier_profile_submissions','DELETE'),
  'submission history has no direct client grants');
select ok(
  (select relrowsecurity from pg_class where oid='private.supplier_profile_submissions'::regclass),
  'submission history has RLS enabled');
select ok(
  not has_function_privilege('anon','public.submit_supplier_profile_for_review(uuid)','EXECUTE')
  and has_function_privilege('authenticated','public.submit_supplier_profile_for_review(uuid)','EXECUTE'),
  'submission RPC is granted to authenticated only');

-- Lifecycle: creation is a draft the supplier controls.
set local role authenticated;
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000001',true);
insert into public.supplier_profiles(organization_id,display_name) values
  ('60000000-0000-4000-8000-000000000001','Onboard Draft Supplier');
select is(
  (select verification_status from public.supplier_profiles
   where organization_id='60000000-0000-4000-8000-000000000001'),
  'draft','a new supplier profile starts as a draft');
select throws_ok(
  $$insert into public.supplier_profiles(organization_id,display_name) values
     ('60000000-0000-4000-8000-000000000001','Duplicate profile')$$,
  '23505',null,'one organization cannot create a duplicate profile');
select throws_ok(
  $$insert into public.supplier_profiles(organization_id,display_name,verification_status) values
     ('60000000-0000-4000-8000-000000000003','Self approved','approved')$$,
  '42501',null,'a supplier cannot assign its own verification status');
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000005',true);
select throws_ok(
  $$insert into public.supplier_profiles(organization_id,display_name) values
     ('60000000-0000-4000-8000-000000000004','Buyer org profile')$$,
  '42501',null,'a buyer organization cannot create a supplier profile');

-- Submission rights and application leakage.
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000002',true);
select throws_ok(
  $$select public.submit_supplier_profile_for_review('60000000-0000-4000-8000-000000000001')$$,
  '42501','supplier owner or admin required','catalog operator cannot submit the profile');
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000003',true);
select throws_ok(
  $$select public.submit_supplier_profile_for_review('60000000-0000-4000-8000-000000000001')$$,
  '42501','supplier owner or admin required','a non-member cannot submit a foreign profile');
select is(
  (select count(*)::integer from public.supplier_profiles
   where organization_id='60000000-0000-4000-8000-000000000001'),
  0,'a draft profile is not visible to another supplier');
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000005',true);
select is(
  (select count(*)::integer from public.supplier_profiles
   where organization_id='60000000-0000-4000-8000-000000000001'),
  0,'a draft profile is not visible to a buyer by guessed id');
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000004',true);
select is(
  (select count(*)::integer from public.list_pending_supplier_profiles()),
  0,'a draft profile does not reach the moderator queue');

-- draft -> pending: the owner submits for review.
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000001',true);
select ok(
  public.submit_supplier_profile_for_review('60000000-0000-4000-8000-000000000001'),
  'the owner submits the draft for review');
select is(
  (select verification_status from public.supplier_profiles
   where organization_id='60000000-0000-4000-8000-000000000001'),
  'pending','a submitted profile is pending');
reset role;
select is(
  (select count(*)::integer from private.supplier_profile_submissions
   where organization_id='60000000-0000-4000-8000-000000000001'),
  1,'one submission event is recorded');
set local role authenticated;
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000001',true);
select throws_ok(
  $$select public.submit_supplier_profile_for_review('60000000-0000-4000-8000-000000000001')$$,
  '55000','already pending','a pending application cannot be duplicated');
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000004',true);
select is(
  (select count(*)::integer from public.list_pending_supplier_profiles()),
  1,'a submitted profile reaches the moderator queue');

-- pending -> rejected -> resubmit -> approved.
reset role;
select ok(
  public.decide_supplier_verification('60000000-0000-4000-8000-000000000001','reject','synthetic rejection',
    (select submission_id from private.supplier_profile_submissions
     where organization_id='60000000-0000-4000-8000-000000000001'
     order by submission_seq desc limit 1)) is not null,
  'the moderator records a rejection for the reviewed application');
select is(
  (select verification_status from public.supplier_profiles
   where organization_id='60000000-0000-4000-8000-000000000001'),
  'rejected','a rejected profile is rejected');
set local role authenticated;
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000001',true);
select ok(
  public.submit_supplier_profile_for_review('60000000-0000-4000-8000-000000000001'),
  'the owner resubmits the rejected profile');
select is(
  (select verification_status from public.supplier_profiles
   where organization_id='60000000-0000-4000-8000-000000000001'),
  'pending','a resubmitted profile is pending again');
reset role;
select is(
  (select count(*)::integer from private.supplier_profile_submissions
   where organization_id='60000000-0000-4000-8000-000000000001'),
  2,'a resubmission appends a new event instead of overwriting');
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000004',true);
select throws_ok(
  $$select public.decide_supplier_verification('60000000-0000-4000-8000-000000000001','approve','stale synthetic decision',
     (select submission_id from private.supplier_profile_submissions
      where organization_id='60000000-0000-4000-8000-000000000001'
      order by submission_seq asc limit 1))$$,
  '55000','application_changed','a decision naming a superseded application is rejected');
select is(
  (select verification_status from public.supplier_profiles
   where organization_id='60000000-0000-4000-8000-000000000001'),
  'pending','a stale decision leaves the resubmission pending');
select ok(
  public.decide_supplier_verification('60000000-0000-4000-8000-000000000001','approve','synthetic approval',
    (select submission_id from private.supplier_profile_submissions
     where organization_id='60000000-0000-4000-8000-000000000001'
     order by submission_seq desc limit 1)) is not null,
  'the moderator records an approval for the current application');
select is(
  (select count(*)::integer from public.list_pending_supplier_profiles()),
  0,'the decided profile leaves the moderator queue');
select ok(
  (select submission_id is not null from private.platform_moderation_events
   where supplier_organization_id='60000000-0000-4000-8000-000000000001'
   order by decision_seq desc limit 1),
  'the decision event records the reviewed application');
select is(
  (select verification_status from public.supplier_profiles
   where organization_id='60000000-0000-4000-8000-000000000001'),
  'approved','an approved profile is approved');
set local role authenticated;
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000001',true);
select throws_ok(
  $$select public.submit_supplier_profile_for_review('60000000-0000-4000-8000-000000000001')$$,
  '23514','profile is not submittable','an approved profile cannot be resubmitted');
select is(
  (select decision from public.latest_supplier_profile_review('60000000-0000-4000-8000-000000000001')),
  'approve','the owner sees the latest review decision');
select is(
  (select reason from public.latest_supplier_profile_review('60000000-0000-4000-8000-000000000001')),
  'synthetic approval','the owner sees the latest review reason');
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000003',true);
select throws_ok(
  $$select public.latest_supplier_profile_review('60000000-0000-4000-8000-000000000001')$$,
  '42501','supplier owner or admin required','a non-member cannot read the review outcome');
reset role;

-- Submission history is append-only.
select throws_ok(
  $$update private.supplier_profile_submissions set created_at = now()$$,
  'P0001',null,'submission history cannot be updated');
select throws_ok(
  $$delete from private.supplier_profile_submissions$$,
  'P0001',null,'submission history cannot be deleted');

-- A submission is immutable history: closing the submitter's account keeps a
-- stable pseudonymous login instead of deleting it.
set local role authenticated;
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000001',true);
select ok(
  public.transfer_organization_ownership(
    '60000000-0000-4000-8000-000000000002',
    '5f000000-0000-4000-8000-000000000006',
    'synthetic handoff for the closure case'
  ),
  'ownership of the second supplier is handed to the sole user');
reset role;
delete from public.organization_memberships
where organization_id='60000000-0000-4000-8000-000000000002'
  and user_id='5f000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','5f000000-0000-4000-8000-000000000006',true);
insert into public.supplier_profiles(organization_id,display_name) values
  ('60000000-0000-4000-8000-000000000002','Onboard Closure Supplier');
select ok(
  public.submit_supplier_profile_for_review('60000000-0000-4000-8000-000000000002'),
  'the new owner submits the second profile');
select is(
  (select public.close_my_account('synthetic closure after submission') ->> 'mode'),
  'pseudonymized','a submission reference keeps the login pseudonymized');
reset role;
select ok(
  (select email like 'closed+%@deleted.invalid' from auth.users
   where id='5f000000-0000-4000-8000-000000000006'),
  'the submitter login is pseudonymized');
select is(
  (select count(*)::integer from private.supplier_profile_submissions
   where organization_id='60000000-0000-4000-8000-000000000002'),
  1,'the submission history survives the account closure');

select * from finish();
rollback;
