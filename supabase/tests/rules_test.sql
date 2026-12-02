-- Database tests for Resident Hub. Run with scripts/test-db.sh (plain Postgres) or in the Supabase SQL editor on STAGING.
-- Every check raises an exception when it fails; the script ends with "ALL DATABASE TESTS PASSED".
\set ON_ERROR_STOP on
set client_min_messages = warning;

create or replace function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p::text, ''), false);
  if p is null then execute 'reset role'; else execute 'set role authenticated'; end if;
end $$;

create or replace function pg_temp.expect_error(p_sql text, p_code text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'expected % but statement succeeded: %', p_code, p_sql;
exception when others then
  if sqlerrm not like '%' || p_code || '%' then
    raise exception 'expected % but got: % (%)', p_code, sqlerrm, p_sql;
  end if;
end $$;

-- Test users
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-000000000402', 'anna@test.se', '{"full_name":"Anna Lindberg","flat_id":"402","language":"en"}'),
 ('00000000-0000-0000-0000-000000000303', 'omar@test.se', '{"full_name":"Omar Said","flat_id":"303"}'),
 ('00000000-0000-0000-0000-000000000701', 'erik@test.se', '{"full_name":"Erik Lindqvist","flat_id":"701"}'),
 ('00000000-0000-0000-0000-000000000304', 'sara@test.se', '{"full_name":"Sara Ahmed","flat_id":"304"}'),
 ('00000000-0000-0000-0000-000000000999', 'new@test.se',  '{"full_name":"New Person","flat_id":"204"}');

do $$ begin
  if (select status from profiles where id = '00000000-0000-0000-0000-000000000999') <> 'pending' then
    raise exception 'new sign-ups must start as pending'; end if;
  if not exists (select 1 from notification_preferences where user_id = '00000000-0000-0000-0000-000000000402') then
    raise exception 'preferences row missing'; end if;
end $$;

update profiles set status = 'active' where id <> '00000000-0000-0000-0000-000000000999';
update profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000701';
update profiles set role = 'treasurer' where id = '00000000-0000-0000-0000-000000000304';
insert into admin_permissions values ('00000000-0000-0000-0000-000000000304', 'fees');

-- ----- Booking rules (as Anna, flat 402) -----
select pg_temp.as_user('00000000-0000-0000-0000-000000000402');
do $$ declare b bookings; d date := local_today() + 3; begin
  b := book_slot(d, 2::smallint);
  if b.flat_id <> 402 or b.code not like 'TV-%' then raise exception 'booking wrong: %', b; end if;
end $$;
-- one booking per flat per day
select pg_temp.expect_error('select book_slot(local_today() + 3, 3::smallint)', 'ERR_DAY_LIMIT');
-- more than 30 days ahead
select pg_temp.expect_error('select book_slot(local_today() + 31, 1::smallint)', 'ERR_TOO_FAR');
-- in the past
select pg_temp.expect_error('select book_slot(local_today() - 1, 1::smallint)', 'ERR_PAST');

-- weekly limit: book 3 different days in one future week, the 4th fails
do $$ declare ws date := date_trunc('week', local_today() + 14)::date; begin
  perform book_slot(ws, 1::smallint);
  perform book_slot(ws + 1, 1::smallint);
  perform book_slot(ws + 2, 1::smallint);
end $$;
select pg_temp.expect_error('select book_slot(date_trunc(''week'', local_today() + 14)::date + 3, 1::smallint)', 'ERR_WEEK_LIMIT');

-- ----- Double booking (as Omar, flat 303) -----
select pg_temp.as_user('00000000-0000-0000-0000-000000000303');
select pg_temp.expect_error('select book_slot(local_today() + 3, 2::smallint)', 'ERR_TAKEN');
do $$ declare n int; begin
  -- Omar sees the slot as taken but cannot see whose booking it is
  select count(*) into n from bookings where flat_id = 402;
  if n <> 0 then raise exception 'resident can read another flat''s bookings'; end if;
  if (select state from slot_availability(local_today() + 3, local_today() + 3) where slot_id = 2) <> 'taken' then
    raise exception 'availability should say taken'; end if;
  if (select booking_code from slot_availability(local_today() + 3, local_today() + 3) where slot_id = 2) is not null then
    raise exception 'availability leaks booking code'; end if;
end $$;
-- Omar cannot cancel Anna's booking
select pg_temp.expect_error($q$select cancel_booking((select id from bookings limit 1))$q$, 'ERR_NOT_FOUND');
-- direct insert into bookings is not allowed (only through book_slot)
select pg_temp.expect_error($q$insert into bookings (code, flat_id, date, slot_id) values ('X', 303, local_today() + 5, 1)$q$, 'row-level security');

-- ----- Cancellation cutoff -----
reset role;
insert into bookings (code, flat_id, user_id, date, slot_id)
select 'TV-SOON', 303, '00000000-0000-0000-0000-000000000303', (now() at time zone 'Europe/Stockholm' + interval '1 hour')::date, s.id
from time_slots s
where (((now() at time zone 'Europe/Stockholm' + interval '1 hour')::date + s.start_time) at time zone 'Europe/Stockholm') between now() and now() + interval '2 hours'
limit 1;
select pg_temp.as_user('00000000-0000-0000-0000-000000000303');
do $$ begin
  if exists (select 1 from bookings where code = 'TV-SOON') then
    begin
      perform cancel_booking((select id from bookings where code = 'TV-SOON'));
      raise exception 'late cancellation should fail';
    exception when others then
      if sqlerrm not like '%ERR_TOO_LATE%' then raise; end if;
    end;
  end if;
end $$;
-- Anna can cancel her booking 3 days ahead
select pg_temp.as_user('00000000-0000-0000-0000-000000000402');
do $$ declare b bookings; begin
  b := cancel_booking((select id from bookings where flat_id = 402 and date = local_today() + 3));
  if b.status <> 'cancelled' then raise exception 'cancel failed'; end if;
end $$;

-- ----- Inactive / pending users cannot book -----
select pg_temp.as_user('00000000-0000-0000-0000-000000000999');
select pg_temp.expect_error('select book_slot(local_today() + 4, 1::smallint)', 'ERR_NOT_ACTIVE');
do $$ begin
  if exists (select 1 from notices) then raise exception 'pending user can read notices'; end if;
end $$;

-- ----- Protected profile fields -----
select pg_temp.as_user('00000000-0000-0000-0000-000000000402');
select pg_temp.expect_error($q$update profiles set role = 'admin' where id = auth.uid()$q$, 'ERR_PROTECTED_FIELD');
select pg_temp.expect_error($q$update profiles set flat_id = 101 where id = auth.uid()$q$, 'ERR_PROTECTED_FIELD');
update profiles set full_name = 'Anna L.' where id = auth.uid();
do $$ begin
  if (select count(*) from profiles) <> 1 then raise exception 'resident can read other profiles'; end if;
end $$;

-- ----- Payment records: treasurer only -----
select pg_temp.as_user('00000000-0000-0000-0000-000000000304');
insert into payment_records (flat_id, period, amount_sek, paid_on) values (402, date_trunc('month', now())::date, 4250, current_date);
select pg_temp.as_user('00000000-0000-0000-0000-000000000701'); -- admin, not treasurer
do $$ begin
  if exists (select 1 from payment_records) then raise exception 'admin can read payment records'; end if;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-000000000402');
do $$ begin
  if exists (select 1 from payment_records) then raise exception 'resident can read payment records'; end if;
end $$;

-- ----- Admin sections: treasurer has only "fees" -----
select pg_temp.as_user('00000000-0000-0000-0000-000000000304');
select pg_temp.expect_error($q$insert into notices (category, title, body) values ('general', 'Hello', 'x')$q$, 'row-level security');
select pg_temp.expect_error($q$select block_room(local_today() + 5, 1::smallint, 'test')$q$, 'ERR_FORBIDDEN');
insert into fee_rates (valid_from, sek_per_sqm) values ('2027-01-01', 64.00);

-- ----- Admin: close the room cancels affected bookings and tells the flat -----
select pg_temp.as_user('00000000-0000-0000-0000-000000000402');
select book_slot(local_today() + 6, 1::smallint);
select pg_temp.as_user('00000000-0000-0000-0000-000000000701');
select block_room(local_today() + 6, null, 'Dryer service');
reset role;
do $$ begin
  if (select status from bookings where flat_id = 402 and date = local_today() + 6) <> 'cancelled' then
    raise exception 'block_room did not cancel booking'; end if;
  if not exists (select 1 from notifications where user_id = '00000000-0000-0000-0000-000000000402' and title_en = 'Your laundry time was cancelled') then
    raise exception 'no cancellation notification'; end if;
  if not exists (select 1 from audit_log where action = 'laundry.block') then raise exception 'not audited'; end if;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-000000000402');
select pg_temp.expect_error('select book_slot(local_today() + 6, 2::smallint)', 'ERR_CLOSED');

-- ----- Notices: publishing notifies everyone and is audited -----
select pg_temp.as_user('00000000-0000-0000-0000-000000000701');
insert into notices (category, title, body, important) values ('general', 'Water off on Monday', 'Between 09 and 12.', true);
reset role;
do $$ begin
  if (select count(*) from notifications where title_sv = 'Viktigt anslag') <> 4 then raise exception 'notice not sent to all 4 active users'; end if;
  if not exists (select 1 from notification_deliveries d join notifications n on n.id = d.notification_id where n.title_en = 'Important notice' and d.channel = 'email') then
    raise exception 'important notice should queue email'; end if;
  if not exists (select 1 from audit_log where action = 'notices.insert') then raise exception 'notice not audited'; end if;
end $$;

-- ----- RSVP: one answer per flat -----
reset role;
insert into meetings (title, starts_at, location) values ('Test meeting', now() + interval '7 days', 'Room');
select pg_temp.as_user('00000000-0000-0000-0000-000000000402');
insert into meeting_rsvps (meeting_id, flat_id, answer, user_id) select id, 402, 'yes', auth.uid() from meetings where title = 'Test meeting';
select pg_temp.expect_error($q$insert into meeting_rsvps (meeting_id, flat_id, answer, user_id) select id, 402, 'no', auth.uid() from meetings where title = 'Test meeting'$q$, 'duplicate key');
select pg_temp.expect_error($q$insert into meeting_rsvps (meeting_id, flat_id, answer, user_id) select id, 303, 'no', auth.uid() from meetings where title = 'Test meeting'$q$, 'row-level security');

-- ----- Chat: only the flats in a conversation can read it -----
insert into chat_rooms (topic, subject, flat_ids, created_by) values ('water_leak', 'Dripping ceiling', '{402,303}', auth.uid());
insert into chat_messages (room_id, sender_id, sender_flat, body) select id, auth.uid(), 402, 'Hi, could you check under your sink?' from chat_rooms;
select pg_temp.expect_error($q$insert into chat_messages (room_id, sender_id, sender_flat, body) select id, auth.uid(), 303, 'spoof' from chat_rooms$q$, 'row-level security');
select pg_temp.as_user('00000000-0000-0000-0000-000000000303');
do $$ begin
  if (select count(*) from chat_messages) <> 1 then raise exception 'flat 303 should see the message'; end if;
  if not exists (select 1 from notifications where user_id = auth.uid() and kind = 'chat') then raise exception 'no chat notification'; end if;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-000000000304'); -- treasurer, not in the conversation, no messages permission
do $$ begin
  if exists (select 1 from chat_messages) then raise exception 'outsider can read the conversation'; end if;
end $$;

-- ----- Board contact consent -----
reset role;
select pg_temp.expect_error($q$insert into board_members (name, role_title, phone, consent) values ('X', 'Ledamot', '070', false)$q$, 'board_contact_needs_consent');

-- ----- Check-in window and no-show release -----
reset role;
delete from bookings where flat_id = 303;
-- a booking that started 30 minutes ago, not checked in → no-show
insert into bookings (code, flat_id, user_id, date, slot_id)
select 'TV-NOSHOW', 303, '00000000-0000-0000-0000-000000000303', (now() at time zone 'Europe/Stockholm')::date, s.id
from time_slots s
where ((now() at time zone 'Europe/Stockholm')::date + s.start_time) at time zone 'Europe/Stockholm' < now() - interval '21 minutes'
  and ((now() at time zone 'Europe/Stockholm')::date + s.end_time) at time zone 'Europe/Stockholm' > now()
limit 1;
select run_laundry_jobs();
do $$ begin
  if exists (select 1 from bookings where code = 'TV-NOSHOW' and status <> 'no_show') then raise exception 'no-show not released'; end if;
end $$;

-- ----- Resident approval -----
select pg_temp.as_user('00000000-0000-0000-0000-000000000402');
select pg_temp.expect_error($q$select set_resident_status('00000000-0000-0000-0000-000000000999', 'active')$q$, 'ERR_FORBIDDEN');
select pg_temp.as_user('00000000-0000-0000-0000-000000000701');
select set_resident_status('00000000-0000-0000-0000-000000000999', 'active');
reset role;
do $$ begin
  if (select status from profiles where id = '00000000-0000-0000-0000-000000000999') <> 'active' then raise exception 'approval failed'; end if;
end $$;

-- ----- My fee: amount for own flat only -----
select pg_temp.as_user('00000000-0000-0000-0000-000000000402');
do $$ declare f record; begin
  select * into f from my_fee();
  if f.flat_id <> 402 or f.monthly_sek <> 4250 then raise exception 'fee wrong: %', f; end if;
end $$;

reset role;
select 'ALL DATABASE TESTS PASSED' as result;
