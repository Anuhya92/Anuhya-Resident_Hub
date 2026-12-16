-- Resident Hub – building chat room.
-- One public room that every active member of the building can read and write in.
-- Messages still show flat numbers only. Only admins (has_admin('messages')) can pin messages.

alter table public.chat_rooms add column is_public boolean not null default false;
alter table public.chat_messages
  add column pinned    boolean not null default false,
  add column pinned_at timestamptz,
  add column pinned_by uuid references public.profiles (id) on delete set null;

-- At most one public room.
create unique index chat_rooms_one_public on public.chat_rooms (is_public) where is_public;
create index chat_messages_pinned_idx on public.chat_messages (room_id) where pinned;

-- flat_ids is required by the table but ignored for the public room: every active member can see it.
insert into public.chat_rooms (id, topic, subject, flat_ids, is_public)
values ('00000000-0000-0000-0000-00000000c0de', 'other', 'Lindgården', array[0]::smallint[], true);

-- Every active member can see the public room; private rooms work as before.
create or replace function public.can_see_room(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.chat_rooms r
    where r.id = p_room and public.is_active()
      and (r.is_public
           or public.my_flat() = any (r.flat_ids)
           or (r.includes_board and public.is_board())
           or public.has_admin('messages')));
$$;
grant execute on function public.can_see_room(uuid) to authenticated;

-- Nobody but the migration creates a public room, and only admins change it.
drop policy rooms_insert on public.chat_rooms;
create policy rooms_insert on public.chat_rooms for insert to authenticated
  with check (public.is_active() and created_by = auth.uid() and public.my_flat() = any (flat_ids) and not is_public);
drop policy rooms_update on public.chat_rooms;
create policy rooms_update on public.chat_rooms for update to authenticated
  using (public.can_see_room(id) and (not is_public or public.has_admin('messages')))
  with check (public.can_see_room(id) and (not is_public or public.has_admin('messages')));

-- A new message is never pinned: pinning goes through pin_message() only.
drop policy messages_insert on public.chat_messages;
create policy messages_insert on public.chat_messages for insert to authenticated
  with check (
    sender_id = auth.uid() and public.can_see_room(room_id) and hidden = false
    and pinned = false and pinned_at is null and pinned_by is null
    and (sender_flat = public.my_flat()
         or (sender_flat is null and public.is_board()
             and exists (select 1 from public.chat_rooms r where r.id = room_id and r.includes_board))));

-- Pin or unpin a message in the building room. Admins only.
create or replace function public.pin_message(p_id uuid, p_pinned boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_room public.chat_rooms;
begin
  if not public.has_admin('messages') then raise exception 'ERR_FORBIDDEN'; end if;
  select r.* into v_room from public.chat_rooms r join public.chat_messages m on m.room_id = r.id where m.id = p_id and not m.hidden;
  if not found or not v_room.is_public then raise exception 'ERR_NOT_FOUND'; end if;
  update public.chat_messages
     set pinned = p_pinned,
         pinned_at = case when p_pinned then now() end,
         pinned_by = case when p_pinned then auth.uid() end
   where id = p_id;
  insert into public.audit_log (actor_id, action, entity, details)
  values (auth.uid(), case when p_pinned then 'chat.pin' else 'chat.unpin' end, 'chat_messages', jsonb_build_object('id', p_id));
end;
$$;
grant execute on function public.pin_message(uuid, boolean) to authenticated;

-- The public room does not notify all 28 flats on every message.
create or replace function public.on_chat_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_room public.chat_rooms;
  v_users uuid[];
  v_from text;
begin
  update public.chat_rooms set last_message_at = new.created_at, status = 'open' where id = new.room_id returning * into v_room;
  if v_room.is_public then return new; end if;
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
