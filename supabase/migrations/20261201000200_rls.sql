-- Resident Hub – row-level security.
-- RLS is on for every table. Residents read their own flat's private data and
-- published building information. Admins reach only the sections their role gives them.
-- Payment records are readable only by the treasurer.

do $$
declare t text;
begin
  foreach t in array array[
    'flats', 'profiles', 'admin_permissions', 'time_slots', 'app_settings', 'bookings',
    'maintenance_blocks', 'laundry_machines', 'machine_reports', 'notices', 'meetings',
    'meeting_rsvps', 'meeting_minutes', 'chat_rooms', 'chat_messages', 'board_members',
    'contacts', 'fee_rates', 'payment_records', 'info_pages', 'notifications',
    'notification_preferences', 'push_subscriptions', 'notification_deliveries',
    'booking_reminders', 'audit_log']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Functions: residents call them through the API as "authenticated".
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
-- Internal functions are not callable from the app.
revoke execute on function public.enqueue_notification(uuid[], text, text, text, text, text, text, boolean) from authenticated;
revoke execute on function public.run_laundry_jobs() from authenticated;
revoke execute on function public.handle_new_user() from authenticated;

-- flats ---------------------------------------------------------------------
create policy flats_read on public.flats for select to authenticated using (true);

-- profiles ------------------------------------------------------------------
create policy profiles_read_own on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_admin('residents'));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid() or public.has_admin('residents'))
  with check (id = auth.uid() or public.has_admin('residents'));

-- admin_permissions ---------------------------------------------------------
create policy admin_permissions_read on public.admin_permissions for select to authenticated
  using (user_id = auth.uid() or public.has_admin('system'));
create policy admin_permissions_write on public.admin_permissions for all to authenticated
  using (public.has_admin('system')) with check (public.has_admin('system'));

-- time_slots / app_settings ---------------------------------------------------
create policy time_slots_read on public.time_slots for select to authenticated using (true);
create policy app_settings_read on public.app_settings for select to authenticated using (public.is_active());
create policy app_settings_write on public.app_settings for all to authenticated
  using (public.has_admin('system') or (key = 'laundry' and public.has_admin('laundry')) or (key = 'fees' and public.has_admin('fees')))
  with check (public.has_admin('system') or (key = 'laundry' and public.has_admin('laundry')) or (key = 'fees' and public.has_admin('fees')));

-- bookings: written only through book_slot / cancel_booking / check_in ---------
create policy bookings_read on public.bookings for select to authenticated
  using ((flat_id = public.my_flat()) or public.has_admin('laundry'));

-- maintenance_blocks ----------------------------------------------------------
create policy maintenance_read on public.maintenance_blocks for select to authenticated using (public.is_active());
create policy maintenance_delete on public.maintenance_blocks for delete to authenticated using (public.has_admin('laundry'));

-- laundry_machines ------------------------------------------------------------
create policy machines_read on public.laundry_machines for select to authenticated using (public.is_active());
create policy machines_write on public.laundry_machines for all to authenticated
  using (public.has_admin('machines')) with check (public.has_admin('machines'));

-- machine_reports -------------------------------------------------------------
create policy reports_read on public.machine_reports for select to authenticated
  using (flat_id = public.my_flat() or public.has_admin('machines'));
create policy reports_insert on public.machine_reports for insert to authenticated
  with check (public.is_active() and user_id = auth.uid() and flat_id = public.my_flat());
create policy reports_update on public.machine_reports for update to authenticated
  using (public.has_admin('machines')) with check (public.has_admin('machines'));

-- notices / meetings / minutes ------------------------------------------------
create policy notices_read on public.notices for select to authenticated
  using (public.is_active() and (expires_on is null or expires_on >= public.local_today() or public.has_admin('community')));
create policy notices_write on public.notices for all to authenticated
  using (public.has_admin('community')) with check (public.has_admin('community'));

create policy meetings_read on public.meetings for select to authenticated using (public.is_active());
create policy meetings_write on public.meetings for all to authenticated
  using (public.has_admin('community')) with check (public.has_admin('community'));

create policy minutes_read on public.meeting_minutes for select to authenticated using (public.is_active());
create policy minutes_write on public.meeting_minutes for all to authenticated
  using (public.has_admin('community')) with check (public.has_admin('community'));

-- meeting_rsvps: one answer per flat ------------------------------------------
create policy rsvps_read on public.meeting_rsvps for select to authenticated
  using (flat_id = public.my_flat() or public.has_admin('community'));
create policy rsvps_insert on public.meeting_rsvps for insert to authenticated
  with check (flat_id = public.my_flat() and user_id = auth.uid());
create policy rsvps_update on public.meeting_rsvps for update to authenticated
  using (flat_id = public.my_flat()) with check (flat_id = public.my_flat() and user_id = auth.uid());

-- chat ------------------------------------------------------------------------
create or replace function public.can_see_room(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.chat_rooms r
    where r.id = p_room and public.is_active()
      and (public.my_flat() = any (r.flat_ids) or (r.includes_board and public.is_board()) or public.has_admin('messages')));
$$;
grant execute on function public.can_see_room(uuid) to authenticated;

create policy rooms_read on public.chat_rooms for select to authenticated using (public.can_see_room(id));
create policy rooms_insert on public.chat_rooms for insert to authenticated
  with check (public.is_active() and created_by = auth.uid() and public.my_flat() = any (flat_ids));
create policy rooms_update on public.chat_rooms for update to authenticated
  using (public.can_see_room(id)) with check (public.can_see_room(id));

create policy messages_read on public.chat_messages for select to authenticated using (public.can_see_room(room_id));
create policy messages_insert on public.chat_messages for insert to authenticated
  with check (
    sender_id = auth.uid() and public.can_see_room(room_id) and hidden = false
    and (sender_flat = public.my_flat()
         or (sender_flat is null and public.is_board()
             and exists (select 1 from public.chat_rooms r where r.id = room_id and r.includes_board))));
create policy messages_moderate on public.chat_messages for update to authenticated
  using (public.has_admin('messages')) with check (public.has_admin('messages'));

-- board_members / contacts ----------------------------------------------------
create policy board_read on public.board_members for select to authenticated using (public.is_active());
create policy board_write on public.board_members for all to authenticated
  using (public.has_admin('contacts')) with check (public.has_admin('contacts'));
create policy contacts_read on public.contacts for select to authenticated using (public.is_active());
create policy contacts_write on public.contacts for all to authenticated
  using (public.has_admin('contacts')) with check (public.has_admin('contacts'));

-- fees ------------------------------------------------------------------------
create policy fee_rates_read on public.fee_rates for select to authenticated using (public.is_active());
create policy fee_rates_write on public.fee_rates for all to authenticated
  using (public.has_admin('fees')) with check (public.has_admin('fees'));

-- Payment records: the treasurer only. Not even admins or other board members.
create policy payments_treasurer on public.payment_records for all to authenticated
  using (public.is_treasurer()) with check (public.is_treasurer());

-- info_pages ------------------------------------------------------------------
create policy info_read on public.info_pages for select to authenticated using (public.is_active() or kind = 'privacy');
create policy info_write on public.info_pages for all to authenticated
  using (public.has_admin('system')) with check (public.has_admin('system'));

-- notifications ---------------------------------------------------------------
create policy notifications_own on public.notifications for select to authenticated
  using (user_id = auth.uid() or public.has_admin('notifications'));
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete_own on public.notifications for delete to authenticated
  using (user_id = auth.uid());

create policy prefs_own on public.notification_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy push_own on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy deliveries_admin on public.notification_deliveries for select to authenticated
  using (public.has_admin('notifications'));
create policy deliveries_retry on public.notification_deliveries for update to authenticated
  using (public.has_admin('notifications')) with check (public.has_admin('notifications'));

-- booking_reminders: server only (no policies → no access for app users).

-- audit_log -------------------------------------------------------------------
create policy audit_read on public.audit_log for select to authenticated using (public.has_admin('system'));

-- Realtime for chat and the notification bell -----------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.chat_messages, public.notifications;
  end if;
end $$;
