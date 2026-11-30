begin;
select plan(13);

insert into auth.users (id,instance_id,aud,role,email,encrypted_password,email_confirmed_at) values
 ('56000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','cat-owner@example.test','',now()),
 ('56000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','cat-operator@example.test','',now()),
 ('56000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','order-operator@example.test','',now()),
 ('56000000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','foreign@example.test','',now());

select set_config('request.jwt.claim.sub','56000000-0000-4000-8000-000000000001',true);
insert into public.organizations(id,name,organization_type,created_by) values
 ('57000000-0000-4000-8000-000000000001','Catalog Version Test','supplier','56000000-0000-4000-8000-000000000001'),
 ('57000000-0000-4000-8000-000000000002','Foreign Catalog Test','supplier','56000000-0000-4000-8000-000000000001');
insert into public.organization_memberships(organization_id,user_id,role) values
 ('57000000-0000-4000-8000-000000000001','56000000-0000-4000-8000-000000000002','catalog_operator'),
 ('57000000-0000-4000-8000-000000000001','56000000-0000-4000-8000-000000000003','order_operator');
insert into public.supplier_profiles(organization_id,display_name,verification_status) values
 ('57000000-0000-4000-8000-000000000001','Catalog version supplier','approved'),
 ('57000000-0000-4000-8000-000000000002','Foreign supplier','approved');
insert into public.catalog_offers(
  id,supplier_organization_id,supplier_sku,title,category,sell_unit_label,
  units_per_sell_unit,pack_amount,pack_base_unit,price_amount,currency,moq,
  order_step,availability,is_published,price_observed_at,availability_observed_at
) values
 ('58000000-0000-4000-8000-000000000001','57000000-0000-4000-8000-000000000001','CAT-V1','Synthetic flour','Grocery','bag',1,5.000,'kg',12.5000,'KZT',1,1,'in_stock',false,now(),now()),
 ('58000000-0000-4000-8000-000000000002','57000000-0000-4000-8000-000000000002','CAT-FOREIGN','Foreign flour','Grocery','bag',1,5.000,'kg',12.5000,'KZT',1,1,'in_stock',false,now(),now());

select ok(
  not has_function_privilege('anon','public.update_catalog_offer_terms_versioned(uuid, uuid, numeric, text, text, integer)','EXECUTE')
  and has_function_privilege('authenticated','public.update_catalog_offer_terms_versioned(uuid, uuid, numeric, text, text, integer)','EXECUTE'),
  'versioned terms RPC is granted to authenticated only');
select ok(
  not has_table_privilege('authenticated','public.catalog_offers','UPDATE')
  or not has_column_privilege('authenticated','public.catalog_offers','price_amount','UPDATE'),
  'clients cannot directly update price_amount');

set local role authenticated;
select set_config('request.jwt.claim.sub','56000000-0000-4000-8000-000000000001',true);
select is(
  (select version::int from public.update_catalog_offer_terms_versioned(
    '57000000-0000-4000-8000-000000000001','58000000-0000-4000-8000-000000000001',
    15.2500,'KZT','low_stock',1)),
  2,'owner edits terms and receives version 2');
select is(
  (select availability from public.catalog_offers where id='58000000-0000-4000-8000-000000000001'),
  'low_stock','availability is persisted');
select is(
  (select price_amount::text from public.catalog_offers where id='58000000-0000-4000-8000-000000000001'),
  '15.2500','price is persisted exactly');
select throws_ok(
  $$select public.update_catalog_offer_terms_versioned('57000000-0000-4000-8000-000000000001','58000000-0000-4000-8000-000000000001',16.0000,'KZT','in_stock',1)$$,
  '40001',null,'stale expected version is rejected');
select throws_ok(
  $$select public.update_catalog_offer_terms_versioned('57000000-0000-4000-8000-000000000001','58000000-0000-4000-8000-000000000001',16.0000,'usd','in_stock',2)$$,
  '23514',null,'invalid currency is rejected');
select throws_ok(
  $$select public.update_catalog_offer_terms_versioned('57000000-0000-4000-8000-000000000001','58000000-0000-4000-8000-000000000001',-1,'KZT','in_stock',2)$$,
  '23514',null,'non-positive price is rejected');
select set_config('request.jwt.claim.sub','56000000-0000-4000-8000-000000000004',true);
select throws_ok(
  $$select public.update_catalog_offer_terms_versioned('57000000-0000-4000-8000-000000000001','58000000-0000-4000-8000-000000000001',16.0000,'KZT','in_stock',2)$$,
  '42501',null,'actor without membership in the supplier tenant is denied');
select set_config('request.jwt.claim.sub','56000000-0000-4000-8000-000000000001',true);

select set_config('request.jwt.claim.sub','56000000-0000-4000-8000-000000000002',true);
select is(
  (select version::int from public.update_catalog_offer_terms_versioned(
    '57000000-0000-4000-8000-000000000001','58000000-0000-4000-8000-000000000001',
    17.0000,'KZT','in_stock',2)),
  3,'catalog_operator can edit own tenant offer');
select set_config('request.jwt.claim.sub','56000000-0000-4000-8000-000000000003',true);
select throws_ok(
  $$select public.update_catalog_offer_terms_versioned('57000000-0000-4000-8000-000000000001','58000000-0000-4000-8000-000000000001',18.0000,'KZT','in_stock',3)$$,
  '42501',null,'order_operator cannot edit catalog terms');
select is(
  (select version::int from public.catalog_offers where id='58000000-0000-4000-8000-000000000001'),
  3,'denied and invalid edits leave version unchanged');
reset role;
select ok(
  (select price_observed_at > created_at from public.catalog_offers where id='58000000-0000-4000-8000-000000000001'),
  'price observation timestamp advances on edit');

rollback;
