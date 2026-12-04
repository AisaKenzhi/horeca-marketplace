begin;
select no_plan();

-- Synthetic-only identities, tenants and catalog rows. Everything runs against
-- a disposable local Supabase/Postgres test database and is rolled back.
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('ab000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','abuse-buyer-owner@test.invalid','',now()),
  ('ab000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','abuse-other-user@test.invalid','',now()),
  ('ab000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','abuse-catalog-a@test.invalid','',now()),
  ('ab000000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','abuse-catalog-b@test.invalid','',now()),
  ('ab000000-0000-4000-8000-000000000005','00000000-0000-0000-0000-000000000000','authenticated','authenticated','abuse-rate-user@test.invalid','',now()),
  ('ab000000-0000-4000-8000-000000000006','00000000-0000-0000-0000-000000000000','authenticated','authenticated','abuse-quota-user@test.invalid','',now())
on conflict (id) do nothing;

select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000001',true);
insert into public.organizations (id,name,organization_type,created_by) values
  ('ac000000-0000-4000-8000-000000000001','Abuse buyer','buyer',auth.uid()),
  ('ac000000-0000-4000-8000-000000000003','Abuse supplier A','supplier',auth.uid()),
  ('ac000000-0000-4000-8000-000000000004','Abuse supplier B','supplier',auth.uid());
insert into public.organization_memberships (organization_id,user_id,role) values
  ('ac000000-0000-4000-8000-000000000003','ab000000-0000-4000-8000-000000000003','catalog_operator'),
  ('ac000000-0000-4000-8000-000000000004','ab000000-0000-4000-8000-000000000004','catalog_operator');
insert into public.supplier_profiles (organization_id,display_name,verification_status) values
  ('ac000000-0000-4000-8000-000000000003','Abuse supplier A','approved'),
  ('ac000000-0000-4000-8000-000000000004','Abuse supplier B','approved');
insert into public.catalog_offers (
  id,supplier_organization_id,supplier_sku,title,category,sell_unit_label,
  units_per_sell_unit,pack_amount,pack_base_unit,price_amount,currency,moq,
  order_step,availability,price_valid_until,is_published
) values
  ('ad000000-0000-4000-8000-000000000001','ac000000-0000-4000-8000-000000000003','ABUSE-FLOUR','Abuse flour','Grocery','sack',1,5,'kg',250000,'KZT',1,1,'in_stock',now()+interval '1 day',true);
insert into public.buyer_locations (id,organization_id,name,address,delivery_zone) values
  ('ae000000-0000-4000-8000-000000000001','ac000000-0000-4000-8000-000000000001','Abuse kitchen','Synthetic address','almaty');
insert into public.buyer_procurement_lists (id,organization_id,name,created_by) values
  ('af000000-0000-4000-8000-000000000001','ac000000-0000-4000-8000-000000000001','Abuse weekly list','ab000000-0000-4000-8000-000000000001');
insert into public.buyer_procurement_list_items (organization_id,list_id,catalog_offer_id,quantity) values
  ('ac000000-0000-4000-8000-000000000001','af000000-0000-4000-8000-000000000001','ad000000-0000-4000-8000-000000000001',2);

-- ---------------------------------------------------------------------------
-- Boundary shape: private table, no client access, definer-only functions.
-- ---------------------------------------------------------------------------
select ok(
  (select relrowsecurity from pg_class where oid='private.local_abuse_windows'::regclass),
  'the abuse window table has row level security enabled'
);
select ok(
  not has_table_privilege('anon','private.local_abuse_windows','SELECT,INSERT,UPDATE,DELETE')
  and not has_table_privilege('authenticated','private.local_abuse_windows','SELECT,INSERT,UPDATE,DELETE'),
  'no client role can read or write the abuse window table directly'
);
select ok(
  not has_function_privilege('anon','private.consume_local_abuse_limits(text,integer,integer,integer,integer)','EXECUTE')
  and not has_function_privilege('authenticated','private.consume_local_abuse_limits(text,integer,integer,integer,integer)','EXECUTE')
  and not has_function_privilege('anon','private.enforce_local_abuse_limit(text,integer,integer,integer,integer)','EXECUTE')
  and not has_function_privilege('authenticated','private.enforce_local_abuse_limit(text,integer,integer,integer,integer)','EXECUTE'),
  'the limiter functions are not executable by client roles'
);
select ok(
  (select prosecdef from pg_proc where oid='private.consume_local_abuse_limits(text,integer,integer,integer,integer)'::regprocedure)
  and (select prosecdef from pg_proc where oid='private.enforce_local_abuse_limit(text,integer,integer,integer,integer)'::regprocedure)
  and (select prosecdef from pg_proc where oid='private.enforce_buyer_request_rate_limit()'::regprocedure)
  and (select prosecdef from pg_proc where oid='private.enforce_catalog_import_preview_rate_limit()'::regprocedure)
  and (select prosecdef from pg_proc where oid='private.enforce_catalog_import_apply_rate_limit()'::regprocedure),
  'the limiter and trigger functions are SECURITY DEFINER'
);
select ok(
  exists (
    select 1 from pg_trigger
    where tgrelid='public.buyer_procurement_requests'::regclass
      and tgname='buyer_request_local_abuse_limit'
      and not tgisinternal
      and tgfoid='private.enforce_buyer_request_rate_limit()'::regprocedure
  )
  and exists (
    select 1 from pg_trigger
    where tgrelid='public.supplier_catalog_imports'::regclass
      and tgname='catalog_import_preview_local_abuse_limit'
      and not tgisinternal
      and tgfoid='private.enforce_catalog_import_preview_rate_limit()'::regprocedure
  )
  and exists (
    select 1 from pg_trigger
    where tgrelid='public.supplier_catalog_imports'::regclass
      and tgname='catalog_import_apply_local_abuse_limit'
      and not tgisinternal
      and tgfoid='private.enforce_catalog_import_apply_rate_limit()'::regprocedure
  ),
  'submit, preview and apply are wired to their limit triggers'
);

-- ---------------------------------------------------------------------------
-- Atomic pair limiter: allow up to the limit, deny over it, burn nothing on a
-- denial, isolate actors, and validate its inputs.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000002',true);
select is(
  (private.consume_local_abuse_limits('abuse_pair',2,60,3,3600)->>'allowed'),
  'true',
  'the first attempt inside both windows is allowed'
);
select is(
  (private.consume_local_abuse_limits('abuse_pair',2,60,3,3600)->>'allowed'),
  'true',
  'the second attempt inside the burst window is allowed'
);
select is(
  (private.consume_local_abuse_limits('abuse_pair',2,60,3,3600)->>'reason'),
  'rate',
  'the third attempt in the same minute is denied by the burst rate'
);
select ok(
  (private.consume_local_abuse_limits('abuse_pair',2,60,3,3600)->>'retry_after_seconds')::integer between 1 and 60,
  'a burst denial reports a bounded retry delay'
);
select is(
  (select hits from private.local_abuse_windows where scope='abuse_pair_rate' and actor_id='ab000000-0000-4000-8000-000000000002'),
  2,
  'a denied burst attempt does not consume more burst budget'
);
select is(
  (select hits from private.local_abuse_windows where scope='abuse_pair_quota' and actor_id='ab000000-0000-4000-8000-000000000002'),
  2,
  'a denied burst attempt does not consume daily budget'
);

select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000005',true);
select is(
  (private.consume_local_abuse_limits('abuse_pair',2,60,3,3600)->>'allowed'),
  'true',
  'a different authenticated user has a separate budget'
);

select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000006',true);
select is(
  (private.consume_local_abuse_limits('abuse_quota',10,60,1,86400)->>'allowed'),
  'true',
  'a first attempt under the daily quota is allowed'
);
select is(
  (private.consume_local_abuse_limits('abuse_quota',10,60,1,86400)->>'reason'),
  'quota',
  'an attempt over the daily quota is denied by the quota dimension'
);
select ok(
  (private.consume_local_abuse_limits('abuse_quota',10,60,1,86400)->>'retry_after_seconds')::integer between 1 and 86400,
  'a quota denial reports a retry delay inside the daily window'
);
select is(
  (select hits from private.local_abuse_windows where scope='abuse_quota_rate' and actor_id='ab000000-0000-4000-8000-000000000006'),
  1,
  'a denied quota attempt does not consume burst budget'
);

select throws_ok(
  $$select private.consume_local_abuse_limits('Bad-Scope',1,60,1,86400)$$,
  '22023',
  null,
  'a scope outside the allow-list pattern is rejected'
);
select throws_ok(
  $$select private.consume_local_abuse_limits('abuse_window',1,120,1,60)$$,
  '22023',
  null,
  'a burst window longer than the quota window is rejected'
);
select throws_ok(
  $$select private.consume_local_abuse_limits('abuse_limit',0,60,1,86400)$$,
  '22023',
  null,
  'a non-positive limit is rejected'
);
select set_config('request.jwt.claim.sub','',true);
select throws_ok(
  $$select private.enforce_local_abuse_limit('abuse_noauth',1,60,1,86400)$$,
  '42501',
  null,
  'the limiter requires an authenticated actor'
);

-- ---------------------------------------------------------------------------
-- Buyer submit: normal path, idempotent replay without budget, then a burst
-- denial that leaves no request and does not consume the daily quota.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000001',true);
set local role authenticated;
select set_config('test.abuse_cart_1',public.create_buyer_draft_cart(
  'ac000000-0000-4000-8000-000000000001','af000000-0000-4000-8000-000000000001'
)::text,true);
update public.buyer_draft_carts
   set buyer_location_id='ae000000-0000-4000-8000-000000000001'
 where id=current_setting('test.abuse_cart_1')::uuid;
select set_config('test.abuse_request_1',public.create_buyer_procurement_request(
  'ac000000-0000-4000-8000-000000000001',
  current_setting('test.abuse_cart_1')::uuid,
  'af100000-0000-4000-8000-000000000001'
)::text,true);
select is(
  public.create_buyer_procurement_request(
    'ac000000-0000-4000-8000-000000000001',
    current_setting('test.abuse_cart_1')::uuid,
    'af100000-0000-4000-8000-000000000001'
  )::text,
  current_setting('test.abuse_request_1'),
  'the normal submit succeeds and its idempotent replay returns the same request'
);
reset role;
select is(
  (select count(*)::integer from public.buyer_procurement_requests where organization_id='ac000000-0000-4000-8000-000000000001'),
  1,
  'the normal submit persisted exactly one request'
);
select is(
  (select hits from private.local_abuse_windows where scope='buyer_request_submit_rate' and actor_id='ab000000-0000-4000-8000-000000000001'),
  1,
  'the idempotent replay did not consume burst budget'
);

-- Reserve the burst budget for the current and next minute so the denial does
-- not depend on where inside a minute this test runs.
with window_row as (
  select pg_catalog.to_timestamp(
    pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp())/60)*60
  ) as start_ts
), reserved as (
  select 'buyer_request_submit_rate'::text as scope,'ab000000-0000-4000-8000-000000000001'::uuid as actor_id,window_row.start_ts as window_start,12 as hits from window_row
  union all
  select 'buyer_request_submit_rate','ab000000-0000-4000-8000-000000000001',window_row.start_ts+interval '60 seconds',12 from window_row
)
insert into private.local_abuse_windows (scope,actor_id,window_start,hits)
select scope,actor_id,window_start,hits from reserved
on conflict (scope,actor_id,window_start) do update set hits=excluded.hits;

set local role authenticated;
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000001',true);
select set_config('test.abuse_cart_2',public.create_buyer_draft_cart(
  'ac000000-0000-4000-8000-000000000001','af000000-0000-4000-8000-000000000001'
)::text,true);
update public.buyer_draft_carts
   set buyer_location_id='ae000000-0000-4000-8000-000000000001'
 where id=current_setting('test.abuse_cart_2')::uuid;
select throws_ok(
  $$select public.create_buyer_procurement_request(
      'ac000000-0000-4000-8000-000000000001',
      current_setting('test.abuse_cart_2')::uuid,
      'af100000-0000-4000-8000-000000000002'
    )$$,
  '53400',
  'local_rate_limit_exceeded',
  'a submit beyond the burst limit is denied with the typed SQLSTATE'
);
reset role;
select is(
  (select count(*)::integer from public.buyer_procurement_requests where organization_id='ac000000-0000-4000-8000-000000000001'),
  1,
  'the denied submit created no request'
);
select is(
  (select hits from private.local_abuse_windows where scope='buyer_request_submit_quota' and actor_id='ab000000-0000-4000-8000-000000000001'),
  1,
  'the burst denial did not consume the daily quota'
);
select is(
  (select max(hits) from private.local_abuse_windows where scope='buyer_request_submit_rate' and actor_id='ab000000-0000-4000-8000-000000000001'),
  12,
  'the denied submit left the reserved burst counters unchanged'
);

-- ---------------------------------------------------------------------------
-- Supplier CSV import: preview and apply run normally, replays are free, and a
-- denied preview creates no job while a denied apply leaves the job previewed.
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000003',true);
select set_config('test.abuse_import_1',(
  public.preview_supplier_catalog_import(
    'ac000000-0000-4000-8000-000000000003',
    'b0100000-0000-4000-8000-000000000001',
    '[{"row_number":1,"values":{"sku":"ABUSE-IMP-1","title":"Import one","category":"Grocery","sell_unit_label":"box","units_per_sell_unit":"1","pack_amount":"2","pack_base_unit":"kg","price_amount":"500","currency":"KZT","moq":"1","order_step":"1","availability":"in_stock"},"client_errors":[]}]'::jsonb
  )->>'import_id'
)::text,true);
select is(
  (public.preview_supplier_catalog_import(
    'ac000000-0000-4000-8000-000000000003',
    'b0100000-0000-4000-8000-000000000001',
    '[{"row_number":1,"values":{"sku":"ABUSE-IMP-1","title":"Import one","category":"Grocery","sell_unit_label":"box","units_per_sell_unit":"1","pack_amount":"2","pack_base_unit":"kg","price_amount":"500","currency":"KZT","moq":"1","order_step":"1","availability":"in_stock"},"client_errors":[]}]'::jsonb
  )->>'status'),
  'previewed',
  'a normal CSV preview is allowed'
);
select is(
  (public.apply_supplier_catalog_import(
    'ac000000-0000-4000-8000-000000000003',
    current_setting('test.abuse_import_1')::uuid
  )->>'status'),
  'applied',
  'a normal CSV apply is allowed'
);
select is(
  (public.apply_supplier_catalog_import(
    'ac000000-0000-4000-8000-000000000003',
    current_setting('test.abuse_import_1')::uuid
  )->>'status'),
  'applied',
  'an idempotent apply replay returns the already-applied result'
);
reset role;
select is(
  (select hits from private.local_abuse_windows where scope='catalog_import_apply_rate' and actor_id='ab000000-0000-4000-8000-000000000003'),
  1,
  'the apply replay did not consume budget'
);
select is(
  (select count(*)::integer from public.supplier_catalog_imports where supplier_organization_id='ac000000-0000-4000-8000-000000000003'),
  1,
  'preview and replay produced exactly one import job'
);

with window_row as (
  select pg_catalog.to_timestamp(
    pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp())/60)*60
  ) as start_ts
), reserved as (
  select 'catalog_import_preview_rate'::text as scope,'ab000000-0000-4000-8000-000000000003'::uuid as actor_id,window_row.start_ts as window_start,20 as hits from window_row
  union all
  select 'catalog_import_preview_rate','ab000000-0000-4000-8000-000000000003',window_row.start_ts+interval '60 seconds',20 from window_row
)
insert into private.local_abuse_windows (scope,actor_id,window_start,hits)
select scope,actor_id,window_start,hits from reserved
on conflict (scope,actor_id,window_start) do update set hits=excluded.hits;

set local role authenticated;
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000003',true);
select throws_ok(
  $$select public.preview_supplier_catalog_import(
      'ac000000-0000-4000-8000-000000000003',
      'b0100000-0000-4000-8000-000000000002',
      '[{"row_number":1,"values":{"sku":"ABUSE-IMP-2","title":"Import two","category":"Grocery","sell_unit_label":"box","units_per_sell_unit":"1","pack_amount":"2","pack_base_unit":"kg","price_amount":"500","currency":"KZT","moq":"1","order_step":"1","availability":"in_stock"},"client_errors":[]}]'::jsonb
    )$$,
  '53400',
  'local_rate_limit_exceeded',
  'a preview beyond the burst limit is denied with the typed SQLSTATE'
);
reset role;
select is(
  (select count(*)::integer from public.supplier_catalog_imports where supplier_organization_id='ac000000-0000-4000-8000-000000000003'),
  1,
  'the denied preview created no import job'
);
select is(
  (select hits from private.local_abuse_windows where scope='catalog_import_preview_quota' and actor_id='ab000000-0000-4000-8000-000000000003'),
  1,
  'the denied preview did not consume the daily quota'
);

-- A system insert without an authenticated actor is exempt: seeds, maintenance
-- and restore paths keep working even when the actor's budget is exhausted.
select set_config('request.jwt.claim.sub','',true);
insert into public.supplier_catalog_imports (
  supplier_organization_id,created_by,idempotency_key,payload_fingerprint,payload,preview,status
) values (
  'ac000000-0000-4000-8000-000000000003','ab000000-0000-4000-8000-000000000003',
  'b0100000-0000-4000-8000-000000000003','synthetic-fingerprint',
  '{}'::jsonb,'{}'::jsonb,'previewed'
);
select is(
  (select count(*)::integer from public.supplier_catalog_imports where supplier_organization_id='ac000000-0000-4000-8000-000000000003'),
  2,
  'a system insert without auth.uid() is exempt from the limit'
);
select is(
  (select hits from private.local_abuse_windows where scope='catalog_import_preview_rate' and actor_id='ab000000-0000-4000-8000-000000000003' order by window_start desc limit 1),
  20,
  'the exempt system insert did not consume the actor budget'
);

-- Apply wiring: a second supplier previews two jobs, applies one, then is
-- blocked from applying the second once the burst budget is exhausted.
set local role authenticated;
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000004',true);
select set_config('test.abuse_import_a',(
  public.preview_supplier_catalog_import(
    'ac000000-0000-4000-8000-000000000004',
    'b0200000-0000-4000-8000-000000000001',
    '[{"row_number":1,"values":{"sku":"ABUSE-IMP-A","title":"Import A","category":"Grocery","sell_unit_label":"box","units_per_sell_unit":"1","pack_amount":"2","pack_base_unit":"kg","price_amount":"500","currency":"KZT","moq":"1","order_step":"1","availability":"in_stock"},"client_errors":[]}]'::jsonb
  )->>'import_id'
)::text,true);
select set_config('test.abuse_import_b',(
  public.preview_supplier_catalog_import(
    'ac000000-0000-4000-8000-000000000004',
    'b0200000-0000-4000-8000-000000000002',
    '[{"row_number":1,"values":{"sku":"ABUSE-IMP-B","title":"Import B","category":"Grocery","sell_unit_label":"box","units_per_sell_unit":"1","pack_amount":"2","pack_base_unit":"kg","price_amount":"500","currency":"KZT","moq":"1","order_step":"1","availability":"in_stock"},"client_errors":[]}]'::jsonb
  )->>'import_id'
)::text,true);
select is(
  (public.apply_supplier_catalog_import(
    'ac000000-0000-4000-8000-000000000004',
    current_setting('test.abuse_import_a')::uuid
  )->>'status'),
  'applied',
  'the first of two previewed jobs applies normally'
);
reset role;

with window_row as (
  select pg_catalog.to_timestamp(
    pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp())/60)*60
  ) as start_ts
), reserved as (
  select 'catalog_import_apply_rate'::text as scope,'ab000000-0000-4000-8000-000000000004'::uuid as actor_id,window_row.start_ts as window_start,10 as hits from window_row
  union all
  select 'catalog_import_apply_rate','ab000000-0000-4000-8000-000000000004',window_row.start_ts+interval '60 seconds',10 from window_row
)
insert into private.local_abuse_windows (scope,actor_id,window_start,hits)
select scope,actor_id,window_start,hits from reserved
on conflict (scope,actor_id,window_start) do update set hits=excluded.hits;

set local role authenticated;
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000004',true);
select throws_ok(
  $$select public.apply_supplier_catalog_import(
      'ac000000-0000-4000-8000-000000000004',
      current_setting('test.abuse_import_b')::uuid
    )$$,
  '53400',
  'local_rate_limit_exceeded',
  'an apply beyond the burst limit is denied with the typed SQLSTATE'
);
select is(
  (public.apply_supplier_catalog_import(
    'ac000000-0000-4000-8000-000000000004',
    current_setting('test.abuse_import_a')::uuid
  )->>'status'),
  'applied',
  'an idempotent apply replay still succeeds after the limit is reached'
);
reset role;
select is(
  (select status from public.supplier_catalog_imports where id=current_setting('test.abuse_import_b')::uuid),
  'previewed',
  'the denied apply left the second job previewed'
);
select is(
  (select applied_at from public.supplier_catalog_imports where id=current_setting('test.abuse_import_b')::uuid),
  null,
  'the denied apply did not stamp the second job'
);
select is(
  (select max(hits) from private.local_abuse_windows where scope='catalog_import_apply_rate' and actor_id='ab000000-0000-4000-8000-000000000004'),
  10,
  'the denied apply and its replay left the reserved burst counters unchanged'
);

-- ---------------------------------------------------------------------------
-- Non-consuming early peek: over-limit calls fail before payload parsing or
-- row locks, while the write-boundary triggers stay authoritative.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000002',true);
select lives_ok(
  $$select private.peek_local_abuse_limit('abuse_peek_fresh',2,60,3,3600)$$,
  'peek under a fresh scope does not raise'
);
select is(
  (select count(*)::integer from private.local_abuse_windows where scope like 'abuse_peek_fresh%'),
  0,
  'peek never creates or modifies window rows'
);

with window_row as (
  select pg_catalog.to_timestamp(
    pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp())/60)*60
  ) as start_ts
), reserved as (
  select 'abuse_peek_full_rate'::text as scope,'ab000000-0000-4000-8000-000000000002'::uuid as actor_id,window_row.start_ts as window_start,2 as hits from window_row
  union all
  select 'abuse_peek_full_rate','ab000000-0000-4000-8000-000000000002',window_row.start_ts+interval '60 seconds',2 from window_row
)
insert into private.local_abuse_windows (scope,actor_id,window_start,hits)
select scope,actor_id,window_start,hits from reserved
on conflict (scope,actor_id,window_start) do update set hits=excluded.hits;

select throws_ok(
  $$select private.peek_local_abuse_limit('abuse_peek_full',2,60,3,3600)$$,
  '53400',
  'local_rate_limit_exceeded',
  'peek raises the typed SQLSTATE once the burst window is exhausted'
);
select is(
  (select max(hits) from private.local_abuse_windows where scope='abuse_peek_full_rate' and actor_id='ab000000-0000-4000-8000-000000000002'),
  2,
  'peek did not consume the exhausted burst window'
);
select is(
  (select count(*)::integer from private.local_abuse_windows where scope='abuse_peek_full_quota' and actor_id='ab000000-0000-4000-8000-000000000002'),
  0,
  'peek did not reserve the quota window'
);
select throws_ok(
  $$select private.peek_local_abuse_limit('Bad-Scope',1,60,1,86400)$$,
  '22023',
  null,
  'peek rejects a scope outside the allow-list pattern'
);
select set_config('request.jwt.claim.sub','',true);
select throws_ok(
  $$select private.peek_local_abuse_limit('abuse_peek_noauth',1,60,1,86400)$$,
  '42501',
  null,
  'peek requires an authenticated actor'
);
select ok(
  (select prosrc like '%peek_local_abuse_limit(''catalog_import_preview''%' from pg_proc where oid='private.preview_supplier_catalog_import_worker(uuid,uuid,jsonb)'::regprocedure)
  and (select prosrc like '%peek_local_abuse_limit(''catalog_import_apply''%' from pg_proc where oid='private.apply_supplier_catalog_import_worker(uuid,uuid)'::regprocedure)
  and (select prosrc like '%peek_local_abuse_limit(''buyer_request_submit''%' from pg_proc where oid='private.create_buyer_procurement_request(uuid,uuid,uuid)'::regprocedure),
  'all three workers call the early peek after their replay lookup'
);

select * from finish();
rollback;
