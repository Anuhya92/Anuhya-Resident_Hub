-- Resident Hub – helper functions, business rules and triggers.
-- Every function that changes data checks the caller's role and the rules,
-- and raises a short error code (ERR_…) that the app translates.

-- ---------------------------------------------------------------------------
-- Identity helpers (security definer so they can be used inside RLS policies)
-- ---------------------------------------------------------------------------
create or replace function public.my_profile()
returns public.profiles language sql stable security definer set search_path = public as $$
  select * from public.profiles where id = auth.uid();
$$;

create or replace function public.is_active()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'active');
$$;

create or replace function public.my_flat()
returns smallint language sql stable security definer set search_path = public as $$
  select flat_id from public.profiles where id = auth.uid() and status = 'active';
$$;

create or replace function public.my_role()
returns public.user_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and status = 'active';
$$;

-- Admins may use every admin section; board members and the treasurer only the
-- sections listed for them in admin_permissions.
create or replace function public.has_admin(p_section text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.status = 'active'
      and (p.role = 'admin'
           or (p.role in ('board', 'treasurer')
               and exists (select 1 from public.admin_permissions a
                           where a.user_id = p.id and a.section = p_section)))
  );
$$;

create or replace function public.is_board()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('board', 'treasurer', 'admin'), false);
$$;

create or replace function public.is_treasurer()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'treasurer', false);
$$;

create or replace function public.setting(p_key text)
returns jsonb language sql stable security definer set search_path = public as $$
  select value from public.app_settings where key = p_key;
$$;

-- Stockholm local time helpers
create or replace function public.local_today()
returns date language sql stable as $$
  select (now() at time zone 'Europe/Stockholm')::date;
$$;

create or replace function public.slot_start(p_date date, p_slot smallint)
returns timestamptz language sql stable security definer set search_path = public as $$
  select (p_date + start_time) at time zone 'Europe/Stockholm' from public.time_slots where id = p_slot;
$$;

create or replace function public.slot_end(p_date date, p_slot smallint)
returns timestamptz language sql stable security definer set search_path = public as $$
  select (p_date + end_time) at time zone 'Europe/Stockholm' from public.time_slots where id = p_slot;
$$;

create or replace function public.log_audit(p_action text, p_entity text default null, p_details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.audit_log (actor_id, action, entity, details) values (auth.uid(), p_action, p_entity, p_details);
$$;

-- ---------------------------------------------------------------------------
-- Notifications: create bell items and queue push / email per user preferences
-- ---------------------------------------------------------------------------
create or replace function public.enqueue_notification(
  p_users uuid[], p_kind text,
  p_title_en text, p_title_sv text, p_body_en text, p_body_sv text,
  p_url text, p_email boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_id uuid;
  v_cat boolean;
begin
  for r in
    select p.id, coalesce(np.push_enabled, true) as push_on, coalesce(np.email_enabled, true) as email_on,
           case p_kind
             when 'notice' then coalesce(np.notices, true)
             when 'meeting' then coalesce(np.meetings, true)
             when 'laundry' then coalesce(np.laundry, true)
             when 'reminder' then coalesce(np.laundry, true)
             when 'machine' then coalesce(np.laundry, true)
             when 'chat' then coalesce(np.chat, true)
             else true end as cat_on
    from public.profiles p
    left join public.notification_preferences np on np.user_id = p.id
    where p.id = any (p_users) and p.status = 'active'
  loop
    insert into public.notifications (user_id, kind, title_en, title_sv, body_en, body_sv, url)
    values (r.id, p_kind, p_title_en, p_title_sv, coalesce(p_body_en, ''), coalesce(p_body_sv, ''), coalesce(p_url, '/'))
    returning id into v_id;
    v_cat := r.cat_on;
    if v_cat and r.push_on then
      insert into public.notification_deliveries (notification_id, channel) values (v_id, 'push');
    end if;
    if v_cat and p_email and r.email_on then
      insert into public.notification_deliveries (notification_id, channel) values (v_id, 'email');
    end if;
  end loop;
end;
$$;

create or replace function public.active_user_ids()
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(id), '{}') from public.profiles where status = 'active';
$$;

create or replace function public.flat_user_ids(p_flats smallint[])
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(id), '{}') from public.profiles where status = 'active' and flat_id = any (p_flats);
$$;

create or replace function public.admin_user_ids(p_section text)
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct p.id), '{}') from public.profiles p
  left join public.admin_permissions a on a.user_id = p.id and a.section = p_section
  where p.status = 'active' and (p.role = 'admin' or (p.role in ('board', 'treasurer') and a.user_id is not null));
$$;

-- ---------------------------------------------------------------------------
-- Laundry
-- ---------------------------------------------------------------------------
create or replace function public.make_booking_code(p_date date)
returns text language plpgsql as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  s text := '';
begin
  for i in 1..4 loop
    s := s || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return 'TV-' || to_char(p_date, 'YYYYMMDD') || '-' || s;
end;
$$;

-- Availability for a date range. Residents see whether a slot is taken, never by whom.
create or replace function public.slot_availability(p_from date, p_to date)
returns table (day date, slot_id smallint, state text, booking_id uuid, booking_code text)
language sql stable security definer set search_path = public as $$
  with days as (
    select d::date as day from generate_series(p_from, least(p_to, p_from + 62), interval '1 day') d
  )
  select d.day, s.id,
    case
      when exists (select 1 from public.maintenance_blocks m where m.date = d.day and (m.slot_id is null or m.slot_id = s.id)) then 'closed'
      when b.flat_id = public.my_flat() then 'yours'
      when public.slot_end(d.day, s.id) <= now() then 'past'
      when b.id is not null then 'taken'
      else 'free'
    end,
    case when b.flat_id = public.my_flat() then b.id end,
    case when b.flat_id = public.my_flat() then b.code end
  from days d
  cross join public.time_slots s
  left join public.bookings b on b.date = d.day and b.slot_id = s.id and b.status in ('active', 'completed')
  where public.is_active()
  order by d.day, s.id;
$$;

create or replace function public.book_slot(p_date date, p_slot smallint)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare
  v_me public.profiles;
  v_rules jsonb := coalesce(public.setting('laundry'), '{}'::jsonb);
  v_days_ahead int := coalesce((v_rules ->> 'days_ahead')::int, 30);
  v_per_week int := coalesce((v_rules ->> 'per_week')::int, 3);
  v_week_start date := date_trunc('week', p_date)::date;
  v_row public.bookings;
  v_slot public.time_slots;
begin
  select * into v_me from public.profiles where id = auth.uid();
  if v_me.id is null or v_me.status <> 'active' or v_me.flat_id is null then
    raise exception 'ERR_NOT_ACTIVE';
  end if;
  select * into v_slot from public.time_slots where id = p_slot;
  if v_slot.id is null then raise exception 'ERR_BAD_SLOT'; end if;
  if coalesce((v_rules ->> 'open')::boolean, true) = false then raise exception 'ERR_CLOSED'; end if;
  if public.slot_start(p_date, p_slot) <= now() then raise exception 'ERR_PAST'; end if;
  if p_date > public.local_today() + v_days_ahead then raise exception 'ERR_TOO_FAR'; end if;
  if exists (select 1 from public.maintenance_blocks m where m.date = p_date and (m.slot_id is null or m.slot_id = p_slot)) then
    raise exception 'ERR_CLOSED';
  end if;
  if exists (select 1 from public.bookings where date = p_date and slot_id = p_slot and status in ('active', 'completed')) then
    raise exception 'ERR_TAKEN';
  end if;
  if exists (select 1 from public.bookings where flat_id = v_me.flat_id and date = p_date and status in ('active', 'completed')) then
    raise exception 'ERR_DAY_LIMIT';
  end if;
  if (select count(*) from public.bookings
      where flat_id = v_me.flat_id and status in ('active', 'completed', 'no_show')
        and date >= v_week_start and date < v_week_start + 7) >= v_per_week then
    raise exception 'ERR_WEEK_LIMIT';
  end if;

  begin
    insert into public.bookings (code, flat_id, user_id, date, slot_id)
    values (public.make_booking_code(p_date), v_me.flat_id, v_me.id, p_date, p_slot)
    returning * into v_row;
  exception when unique_violation then
    raise exception 'ERR_TAKEN';
  end;

  perform public.enqueue_notification(
    array[v_me.id], 'laundry',
    'Laundry time booked', 'Tvättid bokad',
    to_char(p_date, 'YYYY-MM-DD') || ' ' || to_char(v_slot.start_time, 'HH24:MI') || '–' || to_char(v_slot.end_time, 'HH24:MI') || ' · ' || v_row.code,
    to_char(p_date, 'YYYY-MM-DD') || ' ' || to_char(v_slot.start_time, 'HH24:MI') || '–' || to_char(v_slot.end_time, 'HH24:MI') || ' · ' || v_row.code,
    '/laundry/bookings', true);
  return v_row;
end;
$$;

create or replace function public.cancel_booking(p_booking uuid)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare
  v_row public.bookings;
  v_rules jsonb := coalesce(public.setting('laundry'), '{}'::jsonb);
  v_hours int := coalesce((v_rules ->> 'cancel_hours')::int, 2);
  v_admin boolean := public.has_admin('laundry');
begin
  select * into v_row from public.bookings where id = p_booking for update;
  if v_row.id is null or (v_row.flat_id is distinct from public.my_flat() and not v_admin) then
    raise exception 'ERR_NOT_FOUND';
  end if;
  if v_row.status <> 'active' then raise exception 'ERR_NOT_ACTIVE_BOOKING'; end if;
  if not v_admin and public.slot_start(v_row.date, v_row.slot_id) - make_interval(hours => v_hours) <= now() then
    raise exception 'ERR_TOO_LATE';
  end if;
  update public.bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid()
  where id = p_booking returning * into v_row;

  perform public.enqueue_notification(
    public.flat_user_ids(array[v_row.flat_id]), 'laundry',
    'Laundry booking cancelled', 'Tvättbokning avbokad',
    v_row.code || ' · ' || to_char(v_row.date, 'YYYY-MM-DD'), v_row.code || ' · ' || to_char(v_row.date, 'YYYY-MM-DD'),
    '/laundry/bookings', true);
  if v_admin and v_row.flat_id is distinct from public.my_flat() then
    perform public.log_audit('booking.cancel', 'bookings', jsonb_build_object('code', v_row.code));
  end if;
  return v_row;
end;
$$;

-- Check in to the flat's booking that is open now (10 minutes before start until the grace period ends).
create or replace function public.check_in()
returns public.bookings language plpgsql security definer set search_path = public as $$
declare
  v_row public.bookings;
  v_grace int := coalesce((public.setting('laundry') ->> 'grace_minutes')::int, 20);
  v_flat smallint := public.my_flat();
begin
  if v_flat is null then raise exception 'ERR_NOT_ACTIVE'; end if;
  select * into v_row from public.bookings
  where flat_id = v_flat and date = public.local_today() and status in ('active', 'completed')
    and public.slot_end(date, slot_id) > now()
  order by slot_id limit 1;
  if v_row.id is null then raise exception 'ERR_NO_BOOKING'; end if;
  if v_row.checked_in_at is not null then return v_row; end if;
  if now() < public.slot_start(v_row.date, v_row.slot_id) - interval '10 minutes' then raise exception 'ERR_TOO_EARLY'; end if;
  if now() > public.slot_start(v_row.date, v_row.slot_id) + make_interval(mins => v_grace) then raise exception 'ERR_TOO_LATE'; end if;
  update public.bookings set checked_in_at = now() where id = v_row.id returning * into v_row;
  return v_row;
end;
$$;

-- Close the laundry room for a slot or a whole day. Affected bookings are cancelled and their flats told.
create or replace function public.block_room(p_date date, p_slot smallint, p_reason text)
returns public.maintenance_blocks language plpgsql security definer set search_path = public as $$
declare
  v_block public.maintenance_blocks;
  r record;
begin
  if not public.has_admin('laundry') then raise exception 'ERR_FORBIDDEN'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'ERR_REASON_REQUIRED'; end if;
  insert into public.maintenance_blocks (date, slot_id, reason, created_by)
  values (p_date, p_slot, p_reason, auth.uid()) returning * into v_block;

  for r in
    update public.bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid()
    where date = p_date and status = 'active' and (p_slot is null or slot_id = p_slot)
    returning *
  loop
    perform public.enqueue_notification(
      public.flat_user_ids(array[r.flat_id]), 'laundry',
      'Your laundry time was cancelled', 'Din tvättid har avbokats',
      'The laundry room is closed ' || to_char(p_date, 'YYYY-MM-DD') || ': ' || p_reason || '. Please book a new time.',
      'Tvättstugan är stängd ' || to_char(p_date, 'YYYY-MM-DD') || ': ' || p_reason || '. Boka gärna en ny tid.',
      '/laundry/book', true);
  end loop;

  perform public.log_audit('laundry.block', 'maintenance_blocks',
    jsonb_build_object('date', p_date, 'slot', p_slot, 'reason', p_reason));
  return v_block;
end;
$$;

create or replace function public.set_resident_status(p_user uuid, p_status public.account_status)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare
  v_row public.profiles;
begin
  if not public.has_admin('residents') then raise exception 'ERR_FORBIDDEN'; end if;
  if p_user = auth.uid() then raise exception 'ERR_SELF'; end if;
  update public.profiles set
    status = p_status,
    approved_at = case when p_status = 'active' then coalesce(approved_at, now()) else approved_at end,
    deactivated_at = case when p_status = 'inactive' then now() else null end
  where id = p_user returning * into v_row;
  if v_row.id is null then raise exception 'ERR_NOT_FOUND'; end if;
  if p_status = 'inactive' then
    delete from public.push_subscriptions where user_id = p_user;
    update public.bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid()
    where user_id = p_user and status = 'active'
      and not exists (select 1 from public.profiles o where o.flat_id = v_row.flat_id and o.status = 'active' and o.id <> p_user);
  end if;
  if p_status = 'active' then
    perform public.enqueue_notification(array[p_user], 'account',
      'Your account is approved', 'Ditt konto är godkänt',
      'Welcome to Resident Hub!', 'Välkommen till Resident Hub!', '/', true);
  end if;
  perform public.log_audit('resident.' || p_status::text, 'profiles',
    jsonb_build_object('name', v_row.full_name, 'flat', v_row.flat_id));
  return v_row;
end;
$$;

-- Scheduled job (every 5 minutes): release no-shows, complete finished bookings, queue reminders.
create or replace function public.run_laundry_jobs()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_grace int := coalesce((public.setting('laundry') ->> 'grace_minutes')::int, 20);
  v_released int;
  v_completed int;
  v_reminders int := 0;
  r record;
begin
  with x as (
    update public.bookings set status = 'no_show'
    where status = 'active' and checked_in_at is null
      and public.slot_start(date, slot_id) + make_interval(mins => v_grace) < now()
    returning *
  ) select count(*) into v_released from x;

  with x as (
    update public.bookings set status = 'completed'
    where status = 'active' and checked_in_at is not null and public.slot_end(date, slot_id) < now()
    returning *
  ) select count(*) into v_completed from x;

  -- One reminder per booking, timed by the preference of the resident who booked it.
  for r in
    select b.id, b.user_id, s.start_time, s.end_time
    from public.bookings b
    join public.time_slots s on s.id = b.slot_id
    join public.notification_preferences np on np.user_id = b.user_id and np.reminder_minutes > 0
    where b.status = 'active'
      and b.date between public.local_today() and public.local_today() + 1
      and public.slot_start(b.date, b.slot_id) > now()
      and public.slot_start(b.date, b.slot_id) - make_interval(mins => np.reminder_minutes) <= now()
      and not exists (select 1 from public.booking_reminders br where br.booking_id = b.id)
  loop
    insert into public.booking_reminders (booking_id) values (r.id) on conflict do nothing;
    if found then
      perform public.enqueue_notification(array[r.user_id], 'reminder',
        'Your laundry time starts soon', 'Din tvättid börjar snart',
        to_char(r.start_time, 'HH24:MI') || '–' || to_char(r.end_time, 'HH24:MI') || ' · Check in at the laundry room within ' || v_grace || ' minutes.',
        to_char(r.start_time, 'HH24:MI') || '–' || to_char(r.end_time, 'HH24:MI') || ' · Checka in i tvättstugan inom ' || v_grace || ' minuter.',
        '/laundry/check-in');
      v_reminders := v_reminders + 1;
    end if;
  end loop;

  insert into public.app_settings (key, value, updated_at)
  values ('last_job_run', to_jsonb(now()), now())
  on conflict (key) do update set value = excluded.value, updated_at = now();

  return jsonb_build_object('released', v_released, 'completed', v_completed, 'reminders', v_reminders);
end;
$$;

-- Resident directory: name and flat of active residents who chose to be listed.
create or replace function public.resident_directory()
returns table (full_name text, flat_id smallint)
language sql stable security definer set search_path = public as $$
  select full_name, flat_id from public.profiles
  where status = 'active' and show_in_directory and flat_id is not null and public.is_active()
  order by flat_id, full_name;
$$;

-- Monthly fee for the caller's own flat (amount only; never payment status).
create or replace function public.my_fee()
returns table (flat_id smallint, area_sqm numeric, sek_per_sqm numeric, monthly_sek numeric, payment_ref text, valid_from date)
language sql stable security definer set search_path = public as $$
  select f.id, f.area_sqm, r.sek_per_sqm, round(f.area_sqm * r.sek_per_sqm), f.payment_ref, r.valid_from
  from public.flats f
  cross join lateral (
    select * from public.fee_rates where valid_from <= public.local_today() order by valid_from desc limit 1
  ) r
  where f.id = public.my_flat();
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- New sign-up → pending profile + default preferences.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_flat smallint;
begin
  begin
    v_flat := nullif(new.raw_user_meta_data ->> 'flat_id', '')::smallint;
  exception when others then v_flat := null;
  end;
  if v_flat is not null and not exists (select 1 from public.flats where id = v_flat) then v_flat := null; end if;
  insert into public.profiles (id, full_name, email, flat_id, language)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), coalesce(new.email, ''), v_flat,
          case when new.raw_user_meta_data ->> 'language' = 'en' then 'en' else 'sv' end);
  insert into public.notification_preferences (user_id) values (new.id);
  perform public.enqueue_notification(public.admin_user_ids('residents'), 'admin',
    'New resident waiting for approval', 'Ny boende väntar på godkännande',
    coalesce(new.raw_user_meta_data ->> 'full_name', '') || ' · ' || coalesce(v_flat::text, '?'),
    coalesce(new.raw_user_meta_data ->> 'full_name', '') || ' · ' || coalesce(v_flat::text, '?'),
    '/admin/residents');
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Residents may not change their own role, status or flat.
create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if; -- service role / SQL editor
  if (new.role is distinct from old.role or new.status is distinct from old.status or new.flat_id is distinct from old.flat_id)
     and not public.has_admin('residents') then
    raise exception 'ERR_PROTECTED_FIELD';
  end if;
  if new.role is distinct from old.role and not public.has_admin('system') then
    raise exception 'ERR_PROTECTED_FIELD';
  end if;
  return new;
end;
$$;
create trigger profiles_protect before update on public.profiles
for each row execute function public.protect_profile_fields();

-- New notice → bell + push for everyone; email for important notices.
create or replace function public.on_notice_published()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.enqueue_notification(public.active_user_ids(), 'notice',
    case when new.important then 'Important notice' else 'New notice' end,
    case when new.important then 'Viktigt anslag' else 'Nytt anslag' end,
    new.title, new.title, '/community', new.important);
  return new;
end;
$$;
create trigger notices_notify after insert on public.notices
for each row execute function public.on_notice_published();

create or replace function public.on_meeting_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.enqueue_notification(public.active_user_ids(), 'meeting',
    'New meeting: ' || new.title, 'Nytt möte: ' || new.title,
    to_char(new.starts_at at time zone 'Europe/Stockholm', 'YYYY-MM-DD HH24:MI') || ' · ' || new.location,
    to_char(new.starts_at at time zone 'Europe/Stockholm', 'YYYY-MM-DD HH24:MI') || ' · ' || new.location,
    '/community/meetings');
  return new;
end;
$$;
create trigger meetings_notify after insert on public.meetings
for each row execute function public.on_meeting_created();

create or replace function public.on_meeting_changed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.starts_at is distinct from old.starts_at or new.location is distinct from old.location then
    perform public.enqueue_notification(public.active_user_ids(), 'meeting',
      'Meeting changed: ' || new.title, 'Mötet har ändrats: ' || new.title,
      to_char(new.starts_at at time zone 'Europe/Stockholm', 'YYYY-MM-DD HH24:MI') || ' · ' || new.location,
      to_char(new.starts_at at time zone 'Europe/Stockholm', 'YYYY-MM-DD HH24:MI') || ' · ' || new.location,
      '/community/meetings');
  end if;
  return new;
end;
$$;
create trigger meetings_changed after update on public.meetings
for each row execute function public.on_meeting_changed();

-- New chat message → tell the other flats in the conversation (and the board when included).
create or replace function public.on_chat_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_room public.chat_rooms;
  v_users uuid[];
  v_from text;
begin
  update public.chat_rooms set last_message_at = new.created_at, status = 'open' where id = new.room_id returning * into v_room;
  v_users := array(
    select p.id from public.profiles p
    where p.status = 'active' and p.id is distinct from new.sender_id
      and (p.flat_id = any (v_room.flat_ids) and p.flat_id is distinct from new.sender_flat
           or (v_room.includes_board and p.role in ('board', 'treasurer', 'admin') and new.sender_flat is not null)));
  v_from := coalesce('Flat ' || new.sender_flat::text, 'The board');
  perform public.enqueue_notification(v_users, 'chat',
    v_from, coalesce('Lägenhet ' || new.sender_flat::text, 'Styrelsen'),
    left(new.body, 140), left(new.body, 140), '/messages/' || new.room_id::text);
  return new;
end;
$$;
create trigger chat_messages_notify after insert on public.chat_messages
for each row execute function public.on_chat_message();

-- Machine fault report → machine marked out of order, admins told.
create or replace function public.on_machine_report()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_name text;
begin
  update public.laundry_machines set status = 'out_of_order', note = left(new.description, 200), updated_at = now()
  where id = new.machine_id returning name into v_name;
  perform public.enqueue_notification(public.admin_user_ids('machines'), 'machine',
    'Machine reported: ' || v_name, 'Felanmälan: ' || v_name,
    coalesce('Flat ' || new.flat_id::text || ': ', '') || left(new.description, 140),
    coalesce('Lägenhet ' || new.flat_id::text || ': ', '') || left(new.description, 140),
    '/admin/machines');
  return new;
end;
$$;
create trigger machine_reports_notify after insert on public.machine_reports
for each row execute function public.on_machine_report();

-- Every change made in an admin table is written to the audit log.
create or replace function public.audit_admin_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_row jsonb := to_jsonb(coalesce(new, old));
  v_label text := coalesce(v_row ->> 'title', v_row ->> 'name', v_row ->> 'key', v_row ->> 'slug', v_row ->> 'section', v_row ->> 'valid_from', v_row ->> 'id');
begin
  if auth.uid() is null then return coalesce(new, old); end if;
  insert into public.audit_log (actor_id, action, entity, details)
  values (auth.uid(), TG_TABLE_NAME || '.' || lower(TG_OP), TG_TABLE_NAME,
          jsonb_build_object('label', v_label) ||
          case when TG_TABLE_NAME = 'payment_records' then jsonb_build_object('flat', v_row ->> 'flat_id') else '{}'::jsonb end);
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['notices', 'meetings', 'meeting_minutes', 'laundry_machines', 'board_members',
                           'contacts', 'fee_rates', 'payment_records', 'info_pages', 'app_settings', 'admin_permissions']
  loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_admin_change()',
                   t || '_audit', t);
  end loop;
end $$;
