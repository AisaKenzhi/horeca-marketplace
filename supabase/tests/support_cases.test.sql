begin;
select plan(53);

insert into auth.users (id,instance_id,aud,role,email,encrypted_password,email_confirmed_at) values
 ('59000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','support-moderator@example.test','',now()),
 ('59000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','support-outsider@example.test','',now());

-- Only a trusted SQL writer can grant the platform moderator role.
insert into private.platform_moderators(user_id,granted_by) values
 ('59000000-0000-4000-8000-000000000001','59000000-0000-4000-8000-000000000001');

select ok(
  not has_table_privilege('anon','private.support_cases','SELECT')
  and not has_table_privilege('authenticated','private.support_cases','SELECT')
  and not has_table_privilege('authenticated','private.support_cases','INSERT')
  and not has_table_privilege('authenticated','private.support_cases','UPDATE')
  and not has_table_privilege('authenticated','private.support_cases','DELETE')
  and not has_table_privilege('authenticated','private.support_case_events','SELECT')
  and not has_table_privilege('authenticated','private.support_case_events','INSERT')
  and not has_table_privilege('authenticated','private.support_case_events','UPDATE')
  and not has_table_privilege('authenticated','private.support_case_events','DELETE'),
  'private support tables have no direct client grants');
select ok(
  (select relrowsecurity from pg_class where oid='private.support_cases'::regclass)
  and (select relrowsecurity from pg_class where oid='private.support_case_events'::regclass),
  'private support tables have RLS enabled');
select ok(
  not has_function_privilege('anon','public.list_support_cases()','EXECUTE')
  and not has_function_privilege('anon','public.get_support_case(uuid)','EXECUTE')
  and not has_function_privilege('anon','public.list_support_case_events(uuid)','EXECUTE')
  and not has_function_privilege('anon','public.open_support_case(text, text, text, text, text)','EXECUTE')
  and not has_function_privilege('anon','public.add_support_case_note(uuid, text, bigint)','EXECUTE')
  and not has_function_privilege('anon','public.change_support_case_status(uuid, text, text, bigint)','EXECUTE')
  and not has_function_privilege('anon','public.record_support_case_compensation(uuid, uuid, text, bigint)','EXECUTE')
  and has_function_privilege('authenticated','public.list_support_cases()','EXECUTE')
  and has_function_privilege('authenticated','public.get_support_case(uuid)','EXECUTE')
  and has_function_privilege('authenticated','public.list_support_case_events(uuid)','EXECUTE')
  and has_function_privilege('authenticated','public.open_support_case(text, text, text, text, text)','EXECUTE')
  and has_function_privilege('authenticated','public.add_support_case_note(uuid, text, bigint)','EXECUTE')
  and has_function_privilege('authenticated','public.change_support_case_status(uuid, text, text, bigint)','EXECUTE')
  and has_function_privilege('authenticated','public.record_support_case_compensation(uuid, uuid, text, bigint)','EXECUTE'),
  'support-case RPCs are granted to authenticated only');

set local role authenticated;
select set_config('request.jwt.claim.sub','59000000-0000-4000-8000-000000000002',true);
select throws_ok(
  $$select * from public.list_support_cases()$$,
  '42501',null,'outsider cannot list support cases');
select throws_ok(
  $$select * from public.get_support_case('57000000-0000-4000-8000-000000000001')$$,
  '42501',null,'outsider cannot read a support case');
select throws_ok(
  $$select * from public.list_support_case_events('57000000-0000-4000-8000-000000000001')$$,
  '42501',null,'outsider cannot read the case timeline');
select throws_ok(
  $$select public.open_support_case('SUP-X','other','Synthetic','Synthetic reason','00000000-0000-4000-8000-000000000001')$$,
  '42501',null,'outsider cannot open a support case');
select throws_ok(
  $$select public.add_support_case_note('57000000-0000-4000-8000-000000000001','Synthetic note',1)$$,
  '42501',null,'outsider cannot add a case note');
select throws_ok(
  $$select public.change_support_case_status('57000000-0000-4000-8000-000000000001','resolved','Synthetic reason',1)$$,
  '42501',null,'outsider cannot change a case status');
select throws_ok(
  $$select public.record_support_case_compensation('57000000-0000-4000-8000-000000000001','58000000-0000-4000-8000-000000000001','Synthetic reason',1)$$,
  '42501',null,'outsider cannot compensate a case event');

select set_config('request.jwt.claim.sub','59000000-0000-4000-8000-000000000001',true);
select ok(
  public.open_support_case(
    'SUP-1','shortage','Получено 2 из 3 бутылок масла','Наблюдение приёмки',
    '00000000-0000-4000-8000-000000000011'
  ) is not null,
  'moderator opens a case and receives its id');
select is((select count(*)::int from public.list_support_cases()),1,'moderator lists the case');
select is(
  (select status from public.list_support_cases() where reference='SUP-1'),
  'open','a new case starts open');
select is(
  (select version from public.list_support_cases() where reference='SUP-1'),
  1::bigint,'an opened case is at version 1');
select is(
  (select category from public.list_support_cases() where reference='SUP-1'),
  'shortage','the category is stored as given');
select is(
  (select public.open_support_case(
    'SUP-1','shortage','Получено 2 из 3 бутылок масла','Наблюдение приёмки',
    '00000000-0000-4000-8000-000000000011'
  )),
  (select case_id from public.list_support_cases() where reference='SUP-1'),
  'a replayed idempotency key returns the original case');
select is((select count(*)::int from public.list_support_cases()),1,
  'a replayed key creates no duplicate case');
select throws_ok(
  $$select public.open_support_case('SUP-3','other','Synthetic','Synthetic reason','')$$,
  '23514',null,'an empty idempotency key is rejected');
select throws_ok(
  $$select public.open_support_case(
      'SUP-1-EDITED','shortage','Получено 2 из 3 бутылок масла','Наблюдение приёмки',
      '00000000-0000-4000-8000-000000000011'
  )$$,
  '55000','idempotency_conflict','a replayed key with edited data is a typed conflict');

reset role;
select set_config(
  'test.support_case',
  (select case_id::text from private.support_cases where reference='SUP-1'),
  true);
select is((select count(*)::int from private.support_cases),1,
  'an edited retry creates no second case');
select is(
  (select count(*)::int from private.support_case_events
    where case_id=current_setting('test.support_case')::uuid),
  1,'an edited retry appends no event');
set local role authenticated;
select set_config('request.jwt.claim.sub','59000000-0000-4000-8000-000000000001',true);

select ok(
  public.add_support_case_note(
    current_setting('test.support_case')::uuid,'Связались с покупателем',1
  ) is not null,
  'moderator adds a note with the current version');
select is(
  (select version from public.get_support_case(current_setting('test.support_case')::uuid)),
  2::bigint,'a note appends one event');
select ok(
  public.change_support_case_status(
    current_setting('test.support_case')::uuid,'in_review','Взяли в работу',2
  ) is not null,
  'moderator moves the case to review');
select is(
  (select status from public.get_support_case(current_setting('test.support_case')::uuid)),
  'in_review','the derived status follows the latest status event');
select is(
  (select version from public.get_support_case(current_setting('test.support_case')::uuid)),
  3::bigint,'a status change appends one event');

select throws_ok(
  $$select public.change_support_case_status(
      current_setting('test.support_case')::uuid,'in_review','Повтор',3)$$,
  '55000','case_status_unchanged','the same status is rejected');
select throws_ok(
  $$select public.add_support_case_note(
      current_setting('test.support_case')::uuid,'Поздняя заметка',1)$$,
  '55000','case_changed','a stale version is rejected instead of overwriting');
select throws_ok(
  $$select public.change_support_case_status(
      current_setting('test.support_case')::uuid,'open','Назад',3)$$,
  '55000','invalid case transition','an impossible transition is rejected');
select throws_ok(
  $$select public.change_support_case_status(
      current_setting('test.support_case')::uuid,'done','Неизвестно',3)$$,
  '23514',null,'an unknown status is rejected');
select throws_ok(
  $$select public.add_support_case_note(
      current_setting('test.support_case')::uuid,'   ',3)$$,
  '23514',null,'an empty note is rejected');
select throws_ok(
  $$select public.add_support_case_note(
      current_setting('test.support_case')::uuid,repeat('я',2001),3)$$,
  '23514',null,'an over-long note is rejected');

reset role;
select set_config(
  'test.note_event',
  (select event_id::text from private.support_case_events
    where case_id=current_setting('test.support_case')::uuid
      and event_type='note_added'),
  true);
set local role authenticated;

-- A null version would otherwise compare as UNKNOWN and skip the guard.
select throws_ok(
  $$select public.add_support_case_note(
      current_setting('test.support_case')::uuid,'Заметка без версии',null)$$,
  '23514',null,'a null version is rejected for a note');
select throws_ok(
  $$select public.change_support_case_status(
      current_setting('test.support_case')::uuid,'resolved','Без версии',null)$$,
  '23514',null,'a null version is rejected for a status change');
select throws_ok(
  $$select public.record_support_case_compensation(
      current_setting('test.support_case')::uuid,
      current_setting('test.note_event')::uuid,
      'Без версии',null)$$,
  '23514',null,'a null version is rejected for a compensation');

select ok(
  public.record_support_case_compensation(
    current_setting('test.support_case')::uuid,
    current_setting('test.note_event')::uuid,
    'Заметка содержала ошибочную дату',3
  ) is not null,
  'moderator records a compensating event');
select is(
  (select version from public.get_support_case(current_setting('test.support_case')::uuid)),
  4::bigint,'a compensation appends one event');
select is(
  (select count(*)::int from public.list_support_case_events(
    current_setting('test.support_case')::uuid)),
  4,'the timeline keeps every event');
select is(
  (select corrects_event_id from public.list_support_case_events(
    current_setting('test.support_case')::uuid)
    where event_type='compensated'),
  current_setting('test.note_event')::uuid,
  'the compensation names the corrected event');

select throws_ok(
  $$select public.record_support_case_compensation(
      current_setting('test.support_case')::uuid,
      current_setting('test.note_event')::uuid,
      'Повторное исправление',4)$$,
  '55000','event_already_compensated','an event is compensated at most once');

select ok(
  public.open_support_case(
    'SUP-2','delivery','Курьер вне окна','Второе наблюдение',
    '00000000-0000-4000-8000-000000000012'
  ) is not null,
  'moderator opens a second case');
reset role;
select set_config(
  'test.support_case_2',
  (select case_id::text from private.support_cases where reference='SUP-2'),
  true);
set local role authenticated;
select throws_ok(
  $$select public.record_support_case_compensation(
      current_setting('test.support_case_2')::uuid,
      current_setting('test.note_event')::uuid,
      'Чужое событие',1)$$,
  'P0002','event not found','a compensation cannot reference an event of another case');

select throws_ok(
  $$select * from public.get_support_case('57000000-0000-4000-8000-000000000099')$$,
  'P0002',null,'an unknown case is a safe not-found');
select throws_ok(
  $$select * from public.list_support_case_events('57000000-0000-4000-8000-000000000099')$$,
  'P0002',null,'an unknown case timeline is a safe not-found');

reset role;
select is(
  pg_get_function_result('public.list_support_cases()'::regprocedure),
  'TABLE(case_id uuid, reference text, category text, status text, summary text, version bigint, created_at timestamp with time zone, updated_at timestamp with time zone)',
  'the case list exposes only the allow-listed fields');
select is(
  pg_get_function_result('public.list_support_case_events(uuid)'::regprocedure),
  'TABLE(event_id uuid, event_seq bigint, event_type text, status text, reason text, corrects_event_id uuid, actor_role text, created_at timestamp with time zone)',
  'the timeline exposes a role, never the moderator user id');

select throws_ok(
  $$update private.support_cases set summary='Изменено'$$,
  'P0001',null,'case rows are immutable');
select throws_ok(
  $$delete from private.support_cases$$,
  'P0001',null,'cases cannot be deleted');
select throws_ok(
  $$update private.support_case_events set reason='Изменено'$$,
  'P0001',null,'case events are append-only');
select throws_ok(
  $$delete from private.support_case_events$$,
  'P0001',null,'case events cannot be deleted');

set local role authenticated;
select set_config('request.jwt.claim.sub','59000000-0000-4000-8000-000000000001',true);
select is(
  (select public.close_my_account('Закрытие синтетического аккаунта') ->> 'mode'),
  'pseudonymized','support history keeps the login pseudonymized');
reset role;
select matches(
  (select email from auth.users where id='59000000-0000-4000-8000-000000000001'),
  '^closed\+[^@]*@deleted\.invalid$','the referenced login is pseudonymized');
select is(
  (select count(*)::int from private.support_case_events
    where actor_user_id='59000000-0000-4000-8000-000000000001'),
  5,'the immutable support history stays attributable by stable id');

rollback;
