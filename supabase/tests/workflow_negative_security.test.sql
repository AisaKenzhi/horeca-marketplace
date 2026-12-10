begin;
select no_plan();

-- Synthetic-only identities, tenants and requests. Nothing here contacts a
-- real buyer, supplier, moderator, carrier or payment provider.
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('81000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','neg-buyer-a-owner@test.invalid','',now()),
  ('81000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','neg-buyer-a-manager@test.invalid','',now()),
  ('81000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','neg-buyer-a-viewer@test.invalid','',now()),
  ('81000000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','neg-buyer-b-owner@test.invalid','',now()),
  ('81000000-0000-4000-8000-000000000005','00000000-0000-0000-0000-000000000000','authenticated','authenticated','neg-memberless@test.invalid','',now()),
  ('81000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000000','authenticated','authenticated','neg-supplier-a-owner@test.invalid','',now()),
  ('81000000-0000-4000-8000-000000000007','00000000-0000-4000-8000-000000000000','authenticated','authenticated','neg-supplier-a-orders@test.invalid','',now()),
  ('81000000-0000-4000-8000-000000000008','00000000-0000-4000-8000-000000000000','authenticated','authenticated','neg-supplier-a-catalog@test.invalid','',now()),
  ('81000000-0000-4000-8000-000000000009','00000000-0000-4000-8000-000000000000','authenticated','authenticated','neg-supplier-b-owner@test.invalid','',now()),
  ('81000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000000','authenticated','authenticated','neg-trusted-moderator@test.invalid','',now())
on conflict (id) do nothing;

select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true);
insert into public.organizations (id,name,organization_type,created_by)
values ('82000000-0000-4000-8000-000000000001','Negative buyer A','buyer',auth.uid());
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000004',true);
insert into public.organizations (id,name,organization_type,created_by)
values ('82000000-0000-4000-8000-000000000002','Negative buyer B','buyer',auth.uid());
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000006',true);
insert into public.organizations (id,name,organization_type,created_by)
values ('82000000-0000-4000-8000-000000000003','Negative supplier A','supplier',auth.uid());
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000009',true);
insert into public.organizations (id,name,organization_type,created_by)
values ('82000000-0000-4000-8000-000000000004','Negative supplier B','supplier',auth.uid());
-- Suppliers C and D stay pending so moderation RPCs have real targets.
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000010',true);
insert into public.organizations (id,name,organization_type,created_by)
values ('82000000-0000-4000-8000-000000000005','Negative supplier C','supplier',auth.uid());
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000009',true);
insert into public.organizations (id,name,organization_type,created_by)
values ('82000000-0000-4000-8000-000000000006','Negative supplier D','supplier',auth.uid());

insert into public.organization_memberships (organization_id,user_id,role) values
  ('82000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000002','buyer'),
  ('82000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000003','viewer'),
  ('82000000-0000-4000-8000-000000000003','81000000-0000-4000-8000-000000000007','order_operator'),
  ('82000000-0000-4000-8000-000000000003','81000000-0000-4000-8000-000000000008','catalog_operator');
insert into public.buyer_locations (id,organization_id,name,address,delivery_zone) values
  ('83000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','Negative kitchen A','Synthetic address','zone-a'),
  ('83000000-0000-4000-8000-000000000002','82000000-0000-4000-8000-000000000002','Negative kitchen B','Synthetic address','zone-b');
insert into public.supplier_profiles (organization_id,display_name,verification_status) values
  ('82000000-0000-4000-8000-000000000003','Negative supplier A','pending'),
  ('82000000-0000-4000-8000-000000000004','Negative supplier B','pending'),
  ('82000000-0000-4000-8000-000000000005','Negative supplier C','pending'),
  ('82000000-0000-4000-8000-000000000006','Negative supplier D','pending');
update public.supplier_profiles set verification_status='approved'
where organization_id in ('82000000-0000-4000-8000-000000000003','82000000-0000-4000-8000-000000000004');

insert into public.catalog_offers (
  id,supplier_organization_id,supplier_sku,title,category,sell_unit_label,
  units_per_sell_unit,pack_amount,pack_base_unit,price_amount,currency,moq,
  order_step,availability,price_valid_until,is_published
) values
  ('84000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000003','NEG-A1','Synthetic flour','Grocery','sack',1,5,'kg',100.0000,'KZT',1,1,'in_stock',now()+interval '1 day',true),
  ('84000000-0000-4000-8000-000000000002','82000000-0000-4000-8000-000000000004','NEG-B1','Synthetic oil','Grocery','bottle',1,1,'l',200.0000,'KZT',1,1,'in_stock',now()+interval '1 day',true);

insert into public.buyer_procurement_lists (id,organization_id,name,created_by) values
  ('85000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','Negative A list','81000000-0000-4000-8000-000000000001'),
  ('85000000-0000-4000-8000-000000000002','82000000-0000-4000-8000-000000000002','Negative B list','81000000-0000-4000-8000-000000000004');
insert into public.buyer_procurement_list_items (organization_id,list_id,catalog_offer_id,quantity) values
  ('82000000-0000-4000-8000-000000000001','85000000-0000-4000-8000-000000000001','84000000-0000-4000-8000-000000000001',2),
  ('82000000-0000-4000-8000-000000000001','85000000-0000-4000-8000-000000000001','84000000-0000-4000-8000-000000000002',2),
  ('82000000-0000-4000-8000-000000000002','85000000-0000-4000-8000-000000000002','84000000-0000-4000-8000-000000000002',1);

set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true);
select set_config('test.cart_a',public.create_buyer_draft_cart(
  '82000000-0000-4000-8000-000000000001','85000000-0000-4000-8000-000000000001'
)::text,true);
update public.buyer_draft_carts set buyer_location_id='83000000-0000-4000-8000-000000000001'
where id=current_setting('test.cart_a')::uuid;
select set_config('test.req_a',public.create_buyer_procurement_request(
  '82000000-0000-4000-8000-000000000001',current_setting('test.cart_a')::uuid,
  '86000000-0000-4000-8000-000000000001'
)::text,true);
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000004',true);
select set_config('test.cart_b',public.create_buyer_draft_cart(
  '82000000-0000-4000-8000-000000000002','85000000-0000-4000-8000-000000000002'
)::text,true);
update public.buyer_draft_carts set buyer_location_id='83000000-0000-4000-8000-000000000002'
where id=current_setting('test.cart_b')::uuid;
select set_config('test.req_b',public.create_buyer_procurement_request(
  '82000000-0000-4000-8000-000000000002',current_setting('test.cart_b')::uuid,
  '86000000-0000-4000-8000-000000000002'
)::text,true);
reset role;

select set_config('test.sub_a',(
  select id::text from private.platform_supplier_suborders
  where buyer_request_id=current_setting('test.req_a')::uuid
    and supplier_organization_id='82000000-0000-4000-8000-000000000003'
),true);
select set_config('test.sub_b_in_a',(
  select id::text from private.platform_supplier_suborders
  where buyer_request_id=current_setting('test.req_a')::uuid
    and supplier_organization_id='82000000-0000-4000-8000-000000000004'
),true);
select set_config('test.sub_b_in_b',(
  select id::text from private.platform_supplier_suborders
  where buyer_request_id=current_setting('test.req_b')::uuid
    and supplier_organization_id='82000000-0000-4000-8000-000000000004'
),true);
select set_config('test.line_a',(
  select buyer_request_line_id::text from private.platform_supplier_suborder_lines
  where supplier_suborder_id=current_setting('test.sub_a')::uuid limit 1
),true);
select set_config('test.deadline',(clock_timestamp()+interval '1 day')::text,true);

-- Capture the full SQLSTATE and message so tests can prove a foreign id, title
-- or org id is never echoed back to a caller.
create or replace function pg_temp.negative_rpc_result(p_sql text)
returns text language plpgsql as $$
begin
  execute p_sql;
  return 'OK';
exception when others then
  return SQLSTATE || ':' || SQLERRM;
end;
$$;

select ok(
  not has_function_privilege('anon','public.list_supplier_suborders(uuid)','EXECUTE')
  and not has_function_privilege('anon','public.list_buyer_supplier_suborder_workflows(uuid, uuid)','EXECUTE')
  and not has_function_privilege('anon','public.accept_supplier_suborder(uuid, uuid, integer, uuid)','EXECUTE')
  and not has_function_privilege('anon','public.reject_supplier_suborder(uuid, uuid, text, integer, uuid)','EXECUTE')
  and not has_function_privilege('anon','public.propose_supplier_suborder_version(uuid, uuid, text, timestamptz, jsonb, integer, uuid)','EXECUTE')
  and not has_function_privilege('anon','public.accept_buyer_supplier_suborder_version(uuid, uuid, integer, integer, uuid)','EXECUTE')
  and not has_function_privilege('anon','public.reject_buyer_supplier_suborder_version(uuid, uuid, integer, text, integer, uuid)','EXECUTE')
  and not has_function_privilege('anon','public.is_platform_moderator()','EXECUTE')
  and not has_function_privilege('anon','public.list_pending_supplier_profiles()','EXECUTE')
  and not has_function_privilege('anon','public.decide_supplier_verification(uuid, text, text, uuid)','EXECUTE'),
  'no workflow or moderation RPC is executable by an anonymous caller');
select ok(
  has_function_privilege('authenticated','public.list_supplier_suborders(uuid)','EXECUTE')
  and has_function_privilege('authenticated','public.list_buyer_supplier_suborder_workflows(uuid, uuid)','EXECUTE')
  and has_function_privilege('authenticated','public.accept_supplier_suborder(uuid, uuid, integer, uuid)','EXECUTE')
  and has_function_privilege('authenticated','public.reject_supplier_suborder(uuid, uuid, text, integer, uuid)','EXECUTE')
  and has_function_privilege('authenticated','public.propose_supplier_suborder_version(uuid, uuid, text, timestamptz, jsonb, integer, uuid)','EXECUTE')
  and has_function_privilege('authenticated','public.accept_buyer_supplier_suborder_version(uuid, uuid, integer, integer, uuid)','EXECUTE')
  and has_function_privilege('authenticated','public.reject_buyer_supplier_suborder_version(uuid, uuid, integer, text, integer, uuid)','EXECUTE')
  and has_function_privilege('authenticated','public.is_platform_moderator()','EXECUTE')
  and has_function_privilege('authenticated','public.list_pending_supplier_profiles()','EXECUTE')
  and has_function_privilege('authenticated','public.decide_supplier_verification(uuid, text, text, uuid)','EXECUTE'),
  'all workflow and moderation RPCs are reachable only by authenticated callers');
select ok(
  not has_table_privilege('authenticated','private.platform_supplier_suborder_workflows','SELECT')
  and not has_table_privilege('authenticated','private.platform_supplier_suborder_terms','SELECT')
  and not has_table_privilege('authenticated','private.platform_supplier_suborder_workflow_events','SELECT')
  and not has_table_privilege('authenticated','private.platform_moderators','SELECT')
  and not has_table_privilege('authenticated','private.platform_moderation_events','SELECT'),
  'private workflow and moderation tables keep their client grants revoked');

-- Anonymous: all ten public RPCs are refused before any tenant lookup.
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select throws_ok($$select * from public.list_supplier_suborders('82000000-0000-4000-8000-000000000003')$$,
  '42501',null,'anonymous cannot list supplier suborders');
select throws_ok($$select * from public.list_buyer_supplier_suborder_workflows('82000000-0000-4000-8000-000000000001',current_setting('test.req_a')::uuid)$$,
  '42501',null,'anonymous cannot list buyer workflows');
select throws_ok($$select public.accept_supplier_suborder('82000000-0000-4000-8000-000000000003',current_setting('test.sub_a')::uuid,1,'87000000-0000-4000-8000-000000000001')$$,
  '42501',null,'anonymous cannot accept a supplier suborder');
select throws_ok($$select public.reject_supplier_suborder('82000000-0000-4000-8000-000000000003',current_setting('test.sub_a')::uuid,'synthetic',1,'87000000-0000-4000-8000-000000000002')$$,
  '42501',null,'anonymous cannot reject a supplier suborder');
select throws_ok($$select public.propose_supplier_suborder_version('82000000-0000-4000-8000-000000000003',current_setting('test.sub_a')::uuid,'synthetic',current_setting('test.deadline')::timestamptz,jsonb_build_array(jsonb_build_object('buyer_request_line_id',current_setting('test.line_a')::uuid,'quantity',2,'price_amount','110.0000')),1,'87000000-0000-4000-8000-000000000003')$$,
  '42501',null,'anonymous cannot propose supplier terms');
select throws_ok($$select public.accept_buyer_supplier_suborder_version('82000000-0000-4000-8000-000000000001',current_setting('test.sub_a')::uuid,1,1,'87000000-0000-4000-8000-000000000004')$$,
  '42501',null,'anonymous cannot accept buyer terms');
select throws_ok($$select public.reject_buyer_supplier_suborder_version('82000000-0000-4000-8000-000000000001',current_setting('test.sub_a')::uuid,1,'synthetic',1,'87000000-0000-4000-8000-000000000005')$$,
  '42501',null,'anonymous cannot reject buyer terms');
select throws_ok($$select public.is_platform_moderator()$$,
  '42501',null,'anonymous cannot probe the moderator predicate');
select throws_ok($$select * from public.list_pending_supplier_profiles()$$,
  '42501',null,'anonymous cannot list pending profiles');
select throws_ok($$select public.decide_supplier_verification('82000000-0000-4000-8000-000000000005','approve','synthetic')$$,
  '42501',null,'anonymous cannot decide a verification');
reset role;

-- Authenticated but without any membership: role checks must precede data.
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000005',true);
select is(public.is_platform_moderator(),false,'memberless authenticated user is not a moderator');
select throws_ok($$select * from public.list_supplier_suborders('82000000-0000-4000-8000-000000000003')$$,
  '42501',null,'memberless user cannot list supplier suborders');
select throws_ok($$select * from public.list_buyer_supplier_suborder_workflows('82000000-0000-4000-8000-000000000001',current_setting('test.req_a')::uuid)$$,
  '42501',null,'memberless user cannot list buyer workflows');
select throws_ok($$select public.accept_supplier_suborder('82000000-0000-4000-8000-000000000003',current_setting('test.sub_a')::uuid,1,'87000000-0000-4000-8000-000000000006')$$,
  '42501',null,'memberless user cannot accept a supplier suborder');
select throws_ok($$select public.reject_supplier_suborder('82000000-0000-4000-8000-000000000003',current_setting('test.sub_a')::uuid,'synthetic',1,'87000000-0000-4000-8000-000000000007')$$,
  '42501',null,'memberless user cannot reject a supplier suborder');
select throws_ok($$select public.propose_supplier_suborder_version('82000000-0000-4000-8000-000000000003',current_setting('test.sub_a')::uuid,'synthetic',current_setting('test.deadline')::timestamptz,jsonb_build_array(jsonb_build_object('buyer_request_line_id',current_setting('test.line_a')::uuid,'quantity',2,'price_amount','110.0000')),1,'87000000-0000-4000-8000-000000000008')$$,
  '42501',null,'memberless user cannot propose supplier terms');
select throws_ok($$select public.accept_buyer_supplier_suborder_version('82000000-0000-4000-8000-000000000001',current_setting('test.sub_a')::uuid,1,1,'87000000-0000-4000-8000-000000000009')$$,
  '42501',null,'memberless user cannot accept buyer terms');
select throws_ok($$select public.reject_buyer_supplier_suborder_version('82000000-0000-4000-8000-000000000001',current_setting('test.sub_a')::uuid,1,'synthetic',1,'87000000-0000-4000-8000-000000000010')$$,
  '42501',null,'memberless user cannot reject buyer terms');
select throws_ok($$select * from public.list_pending_supplier_profiles()$$,
  '42501',null,'memberless user cannot list pending profiles');
select throws_ok($$select public.decide_supplier_verification('82000000-0000-4000-8000-000000000005','approve','synthetic')$$,
  '42501',null,'memberless user cannot decide a verification');
reset role;

-- Foreign buyer tenant: a valid own membership with a guessed parent id must
-- be indistinguishable from a missing object, never a foreign object read.
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000004',true);
select is(
  pg_temp.negative_rpc_result($$select * from public.list_buyer_supplier_suborder_workflows('82000000-0000-4000-8000-000000000002',current_setting('test.req_a')::uuid)$$),
  'P0002:buyer request not found',
  'foreign buyer parent request is a safe not-found with no foreign identifiers');
select is(
  pg_temp.negative_rpc_result($$select public.accept_buyer_supplier_suborder_version('82000000-0000-4000-8000-000000000002',current_setting('test.sub_a')::uuid,1,1,'88000000-0000-4000-8000-000000000001')$$),
  'P0002:supplier suborder not found',
  'foreign buyer cannot address another tenant suborder by guessed id');
select throws_ok($$select * from public.list_supplier_suborders('82000000-0000-4000-8000-000000000003')$$,
  '42501',null,'buyer tenant cannot use supplier list RPC');
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true);
select throws_ok($$select * from public.list_buyer_supplier_suborder_workflows('82000000-0000-4000-8000-000000000002',current_setting('test.req_b')::uuid)$$,
  '42501',null,'buyer cannot claim another buyer org id');
select throws_ok($$select public.accept_buyer_supplier_suborder_version('82000000-0000-4000-8000-000000000002',current_setting('test.sub_a')::uuid,1,1,'88000000-0000-4000-8000-000000000002')$$,
  '42501',null,'buyer cannot mutate as another buyer org');
select is(
  pg_temp.negative_rpc_result($$select public.accept_buyer_supplier_suborder_version('82000000-0000-4000-8000-000000000001',current_setting('test.sub_b_in_b')::uuid,1,1,'88000000-0000-4000-8000-000000000003')$$),
  'P0002:supplier suborder not found',
  'buyer cannot mutate a suborder of another parent request even with its own org');
reset role;

-- Buyer viewer is read-only on workflow mutations.
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000003',true);
select is((select count(*)::integer from public.list_buyer_supplier_suborder_workflows(
  '82000000-0000-4000-8000-000000000001',current_setting('test.req_a')::uuid
)),2,'viewer can read its own tenant workflows');
select throws_ok($$select public.accept_buyer_supplier_suborder_version('82000000-0000-4000-8000-000000000001',current_setting('test.sub_a')::uuid,1,1,'88000000-0000-4000-8000-000000000004')$$,
  '42501',null,'buyer viewer cannot accept a proposal');
select throws_ok($$select public.reject_buyer_supplier_suborder_version('82000000-0000-4000-8000-000000000001',current_setting('test.sub_a')::uuid,1,'synthetic',1,'88000000-0000-4000-8000-000000000005')$$,
  '42501',null,'buyer viewer cannot reject a proposal');
reset role;

-- Foreign supplier: a guessed suborder id is safe not-found, not a foreign row.
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000007',true);
select is((select count(*)::integer from public.list_supplier_suborders('82000000-0000-4000-8000-000000000003')),1,
  'supplier order_operator sees only its own branch');
select throws_ok($$select * from public.list_supplier_suborders('82000000-0000-4000-8000-000000000004')$$,
  '42501',null,'supplier cannot select another supplier org id');
select throws_ok($$select public.accept_supplier_suborder('82000000-0000-4000-8000-000000000004',current_setting('test.sub_a')::uuid,1,'89000000-0000-4000-8000-000000000001')$$,
  '42501',null,'supplier cannot claim membership of another supplier org');
select is(
  pg_temp.negative_rpc_result($$select public.accept_supplier_suborder('82000000-0000-4000-8000-000000000003',current_setting('test.sub_b_in_a')::uuid,1,'89000000-0000-4000-8000-000000000002')$$),
  'P0002:supplier suborder not found',
  'supplier cannot accept another supplier branch by guessed suborder id');
select is(
  pg_temp.negative_rpc_result($$select public.propose_supplier_suborder_version('82000000-0000-4000-8000-000000000003',current_setting('test.sub_b_in_a')::uuid,'synthetic',current_setting('test.deadline')::timestamptz,jsonb_build_array(jsonb_build_object('buyer_request_line_id',current_setting('test.line_a')::uuid,'quantity',2,'price_amount','110.0000')),1,'89000000-0000-4000-8000-000000000003')$$),
  'P0002:supplier suborder not found',
  'supplier cannot propose on another supplier branch by guessed suborder id');
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000009',true);
select is((select count(*)::integer from public.list_supplier_suborders('82000000-0000-4000-8000-000000000004')),2,
  'supplier B sees only its two own suborders');
select is(
  pg_temp.negative_rpc_result($$select public.reject_supplier_suborder('82000000-0000-4000-8000-000000000004',current_setting('test.sub_a')::uuid,'synthetic',1,'89000000-0000-4000-8000-000000000004')$$),
  'P0002:supplier suborder not found',
  'supplier B cannot reject another supplier branch by guessed id');
select ok(
  not exists (
    select 1 from public.list_supplier_suborders('82000000-0000-4000-8000-000000000004') as view_row,
      jsonb_object_keys(to_jsonb(view_row)) as key
    where key in ('buyer_organization_id','buyer_request_id','buyer_location_id')
  ),
  'supplier workflow response exposes no buyer tenant, parent request or location id');
reset role;

-- A catalog_operator is not an order_operator and cannot mutate workflows.
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000008',true);
select throws_ok($$select * from public.list_supplier_suborders('82000000-0000-4000-8000-000000000003')$$,
  '42501',null,'supplier catalog_operator cannot read order workflow data');
select throws_ok($$select * from public.list_buyer_supplier_suborder_workflows('82000000-0000-4000-8000-000000000003',current_setting('test.req_a')::uuid)$$,
  '42501',null,'supplier org cannot use the buyer workflow list RPC');
select throws_ok($$select public.accept_supplier_suborder('82000000-0000-4000-8000-000000000003',current_setting('test.sub_a')::uuid,1,'8a000000-0000-4000-8000-000000000001')$$,
  '42501',null,'supplier catalog_operator cannot accept a suborder');
select throws_ok($$select public.reject_supplier_suborder('82000000-0000-4000-8000-000000000003',current_setting('test.sub_a')::uuid,'synthetic',1,'8a000000-0000-4000-8000-000000000002')$$,
  '42501',null,'supplier catalog_operator cannot reject a suborder');
select throws_ok($$select public.propose_supplier_suborder_version('82000000-0000-4000-8000-000000000003',current_setting('test.sub_a')::uuid,'synthetic',current_setting('test.deadline')::timestamptz,jsonb_build_array(jsonb_build_object('buyer_request_line_id',current_setting('test.line_a')::uuid,'quantity',2,'price_amount','110.0000')),1,'8a000000-0000-4000-8000-000000000003')$$,
  '42501',null,'supplier catalog_operator cannot propose terms');
select throws_ok($$select public.accept_buyer_supplier_suborder_version('82000000-0000-4000-8000-000000000003',current_setting('test.sub_a')::uuid,1,1,'8a000000-0000-4000-8000-000000000004')$$,
  '42501',null,'supplier role cannot perform a buyer decision');
reset role;

-- None of the failed mutations changed persistent state or consumed a key.
select is((select count(*)::integer from private.platform_supplier_suborder_workflows),3,
  'all failed mutations leave the three workflow rows unchanged');
select is((select count(*)::integer from private.platform_supplier_suborder_terms),3,
  'all failed mutations leave the three original terms versions');
select is((select count(*)::integer from private.platform_supplier_suborder_workflow_events
  where event_type='request_routed'),3,'only routing events exist after denied attempts');
select is((select count(*)::integer from private.platform_supplier_suborder_action_idempotency),0,
  'denied attempts do not consume idempotency keys');

-- Moderation: the grant lives in a private table, never in JWT claims.
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.platform_moderator','true',true);
select set_config('request.jwt.claim.role','platform_moderator',true);
select is(public.is_platform_moderator(),false,'forged JWT moderator claims do not grant authority');
select throws_ok($$select * from public.list_pending_supplier_profiles()$$,
  '42501',null,'buyer cannot list pending supplier profiles with forged claims');
select throws_ok($$select public.decide_supplier_verification('82000000-0000-4000-8000-000000000005','approve','synthetic')$$,
  '42501',null,'buyer cannot decide a verification with forged claims');
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000006',true);
select throws_ok($$select public.decide_supplier_verification('82000000-0000-4000-8000-000000000005','approve','synthetic')$$,
  '42501',null,'supplier owner without a trusted grant cannot moderate');
reset role;

-- A trusted grant is required, but even a moderator must not self-moderate.
insert into private.platform_moderators (user_id,granted_by)
values ('81000000-0000-4000-8000-000000000010','81000000-0000-4000-8000-000000000010');
insert into private.platform_moderators (user_id,granted_by)
values ('81000000-0000-4000-8000-000000000006','81000000-0000-4000-8000-000000000010');
-- Supplier C's creator membership (owner) is added by the organization trigger.

set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000006',true);
select is(public.is_platform_moderator(),true,'trusted server-side grant makes the moderator identifiable');
select is(
  pg_temp.negative_rpc_result($$select public.decide_supplier_verification('82000000-0000-4000-8000-000000000003','approve','synthetic')$$),
  '42501:supplier cannot moderate own profile',
  'supplier member with a moderator grant cannot moderate its own profile');
select is((select count(*)::integer from public.list_pending_supplier_profiles()),2,
  'moderator who is also a supplier can still list pending profiles');
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000010',true);
select is(
  pg_temp.negative_rpc_result($$select public.decide_supplier_verification('82000000-0000-4000-8000-000000000005','approve','synthetic')$$),
  '42501:supplier cannot moderate own profile',
  'moderator with an owner membership cannot self-approve its own supplier');
select is(
  pg_temp.negative_rpc_result($$select public.decide_supplier_verification('8b000000-0000-4000-8000-000000000001','approve','synthetic')$$),
  '55000:profile is not pending',
  'forged organization id returns a generic not-pending error');
select is(
  pg_temp.negative_rpc_result($$select public.decide_supplier_verification('82000000-0000-4000-8000-000000000003','approve','synthetic')$$),
  '55000:profile is not pending',
  'already decided profile cannot be decided twice');
select throws_ok($$select public.decide_supplier_verification('82000000-0000-4000-8000-000000000006','unknown','synthetic')$$,
  '23514',null,'invalid decision value is rejected');
select throws_ok($$select public.decide_supplier_verification('82000000-0000-4000-8000-000000000006','approve','  ')$$,
  '23514',null,'empty moderator reason is rejected');
reset role;

select is((select verification_status from public.supplier_profiles
  where organization_id='82000000-0000-4000-8000-000000000005'),'pending',
  'all denied moderation attempts leave the pending profile pending');
select is((select count(*)::integer from private.platform_moderation_events),0,
  'denied moderation attempts write no audit events');
select ok(
  not has_table_privilege('authenticated','private.platform_moderators','INSERT')
  and not has_table_privilege('authenticated','private.platform_moderation_events','INSERT')
  and not has_table_privilege('authenticated','private.platform_moderation_events','UPDATE')
  and not has_table_privilege('authenticated','private.platform_moderation_events','DELETE'),
  'clients cannot write the moderator grant table or moderation audit directly');

select * from finish();
rollback;
