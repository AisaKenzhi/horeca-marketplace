-- SEC-PRIVACY-01 / ACC-DELETE-01: local privacy export, consent and closure.
--
-- Synthetic data only. Proves the local boundary: anon cannot call the RPCs,
-- the caller sees only their own export, history stays append-only, a linked
-- login is pseudonymized and disabled while an unlinked login is deleted, and
-- a shared organization must transfer ownership before its owner can close the
-- account.

begin;
select plan(73);

insert into auth.users (id,instance_id,aud,role,email,encrypted_password,email_confirmed_at) values
 ('55000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-owner@example.test','',now()),
 ('55000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-member@example.test','',now()),
 ('55000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-outsider@example.test','',now()),
 ('55000000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-supplier@example.test','',now()),
 ('55000000-0000-4000-8000-000000000005','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-unlinked@example.test','',now()),
 ('55000000-0000-4000-8000-000000000006','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-teammate-cart@example.test','',now()),
 ('55000000-0000-4000-8000-000000000007','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-archiver@example.test','',now()),
 ('55000000-0000-4000-8000-000000000008','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-successor@example.test','',now()),
 ('55000000-0000-4000-8000-000000000009','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-manual-archive@example.test','',now()),
 ('55000000-0000-4000-8000-000000000010','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-unverified@example.test','',null),
 ('55000000-0000-4000-8000-000000000011','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-verified@example.test','',now()),
 ('55000000-0000-4000-8000-000000000012','00000000-0000-0000-0000-000000000000','authenticated','authenticated','privacy-former-member@example.test','',now());

select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000001',true);
insert into public.organizations(id,name,organization_type,created_by) values
 ('56000000-0000-4000-8000-000000000001','Privacy Buyer Org','buyer','55000000-0000-4000-8000-000000000001');
insert into public.organization_memberships(organization_id,user_id,role) values
 ('56000000-0000-4000-8000-000000000001','55000000-0000-4000-8000-000000000002','buyer'),
 ('56000000-0000-4000-8000-000000000001','55000000-0000-4000-8000-000000000006','buyer'),
 ('56000000-0000-4000-8000-000000000001','55000000-0000-4000-8000-000000000012','buyer');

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
 ('56000000-0000-4000-8000-000000000001','privacy-outsider@example.test','viewer',extensions.digest('synthetic-invite-token','sha256'),'55000000-0000-4000-8000-000000000001',now()+interval '7 days'),
 ('56000000-0000-4000-8000-000000000001','privacy-unverified@example.test','viewer',extensions.digest('synthetic-invite-unverified','sha256'),'55000000-0000-4000-8000-000000000002',now()+interval '7 days'),
 ('56000000-0000-4000-8000-000000000001','privacy-verified@example.test','viewer',extensions.digest('synthetic-invite-verified','sha256'),'55000000-0000-4000-8000-000000000002',now()+interval '7 days');

-- A teammate (user 2) submits a cart created by user 6: closure of user 6 must
-- keep the cart and request, and must pseudonymize the creator login.
insert into public.buyer_draft_carts(id,organization_id,source_list_name,created_by) values
 ('5b000000-0000-4000-8000-000000000002','56000000-0000-4000-8000-000000000001','Teammate cart','55000000-0000-4000-8000-000000000006');
insert into public.buyer_procurement_requests(
  id,organization_id,draft_cart_id,buyer_location_id,source_list_name,
  idempotency_key,payload_fingerprint,submitted_by,
  buyer_location_name,buyer_location_address,buyer_location_delivery_zone
) values (
  '5c000000-0000-4000-8000-000000000002','56000000-0000-4000-8000-000000000001',
  '5b000000-0000-4000-8000-000000000002','58000000-0000-4000-8000-000000000001',
  'Teammate cart','5d000000-0000-4000-8000-000000000002',
  repeat('b',64),'55000000-0000-4000-8000-000000000002',
  'Privacy Kitchen','12 Synthetic Street','almaty'
);

-- A former member created a list and a cart, then lost membership: the export
-- must not expose later edits to organization records.
insert into public.buyer_procurement_lists(id,organization_id,name,created_by) values
 ('59000000-0000-4000-8000-000000000002','56000000-0000-4000-8000-000000000001','Former member list','55000000-0000-4000-8000-000000000012');
insert into public.buyer_draft_carts(id,organization_id,source_list_name,created_by) values
 ('5b000000-0000-4000-8000-000000000003','56000000-0000-4000-8000-000000000001','Former member cart','55000000-0000-4000-8000-000000000012');
delete from public.organization_memberships
where organization_id = '56000000-0000-4000-8000-000000000001'
  and user_id = '55000000-0000-4000-8000-000000000012';

-- Shared organization that is archived before its owner closes the account.
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000007',true);
insert into public.organizations(id,name,organization_type,created_by) values
 ('56000000-0000-4000-8000-000000000003','Privacy Archived Shared Org','buyer','55000000-0000-4000-8000-000000000007');
insert into public.organization_memberships(organization_id,user_id,role) values
 ('56000000-0000-4000-8000-000000000003','55000000-0000-4000-8000-000000000008','buyer');

-- Sole-owner buyer organization archived by hand before closure, with two
-- locations that would collide if they got the same archived name.
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000009',true);
insert into public.organizations(id,name,organization_type,created_by) values
 ('56000000-0000-4000-8000-000000000004','Privacy Manual Archive Org','buyer','55000000-0000-4000-8000-000000000009');
insert into public.buyer_locations(id,organization_id,name,address,delivery_zone) values
 ('58000000-0000-4000-8000-000000000011','56000000-0000-4000-8000-000000000004','Archive kitchen A','1 Synthetic Street','almaty'),
 ('58000000-0000-4000-8000-000000000012','56000000-0000-4000-8000-000000000004','Archive kitchen B','2 Synthetic Street','almaty');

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
  (select public.export_my_data() -> 'requests' -> 0 ->> 'buyer_location_address'),
  '12 Synthetic Street','export includes the address saved with the request');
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

-- A closed account must not regain tenant access through organization creation.
set local role authenticated;
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000001',true);
select throws_ok(
  $$insert into public.organizations(name,organization_type,created_by) values
     ('Reopened org','buyer','55000000-0000-4000-8000-000000000001')$$,
  '42501',null,'a closed account cannot create an organization');
reset role;

-- An archived organization cannot return its offers to the public catalog.
set local role authenticated;
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000004',true);
select throws_ok(
  $$update public.catalog_offers set is_published = true
     where id = '57000000-0000-4000-8000-000000000001'$$,
  '55000','organization_archived','an archived organization cannot republish an offer');
reset role;

-- A teammate-submitted cart keeps its creator referenced: closure keeps the
-- cart and the request, and pseudonymizes the creator login.
set local role authenticated;
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000006',true);
select is(
  (select public.close_my_account('Teammate cart owner closes') ->> 'mode'),
  'pseudonymized','a kept cart reference keeps the creator login pseudonymized');
reset role;
select is(
  (select count(*)::int from public.buyer_draft_carts
   where id = '5b000000-0000-4000-8000-000000000002'),
  1,'the cart a teammate submitted survives closure');
select is(
  (select count(*)::int from public.buyer_procurement_requests
   where id = '5c000000-0000-4000-8000-000000000002'),
  1,'the teammate request survives closure');
select ok(
  (select email like 'closed+%@deleted.invalid' from auth.users
   where id = '55000000-0000-4000-8000-000000000006'),
  'the cart creator login is pseudonymized');

-- A former member does not see later edits to records of an organization they
-- no longer belong to.
set local role authenticated;
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000012',true);
select is(
  (select jsonb_array_length(public.export_my_data() -> 'saved_lists')),
  0,'a former member export has no saved lists');
select is(
  (select jsonb_array_length(public.export_my_data() -> 'draft_carts')),
  0,'a former member export has no cart edits');
reset role;

-- An unverified email cannot read or delete invitations addressed to it; a
-- verified email still reads its own invitation.
set local role authenticated;
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000010',true);
select is(
  (select jsonb_array_length(public.export_my_data() -> 'invitations_for_my_email')),
  0,'an unverified email cannot read invitations by address');
select is(
  (select public.close_my_account('Unverified local account') ->> 'mode'),
  'deleted','an unreferenced unverified login is deleted');
reset role;
select is(
  (select count(*)::int from public.organization_invitations
   where email = 'privacy-unverified@example.test'),
  1,'an unverified email cannot delete invitations by address');
set local role authenticated;
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000011',true);
select is(
  (select jsonb_array_length(public.export_my_data() -> 'invitations_for_my_email')),
  1,'a verified email reads its own invitation');
reset role;

-- An archived shared organization can still hand off ownership, and the owner
-- can then close the account.
set local role authenticated;
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000007',true);
select ok(
  (select public.archive_organization('56000000-0000-4000-8000-000000000003','Shared org archived first')),
  'the owner archives a shared organization');
select ok(
  (select public.transfer_organization_ownership('56000000-0000-4000-8000-000000000003','55000000-0000-4000-8000-000000000008','Archived org handoff')),
  'an archived organization can transfer ownership');
select is(
  (select public.close_my_account('Archiver closes after the handoff') ->> 'mode'),
  'pseudonymized','the archived-org owner closes after the handoff');
reset role;
select is(
  (select role from public.organization_memberships
   where organization_id = '56000000-0000-4000-8000-000000000003'
     and user_id = '55000000-0000-4000-8000-000000000008'),
  'owner','the successor owns the archived organization');
select ok(
  (select archived_at is not null from public.organizations
   where id = '56000000-0000-4000-8000-000000000003'),
  'the handoff does not un-archive the organization');

-- A manually archived sole-owner organization is still anonymized at closure:
-- the archive metadata stays, live names and addresses are neutralized.
set local role authenticated;
select set_config('request.jwt.claim.sub','55000000-0000-4000-8000-000000000009',true);
select ok(
  (select public.archive_organization('56000000-0000-4000-8000-000000000004','Manual archive before closure')),
  'the sole owner archives the organization manually');
select is(
  (select public.close_my_account('Manual archive then closure') ->> 'archived_organization_ids'),
  '[]','a manually archived organization is not re-archived');
reset role;
select is(
  (select deletion_mode from private.account_privacy_states
   where user_id = '55000000-0000-4000-8000-000000000009'),
  'pseudonymized','the sole owner is pseudonymized');
select is(
  (select jsonb_array_length(metadata -> 'anonymized_organization_ids')
   from private.account_privacy_events
   where user_id = '55000000-0000-4000-8000-000000000009'
     and event_type = 'account_closed'),
  1,'closure anonymizes the manually archived organization');
select ok(
  (select name like 'Архив организации %' from public.organizations
   where id = '56000000-0000-4000-8000-000000000004'),
  'the archived organization name is neutralized at closure');
select is(
  (select count(*)::int from public.buyer_locations
   where organization_id = '56000000-0000-4000-8000-000000000004'
     and address = 'Адрес удалён'
     and name like 'Архив точки %'),
  2,'closure anonymizes every location address');
select is(
  (select count(distinct name)::int from public.buyer_locations
   where organization_id = '56000000-0000-4000-8000-000000000004'),
  2,'archived location names stay unique per organization');

select * from finish();
rollback;
