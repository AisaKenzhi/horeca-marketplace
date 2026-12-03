-- OPS-NOTIFY-01: local in-app inbox/outbox, consent, dedupe, retry.
--
-- Synthetic data only. Proves the local boundary: clients cannot read the
-- private tables or call the private enqueue path; notifications are generated
-- from existing workflow/moderation facts; the same fact never double-creates;
-- informational events honour opt-out while operational ones do not; a member
-- only sees their own rows; a closed account is skipped; retry/dead-letter and
-- stale-attempt handling are typed; and notifications never leave the contour.

begin;
select plan(67);

insert into auth.users (id,instance_id,aud,role,email,encrypted_password,email_confirmed_at) values
 ('81000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','notify-buyer-owner@test.invalid','',now()),
 ('81000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','notify-buyer-buyer@test.invalid','',now()),
 ('81000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','notify-buyer-viewer@test.invalid','',now()),
 ('81000000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','notify-supplier-owner@test.invalid','',now()),
 ('81000000-0000-4000-8000-000000000005','00000000-0000-0000-0000-000000000000','authenticated','authenticated','notify-supplier-orders@test.invalid','',now()),
 ('81000000-0000-4000-8000-000000000006','00000000-0000-0000-0000-000000000000','authenticated','authenticated','notify-supplier-catalog@test.invalid','',now()),
 ('81000000-0000-4000-8000-000000000007','00000000-0000-0000-0000-000000000000','authenticated','authenticated','notify-other-buyer@test.invalid','',now()),
 ('81000000-0000-4000-8000-000000000008','00000000-0000-0000-0000-000000000000','authenticated','authenticated','notify-moderator@test.invalid','',now())
on conflict (id) do nothing;

select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true);
insert into public.organizations (id,name,organization_type,created_by) values
  ('82000000-0000-4000-8000-000000000001','Notify buyer','buyer',auth.uid());
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000004',true);
insert into public.organizations (id,name,organization_type,created_by) values
  ('82000000-0000-4000-8000-000000000002','Notify supplier','supplier',auth.uid());
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000007',true);
insert into public.organizations (id,name,organization_type,created_by) values
  ('82000000-0000-4000-8000-000000000003','Notify other buyer','buyer',auth.uid());

-- Organization creation already grants the creator the owner membership.
insert into public.organization_memberships (organization_id,user_id,role) values
  ('82000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000002','buyer'),
  ('82000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000003','viewer'),
  ('82000000-0000-4000-8000-000000000002','81000000-0000-4000-8000-000000000005','order_operator'),
  ('82000000-0000-4000-8000-000000000002','81000000-0000-4000-8000-000000000006','catalog_operator');

insert into private.platform_moderators (user_id,granted_by) values
  ('81000000-0000-4000-8000-000000000008','81000000-0000-4000-8000-000000000001');

insert into public.supplier_profiles (organization_id,display_name) values
  ('82000000-0000-4000-8000-000000000002','Notify Supplier');
update public.supplier_profiles set verification_status='approved'
where organization_id='82000000-0000-4000-8000-000000000002';

insert into public.buyer_locations (id,organization_id,name,address,delivery_zone) values
  ('83000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','Notify kitchen','1 Synthetic Street','almaty');
insert into public.catalog_offers (
  id,supplier_organization_id,supplier_sku,title,category,sell_unit_label,
  units_per_sell_unit,pack_amount,pack_base_unit,price_amount,currency,moq,
  order_step,availability,price_valid_until,is_published
) values
  ('84000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000002','N-1','Synthetic oil','Grocery','bottle',1,1,'l',420000,'KZT',1,1,'in_stock',now()+interval '1 day',true),
  ('84000000-0000-4000-8000-000000000002','82000000-0000-4000-8000-000000000002','N-2','Synthetic rice','Grocery','bag',1,5,'kg',310000,'KZT',1,1,'in_stock',now()+interval '1 day',true);

insert into public.buyer_procurement_lists (id,organization_id,name,created_by) values
  ('85000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','Notify list','81000000-0000-4000-8000-000000000001');
insert into public.buyer_procurement_list_items (organization_id,list_id,catalog_offer_id,quantity) values
  ('82000000-0000-4000-8000-000000000001','85000000-0000-4000-8000-000000000001','84000000-0000-4000-8000-000000000001',4),
  ('82000000-0000-4000-8000-000000000001','85000000-0000-4000-8000-000000000001','84000000-0000-4000-8000-000000000002',2);

-- Routing a request fires the workflow trigger and enqueues notifications.
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true);
select set_config('test.cart',public.create_buyer_draft_cart(
  '82000000-0000-4000-8000-000000000001','85000000-0000-4000-8000-000000000001'
)::text,true);
update public.buyer_draft_carts set buyer_location_id='83000000-0000-4000-8000-000000000001'
where id=current_setting('test.cart')::uuid;
select set_config('test.request',public.create_buyer_procurement_request(
  '82000000-0000-4000-8000-000000000001',current_setting('test.cart')::uuid,
  '86000000-0000-4000-8000-000000000001'
)::text,true);
reset role;

select set_config('test.suborder',(
  select id::text from private.platform_supplier_suborders
  where buyer_request_id=current_setting('test.request')::uuid
    and supplier_organization_id='82000000-0000-4000-8000-000000000002'
),true);

-- Grants: no client table access and no client access to the private enqueue.
select ok(
  not has_table_privilege('authenticated','private.notification_events','SELECT')
  and not has_table_privilege('authenticated','private.notification_inbox','SELECT')
  and not has_table_privilege('authenticated','private.notification_inbox','UPDATE')
  and not has_table_privilege('authenticated','private.notification_inbox','DELETE')
  and not has_table_privilege('anon','private.notification_events','SELECT'),
  'clients have no direct notification table access');
select ok(
  not has_function_privilege('authenticated',
    'private.enqueue_notification(uuid,uuid,text,text,uuid,integer,text,jsonb,text[])','EXECUTE')
  and not has_function_privilege('anon',
    'private.notification_consent_granted(uuid)','EXECUTE')
  and not has_function_privilege('authenticated',
    'private.notification_is_optional(text)','EXECUTE'),
  'clients cannot call the private enqueue or consent helpers');
select ok(
  has_function_privilege('authenticated','public.list_my_notifications(timestamptz,uuid,integer)','EXECUTE')
  and has_function_privilege('authenticated','public.my_notification_unread_count()','EXECUTE')
  and has_function_privilege('authenticated','public.mark_my_notification_read(uuid)','EXECUTE')
  and has_function_privilege('authenticated','public.mark_all_my_notifications_read()','EXECUTE'),
  'authenticated may call the own-inbox RPCs');
select ok(
  has_function_privilege('authenticated','public.list_notification_outbox(boolean,timestamptz,uuid,integer)','EXECUTE')
  and has_function_privilege('authenticated',
    'public.acknowledge_notification_delivery(uuid,integer)','EXECUTE')
  and has_function_privilege('authenticated',
    'public.record_notification_failure(uuid,integer,text)','EXECUTE'),
  'authenticated may call the moderator-gated delivery RPCs');
select ok(
  not has_function_privilege('anon','public.list_my_notifications(timestamptz,uuid,integer)','EXECUTE')
  and not has_function_privilege('anon','public.list_notification_outbox(boolean,timestamptz,uuid,integer)','EXECUTE'),
  'anon cannot call any notification RPC');

-- request_routed notifies the supplier org only, for the acting roles.
select is((select count(*)::int from private.notification_inbox
  where tenant_id='82000000-0000-4000-8000-000000000002'),2,
  'a routed request enqueues one notification per eligible supplier member');
select is((select count(*)::int from private.notification_inbox
  where tenant_id='82000000-0000-4000-8000-000000000002'
    and recipient_user_id='81000000-0000-4000-8000-000000000006'),0,
  'catalog_operator is not a recipient of the supplier action notice');
select ok(
  (select bool_and(state='pending' and event_type='supplier_suborder.awaiting_supplier'
     and object_id=current_setting('test.suborder')::uuid and object_version=1)
   from private.notification_inbox
   where tenant_id='82000000-0000-4000-8000-000000000002'),
  'supplier notices are pending and point at the routed suborder version');
select is((select count(*)::int from private.notification_inbox
  where tenant_id='82000000-0000-4000-8000-000000000001'),0,
  'the buyer who submitted the request is not self-notified on routing');

-- Direct enqueue proves replay safety for the same fact.
select private.enqueue_notification(
  '8d000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001',
  'buyer_suborder.awaiting_decision','supplier_suborder',
  '8e000000-0000-4000-8000-000000000001',1,'#workspace-terms',
  '{"workflow_version":1}'::jsonb,array['owner','buyer']
);
select private.enqueue_notification(
  '8d000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001',
  'buyer_suborder.awaiting_decision','supplier_suborder',
  '8e000000-0000-4000-8000-000000000001',1,'#workspace-terms',
  '{"workflow_version":1}'::jsonb,array['owner','buyer']
);
select is((select count(*)::int from private.notification_events
  where source_event_id='8d000000-0000-4000-8000-000000000001'),1,
  'replaying the same source fact records the event only once');
select is((select count(*)::int from private.notification_inbox
  where event_id=(select event_id from private.notification_events
    where source_event_id='8d000000-0000-4000-8000-000000000001')),2,
  'a replayed fact never double-creates recipient rows');

-- Consent: an informational event is withheld per recipient without opt-in.
select private.enqueue_notification(
  '8d000000-0000-4000-8000-000000000002','82000000-0000-4000-8000-000000000001',
  'buyer_suborder.terms_accepted','supplier_suborder',
  '8e000000-0000-4000-8000-000000000002',1,'#workspace-lists',
  '{}'::jsonb,array['owner','buyer']
);
select is((select count(*)::int from private.notification_inbox
  where event_id=(select event_id from private.notification_events
    where source_event_id='8d000000-0000-4000-8000-000000000002')
    and state='consent_withheld'),2,
  'an informational event is withheld for recipients without optional consent');
select is((select count(*)::int from private.notification_inbox
  where event_id=(select event_id from private.notification_events
    where source_event_id='8d000000-0000-4000-8000-000000000002')
    and state='pending'),0,
  'a withheld informational event creates no pending delivery');

-- Grant consent to the buyer member only: the next informational event is
-- withheld for the owner but delivered to that member.
insert into private.data_notice_decisions (user_id,notice_version,notice_acknowledged,optional_contact_consent)
values ('81000000-0000-4000-8000-000000000002','2026-12-02',true,true);
select private.enqueue_notification(
  '8d000000-0000-4000-8000-000000000003','82000000-0000-4000-8000-000000000001',
  'buyer_suborder.terms_accepted','supplier_suborder',
  '8e000000-0000-4000-8000-000000000003',1,'#workspace-lists',
  '{}'::jsonb,array['owner','buyer']
);
select is((select state from private.notification_inbox
  where event_id=(select event_id from private.notification_events
    where source_event_id='8d000000-0000-4000-8000-000000000003')
    and recipient_user_id='81000000-0000-4000-8000-000000000002'),'pending',
  'a consented member receives the informational event');
select is((select count(*)::int from private.notification_inbox
  where event_id=(select event_id from private.notification_events
    where source_event_id='8d000000-0000-4000-8000-000000000003')
    and state='consent_withheld'),1,
  'a member without consent stays withheld on the same event');

-- Operational events do not depend on consent.
select private.enqueue_notification(
  '8d000000-0000-4000-8000-000000000004','82000000-0000-4000-8000-000000000001',
  'buyer_suborder.terms_rejected','supplier_suborder',
  '8e000000-0000-4000-8000-000000000004',1,'#workspace-lists',
  '{}'::jsonb,array['owner','buyer']
);
select ok(
  (select bool_and(state='pending') from private.notification_inbox
   where event_id=(select event_id from private.notification_events
     where source_event_id='8d000000-0000-4000-8000-000000000004')),
  'an operational event is delivered regardless of optional consent');

-- The supplier accepts the original terms: the buyer gets an informational
-- notice, delivered only to the consented member.
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000004',true);
select public.accept_supplier_suborder(
  '82000000-0000-4000-8000-000000000002',current_setting('test.suborder')::uuid,
  1,'8f000000-0000-4000-8000-000000000001'
);
reset role;

select is((select count(*)::int from private.notification_inbox
  where event_type='buyer_suborder.terms_accepted'
    and object_id=current_setting('test.suborder')::uuid
    and object_version=2),3,
  'supplier acceptance notifies owner, buyer and viewer of the buyer org');
select is((select count(*)::int from private.notification_inbox
  where event_type='buyer_suborder.terms_accepted'
    and object_id=current_setting('test.suborder')::uuid
    and object_version=2 and state='pending'),1,
  'only the consented buyer member receives that informational notice');
select ok((select bool_and(deep_link='#workspace-terms')
  from private.notification_inbox
  where event_type='buyer_suborder.terms_accepted'
    and object_id=current_setting('test.suborder')::uuid
    and object_version=2),
  'supplier responses link to the buyer terms review');

-- A moderation decision notifies the supplier owner/admin.
insert into private.platform_moderation_events (
  supplier_organization_id,moderator_user_id,decision,reason
) values (
  '82000000-0000-4000-8000-000000000002','81000000-0000-4000-8000-000000000008',
  'approve','Synthetic review'
);
select is((select count(*)::int from private.notification_inbox
  where event_type='supplier_profile.moderation_approved'
    and object_id='82000000-0000-4000-8000-000000000002'
    and object_version=1),1,
  'a moderation decision notifies the supplier owner');
select ok(
  (select state='pending' from private.notification_inbox
   where event_type='supplier_profile.moderation_approved'
     and object_id='82000000-0000-4000-8000-000000000002'
     and object_version=1),
  'the moderation notice is pending in the local outbox');

-- Own-inbox reads: only the caller's rows, read state does not decide anything.
select set_config('test.supplier_notice',(
  select notification_id::text from private.notification_inbox
  where recipient_user_id='81000000-0000-4000-8000-000000000004'
    and event_type='supplier_suborder.awaiting_supplier'
),true);

set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000004',true);
select is((select count(*)::int from public.list_my_notifications()),2,
  'a supplier member sees only their own inbox rows');
select is(public.my_notification_unread_count(),2,
  'the unread count matches unread own rows');
select ok(public.mark_my_notification_read(current_setting('test.supplier_notice')::uuid),
  'a member can mark their own notification read');
select is((select read_at is not null from public.list_my_notifications()
  where notification_id=current_setting('test.supplier_notice')::uuid),true,
  'the read marker is stored without changing the event');
select is(public.mark_my_notification_read(current_setting('test.supplier_notice')::uuid),true,
  'marking an already read notification is idempotent');
reset role;

-- A foreign member cannot see or mark another tenant's notification.
select set_config('test.foreign_attempt',(
  select notification_id::text from private.notification_inbox
  where recipient_user_id='81000000-0000-4000-8000-000000000004'
    and event_type='supplier_profile.moderation_approved'
),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000007',true);
select is((select count(*)::int from public.list_my_notifications()),0,
  'a foreign member has an empty inbox');
select is(public.mark_my_notification_read(current_setting('test.foreign_attempt')::uuid),false,
  'a foreign member cannot mark another recipient notification read');
reset role;
select is((select read_at from private.notification_inbox
  where notification_id=current_setting('test.foreign_attempt')::uuid),null,
  'the foreign mark attempt changed nothing');

-- Mark-all only touches the caller's unread rows.
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true);
select is(public.mark_all_my_notifications_read(),2,
  'mark-all marks the caller operational rows read');
select is(public.my_notification_unread_count(),0,
  'the unread count drops to zero after mark-all');
select is((select count(*)::int from public.list_my_notifications()
  where optional and state='consent_withheld'),0,
  'withheld informational rows stay out of the own inbox projection');
reset role;

-- A member's inbox names the receiving organization and pages by a stable
-- (created_at, notification_id) cursor.
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true);
select ok((select bool_and(tenant_id='82000000-0000-4000-8000-000000000001'
    and tenant_name='Notify buyer')
  from public.list_my_notifications()),
  'the inbox identifies the receiving organization');
select is((select count(*)::int from public.list_my_notifications(null,null,1)),1,
  'the inbox page respects the limit');
select set_config('test.page_time',(
  select created_at::text from public.list_my_notifications(null,null,1)
),true);
select set_config('test.page_id',(
  select notification_id::text from public.list_my_notifications(null,null,1)
),true);
select is((select count(*)::int from public.list_my_notifications(
    current_setting('test.page_time')::timestamptz,
    current_setting('test.page_id')::uuid,50)),
  (select count(*)::int from public.list_my_notifications()) - 1,
  'the inbox cursor returns only older rows');
reset role;

-- A role downgrade ends access to notices queued for the previous role.
select set_config('test.orders_notice',(
  select notification_id::text from private.notification_inbox
  where recipient_user_id='81000000-0000-4000-8000-000000000005'
    and state='pending'
  limit 1
),true);
update public.organization_memberships set role='catalog_operator'
where organization_id='82000000-0000-4000-8000-000000000002'
  and user_id='81000000-0000-4000-8000-000000000005';
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000005',true);
select is((select count(*)::int from public.list_my_notifications()),0,
  'a role downgrade hides notices for the previous role');
select is(public.mark_my_notification_read(current_setting('test.orders_notice')::uuid),false,
  'a downgraded role cannot mark its old notice');
reset role;
update public.organization_memberships set role='order_operator'
where organization_id='82000000-0000-4000-8000-000000000002'
  and user_id='81000000-0000-4000-8000-000000000005';

-- Removing a membership ends all inbox access, including a known notice id.
select set_config('test.buyer_notice',(
  select notification_id::text from private.notification_inbox
  where recipient_user_id='81000000-0000-4000-8000-000000000002'
  limit 1
),true);
delete from public.organization_memberships
where organization_id='82000000-0000-4000-8000-000000000001'
  and user_id='81000000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000002',true);
select is((select count(*)::int from public.list_my_notifications()),0,
  'a former member sees no tenant notices');
select is(public.mark_my_notification_read(current_setting('test.buyer_notice')::uuid),false,
  'a former member cannot mark a tenant notice read');
select is(public.mark_all_my_notifications_read(),0,
  'a former member cannot bulk-mark tenant notices');
select is(public.my_notification_unread_count(),0,
  'a former member has no unread tenant notices');
reset role;
insert into public.organization_memberships (organization_id,user_id,role) values
  ('82000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000002','buyer');

-- Retry / dead-letter via the trusted local delivery queue.
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000004',true);
select throws_ok(
  $$select public.list_notification_outbox()$$,
  '42501','moderator role required',
  'a regular member cannot read the platform delivery queue');
reset role;

select set_config('test.stale_notice',(
  select notification_id::text from private.notification_inbox
  where recipient_user_id='81000000-0000-4000-8000-000000000005'
    and event_type='supplier_suborder.awaiting_supplier'
  limit 1
),true);
select set_config('test.failing_notice',(
  select notification_id::text from private.notification_inbox
  where recipient_user_id='81000000-0000-4000-8000-000000000004'
    and event_type='supplier_profile.moderation_approved'
),true);

set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000008',true);
select ok((select count(*)::int from public.list_notification_outbox()) > 0,
  'the platform moderator can read the delivery queue');
select is((select to_jsonb(outbox) ? 'recipient_user_id'
  from public.list_notification_outbox() as outbox limit 1),false,
  'the delivery queue never exposes the recipient user id');
select is((select count(*)::int from public.list_notification_outbox(true)),
  (select count(*)::int from public.list_notification_outbox()
   where state in ('pending','dead_letter')),
  'the active view hides finished notifications');
select is((select count(*)::int from public.list_notification_outbox(false,null,null,1)),1,
  'the delivery queue page respects the limit');
select ok(public.acknowledge_notification_delivery(
  current_setting('test.supplier_notice')::uuid,0),
  'a local delivery acknowledgement succeeds with the expected attempts');
select is((select state from public.list_notification_outbox()
  where notification_id=current_setting('test.supplier_notice')::uuid),'acknowledged',
  'an acknowledged notification leaves the pending queue');
select throws_ok(
  format('select public.acknowledge_notification_delivery(%L::uuid,1)',
    current_setting('test.supplier_notice')),
  '55000','notification_not_pending',
  'acknowledging a finished notification is rejected');

select is((public.record_notification_failure(
  current_setting('test.failing_notice')::uuid,0,'local-failure'))->>'attempts','1',
  'the first local failure counts one attempt');
select is((select state from public.list_notification_outbox()
  where notification_id=current_setting('test.failing_notice')::uuid),'pending',
  'a failure below the limit stays retryable');
select is((select next_attempt_delay_ms from public.list_notification_outbox()
  where notification_id=current_setting('test.failing_notice')::uuid),1000,
  'the first retry uses the deterministic backoff');
select is((public.record_notification_failure(
  current_setting('test.failing_notice')::uuid,1,'local-failure'))->>'attempts','2',
  'the second local failure counts two attempts');
select is((public.record_notification_failure(
  current_setting('test.failing_notice')::uuid,2,'local-failure'))->>'state','dead_letter',
  'the third local failure moves the row to dead-letter');
select is((select attempts from public.list_notification_outbox()
  where notification_id=current_setting('test.failing_notice')::uuid),3,
  'a dead-letter row records the bounded attempt count');
select throws_ok(
  format('select public.record_notification_failure(%L::uuid,3,%L)',
    current_setting('test.failing_notice'),'late'),
  '55000','notification_not_pending',
  'a dead-letter row cannot be retried again');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000004',true);
select is(public.my_notification_unread_count(),1,
  'a dead-letter notice still counts as unread');
select is(public.mark_all_my_notifications_read(),1,
  'mark-all includes a dead-letter notice');
select is((select read_at is not null from public.list_my_notifications()
  where notification_id=current_setting('test.failing_notice')::uuid),true,
  'the dead-letter notice can be marked read');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000008',true);
select throws_ok(
  format('select public.acknowledge_notification_delivery(%L::uuid,5)',
    current_setting('test.stale_notice')),
  '40001','notification_changed',
  'a stale expected-attempt count is rejected instead of overwriting');
select throws_ok(
  format('select public.record_notification_failure(%L::uuid,0,%L)',
    current_setting('test.stale_notice'),''),
  '23514','invalid notification failure reason',
  'a failure without a reason is rejected');
reset role;

-- A closed account is skipped at enqueue and cannot read or mark.
select private.enqueue_notification(
  '8d000000-0000-4000-8000-000000000005','82000000-0000-4000-8000-000000000001',
  'buyer_suborder.terms_rejected','supplier_suborder',
  '8e000000-0000-4000-8000-000000000005',1,'#workspace-lists',
  '{}'::jsonb,array['viewer']
);
select set_config('test.viewer_notice',(
  select notification_id::text from private.notification_inbox
  where recipient_user_id='81000000-0000-4000-8000-000000000003'
  limit 1
),true);
insert into private.account_privacy_states (user_id,disabled_at,closed_at,deletion_mode)
values ('81000000-0000-4000-8000-000000000003',now(),now(),'pseudonymized');
select private.enqueue_notification(
  '8d000000-0000-4000-8000-000000000006','82000000-0000-4000-8000-000000000001',
  'buyer_suborder.terms_rejected','supplier_suborder',
  '8e000000-0000-4000-8000-000000000006',1,'#workspace-lists',
  '{}'::jsonb,array['viewer']
);
select is((select count(*)::int from private.notification_inbox
  where event_id=(select event_id from private.notification_events
    where source_event_id='8d000000-0000-4000-8000-000000000006')),0,
  'a closed account is skipped at enqueue');

set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000003',true);
select is((select count(*)::int from public.list_my_notifications()),0,
  'a closed account sees no notifications');
select throws_ok(
  format('select public.mark_my_notification_read(%L::uuid)',
    current_setting('test.viewer_notice')),
  '42501','account_closed',
  'a closed account cannot mutate notification read state');
reset role;

-- History is immutable; clients cannot delete through grants (checked above).
select throws_ok(
  $$update private.notification_events set payload='{}'::jsonb$$,
  'P0001','notification events are append-only',
  'notification events are append-only');
select ok(
  not has_table_privilege('authenticated','private.notification_events','DELETE')
  and not has_table_privilege('authenticated','private.notification_inbox','DELETE'),
  'no client role can delete notification history');
select throws_ok(
  format('update private.notification_inbox set event_type=%L where notification_id=%L::uuid',
    'buyer_suborder.terms_accepted',current_setting('test.supplier_notice')),
  '55000','notification facts are immutable',
  'the copied event facts on an inbox row are immutable');

select * from finish();
rollback;
