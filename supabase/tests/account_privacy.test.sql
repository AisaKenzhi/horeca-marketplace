-- SEC-PRIVACY-01 / ACC-DELETE-01: local privacy export, consent and closure.
--
-- Synthetic data only. Proves the local boundary: anon cannot call the RPCs,
-- the caller sees only their own export, history stays append-only, a linked
-- login is pseudonymized and disabled while an unlinked login is deleted, and
-- a shared organization must transfer ownership before its owner can close the
-- account.

begin;
select plan(48);

insert into auth.users (id,instance_id,aud,role,email,encrypted_password,email_confirmed_at) values
 ('55000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-owner@example.test','',now()),
 ('55000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-member@example.test','',now()),
 ('55000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-outsider@example.test','',now()),
 ('55000000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-supplier@example.test','',now()),
 ('55000000-0000-4000-8000-000000000005','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-unlinked@example.test','',now());

select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000001',true);
insert into public.organizations(id,name,organization_type,created_by) values
 ('56000000-0000-4000-8000-000000000001','Privacy Buyer Org','buyer','55000000-0000-4000-8000-000000000001');
insert into public.organization_memberships(organization_id,user_id,role) values
 ('56000000-0000-4000-8000-000000000001','55000000-0000-4000-8000-000000000002','buyer');

select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000004',true);
insert into public.organizations(id,name,organization_type,created_by) values
 ('56000000-0000-4000-8000-000000000002','Privacy Supplier Org','supplier','55000000-0000-4000-8000-000000000004');
insert into public.supplier_profiles(organization_id,display_name,verification_status) values
 ('56000000-0000-4000-8000-000000000002','Privacy Supplier','approved');
insert into public.catalog_offers(
  id,supplier_organization_id,supplier_sku,title,category,sell_unit_label,
  units_per_sell_unit,pack_amount,pack_base_unit,price_amount,currency,
  moq,order_step,availability,is_published
) values (
  '57000000-0000-4000-8000-000000000001','56000000-0000-4000-8000-000000000002',
  'PRIV-1','Privacy rice','Grocery','bag 5 kg',1,5,'kg',420000,'KZT',1,1,'in_stock',true
);

select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000001',true);
insert into public.buyer_locations(id,organization_id,name,address,delivery_zone) values
 ('58000000-0000-4000-8000-000000000001','56000000-0000-4000-8000-000000000001','Privacy Kitchen','12 Synthetic Street','almaty');
insert into public.buyer_procurement_lists(id,organization_id,name,created_by) values
 ('59000000-0000-4000-8000-000000000001','56000000-0000-4000-8000-000000000001','Privacy weekly list','55000000-0000-4000-8000-000000000001');
insert into public.buyer_procurement_list_items(id,organization_id,list_id,catalog_offer_id,quantity) values
 ('5a000000-0000-4000-8000-000000000001','56000000-0000-4000-8000-000000000001','59000000-0000-4000-8000-000000000001','57000000-0000-4000-8000-000000000001',2);
insert into public.buyer_draft_carts(id,organization_id,source_list_name,created_by) values
 ('5b000000-0000-4000-8000-000000000001','56000000-0000-4000-8000-000000000001','Privacy weekly list','55000000-0000-4000-8000-000000000001');
insert into public.buyer_procurement_requests(
  id,organization_id,draft_cart_id,buyer_location_id,source_list_name,
  idempotency_key,payload_fingerprint,submitted_by,
  buyer_location_name,buyer_location_address,buyer_location_delivery_zone
) values (
  '5c000000-0000-4000-8000-000000000001','56000000-0000-4000-8000-000000000001',
  '5b000000-0000-4000-8000-000000000001','58000000-0000-4000-8000-000000000001',
  'Privacy weekly list','5d000000-0000-4000-8000-000000000001',
  repeat('a',64),'55000000-0000-4000-8000-000000000001',
  'Privacy Kitchen','12 Synthetic Street','almaty'
);
insert into public.organization_invitations(organization_id,email,role,token_hash,invited_by,expires_at) values
 ('56000000-0000-4000-8000-000000000001','privacy-outsider@example.test','viewer',extensions.digest('synthetic-invite-token','sha256'),'55000000-0000-4000-8000-000000000001',now()+interval '7 days');

-- Grants: the private tables and the new RPCs are not a browser boundary.
select ok(
  not has_table_privilege('authenticated','private.account_privacy_states','SELECT')
  and not has_table_privilege('authenticated','private.data_notice_decisions','SELECT')
  and not has_table_privilege('authenticated','private.account_privacy_events','SELECT')
  and not has_table_privilege('anon','private.account_privacy_events','SELECT'),
  'private privacy tables have no client grants');
select ok(
  not has_function_privilege('anon','public.my_privacy_status()','EXECUTE')
  and not has_function_privilege('anon','public.export_my_data()','EXECUTE')
  and not has_function_privilege('anon','public.record_data_notice_decision(text, boolean, boolean)','EXECUTE')
  and not has_function_privilege('anon','public.close_my_account(text)','EXECUTE')
  and not has_function_privilege('anon','public.transfer_organization_ownership(uuid, uuid, text)','EXECUTE')
  and not has_function_privilege('anon','public.archive_organization(uuid, text)','EXECUTE'),
  'privacy RPCs are not executable by anon');
select ok(
  has_function_privilege('authenticated','public.my_privacy_status()','EXECUTE')
  and has_function_privilege('authenticated','public.export_my_data()','EXECUTE')
  and has_function_privilege('authenticated','public.record_data_notice_decision(text, boolean, boolean)','EXECUTE')
  and has_function_privilege('authenticated','public.close_my_account(text)','EXECUTE')
  and has_function_privilege('authenticated','public.transfer_organization_ownership(uuid, uuid, text)','EXECUTE')
  and has_function_privilege('authenticated','public.archive_organization(uuid, text)','EXECUTE'),
  'privacy RPCs are granted to authenticated only');

set local role authenticated;
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000001',true);

select is(
  (select count(*)::int from public.my_privacy_status()
   where notice_version is null and disabled_at is null),
  1,'status starts without a saved decision');

select ok(
  (select public.record_data_notice_decision('2026-12-02', true, true)) is not null,
  'recording the notice decision returns an id');
select is(
  (select notice_acknowledged from public.my_privacy_status()),
  true,'status reflects the acknowledged notice');
select is(
  (select optional_contact_consent from public.my_privacy_status()),
  true,'status reflects opt-in contact consent');

reset role;
select throws_ok(
  $$update private.data_notice_decisions set optional_contact_consent = false$$,
  'P0001','privacy history is append-only','notice decisions cannot be edited');
select throws_ok(
  $$delete from private.data_notice_decisions$$,
  'P0001','privacy history is append-only','notice decisions cannot be deleted');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000001',true);
select ok(
  (select public.record_data_notice_decision('2026-12-02', false, false)) is not null,
  'saving the opt-out decision returns an id');
select is(
  (select optional_contact_consent from public.my_privacy_status()),
  false,'the latest decision reflects opt-out');
reset role;
select is(
  (select count(*)::int from private.data_notice_decisions
   where user_id='55000000-0000-4000-8000-000000000001'),
  2,'each decision is kept as append-only history');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000001',true);
select is(
  (select public.export_my_data() ->> 'export_version'),
  '2026-12-02','export has its own version');
select is(
  (select public.export_my_data() -> 'user' ->> 'email'),
  'privacy-owner@example.test','export includes the caller email');
select is(
  (select jsonb_array_length(public.export_my_data() -> 'memberships')),
  1,'export includes only the caller membership');
select is(
  (select jsonb_array_length(public.export_my_data() -> 'requests')),
  1,'export includes the caller submitted request');
select is(
  (select jsonb_array_length(public.export_my_data() -> 'buyer_locations')),
  1,'export includes the caller organization locations');
select is(
  (select jsonb_array_length(public.export_my_data() -> 'saved_lists')),
  1,'export includes the caller saved list');
select is(
  (select jsonb_array_length(public.export_my_data() -> 'invitations_for_my_email')),
  0,'an invitation for another email is not in the export');
select is(
  (select position('privacy-member@example.test' in public.export_my_data()::text)),
  0,'export does not leak another member email');
select is(
  (select position('privacy-outsider@example.test' in public.export_my_data()::text)),
  0,'export does not leak the invited outsider email');

select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000003',true);
select is(
  (select jsonb_array_length(public.export_my_data() -> 'memberships')),
  0,'an outsider export contains no foreign membership');
select is(
  (select jsonb_array_length(public.export_my_data() -> 'requests')),
  0,'an outsider export contains no foreign request');
select throws_ok(
  $$select public.transfer_organization_ownership('56000000-0000-4000-8000-000000000001','55000000-0000-4000-8000-000000000002','synthetic attempt')$$,
  '42501',null,'an outsider cannot transfer a foreign organization');
select throws_ok(
  $$select public.archive_organization('56000000-0000-4000-8000-000000000001','synthetic attempt')$$,
  '42501',null,'an outsider cannot archive a foreign organization');

select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000001',true);
select throws_ok(
  $$select public.close_my_account('synthetic closure')$$,
  '55000','ownership_transfer_required',
  'a shared organization requires an ownership transfer first');
select throws_ok(
  $$select public.transfer_organization_ownership('56000000-0000-4000-8000-000000000001','55000000-0000-4000-8000-000000000003','synthetic transfer')$$,
  '42501',null,'ownership can only move to an existing active member');
select ok(
  (select public.transfer_organization_ownership('56000000-0000-4000-8000-000000000001','55000000-0000-4000-8000-000000000002','synthetic transfer')),
  'the owner transfers ownership to a member');
reset role;
select is(
  (select role from public.organization_memberships
   where organization_id='56000000-0000-4000-8000-000000000001'
     and user_id='55000000-0000-4000-8000-000000000001'),
  'admin','the previous owner becomes an admin');
select is(
  (select role from public.organization_memberships
   where organization_id='56000000-0000-4000-8000-000000000001'
     and user_id='55000000-0000-4000-8000-000000000002'),
  'owner','the new member becomes the owner');
select is(
  (select count(*)::int from private.account_privacy_events
   where user_id='55000000-0000-4000-8000-000000000001'
     and event_type='organization_transferred'),
  1,'the transfer is recorded once in the append-only audit');

set local role authenticated;
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000001',true);
select is(
  (select public.close_my_account('Owner closes the local account') ->> 'mode'),
  'pseudonymized','a referenced login is pseudonymized');
reset role;
select ok(
  (select email like 'closed+%@deleted.invalid' from auth.users
   where id='55000000-0000-4000-8000-000000000001'),
  'the linked login email is pseudonymized');
select ok(
  (select banned_until > now() from auth.users
   where id='55000000-0000-4000-8000-000000000001'),
  'the linked login is disabled for future sign-ins');
select is(
  (select count(*)::int from public.organization_memberships
   where user_id='55000000-0000-4000-8000-000000000001'),
  0,'a closed account loses every tenant membership');
select is(
  (select submitted_by from public.buyer_procurement_requests
   where id='5c000000-0000-4000-8000-000000000001'),
  '55000000-0000-4000-8000-000000000001'::uuid,
  'immutable history keeps the stable pseudonymous user id');
select is(
  (select deletion_mode from private.account_privacy_states
   where user_id='55000000-0000-4000-8000-000000000001'),
  'pseudonymized','closure state records the pseudonymized mode');
select is(
  (select count(*)::int from private.account_privacy_events
   where user_id='55000000-0000-4000-8000-000000000001'
     and event_type='account_closed'),
  1,'closure writes one append-only audit event');

set local role authenticated;
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000001',true);
select throws_ok(
  $$select public.export_my_data()$$,
  '42501','account_closed','a closed account cannot export new data');
select throws_ok(
  $$select public.close_my_account('second attempt')$$,
  '42501','account_closed','a closed account cannot close twice');

select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000005',true);
select is(
  (select public.close_my_account('Unlinked local account') ->> 'mode'),
  'deleted','an unreferenced login is deleted');
reset role;
select is(
  (select count(*)::int from auth.users
   where id='55000000-0000-4000-8000-000000000005'),
  0,'the unreferenced auth user row is gone');
select is(
  (select deletion_mode from private.account_privacy_states
   where user_id='55000000-0000-4000-8000-000000000005'),
  'deleted','closure state keeps the stable id with deleted mode');
select is(
  (select count(*)::int from private.account_privacy_events
   where user_id='55000000-0000-4000-8000-000000000005'
     and event_type='account_closed'),
  1,'deletion writes one append-only audit event');

set local role authenticated;
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000004',true);
select ok(
  (select public.archive_organization('56000000-0000-4000-8000-000000000002','Supplier archives the local organization')),
  'the owner archives their organization');
reset role;
select is(
  (select is_published from public.catalog_offers
   where id='57000000-0000-4000-8000-000000000001'),
  false,'archiving unpublishes offers');
select ok(
  (select archived_at is not null from public.organizations
   where id='56000000-0000-4000-8000-000000000002'),
  'the archived organization keeps its row and history');
set local role authenticated;
select throws_ok(
  $$select public.archive_organization('56000000-0000-4000-8000-000000000002','second archive')$$,
  '55000','already_archived','an archived organization cannot be archived twice');

select * from finish();
rollback;
