-- Chat room: edit and delete own messages, and message notifications for residents.

alter table public.notification_preferences add column if not exists chat_public boolean not null default true;
alter table public.chat_messages
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_at timestamptz;

-- A deleted message has an empty body, so the old length check is relaxed for those rows.
do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.chat_messages'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%char_length%'
  loop
    execute format('alter table public.chat_messages drop constraint %I', c);
  end loop;
end $$;
alter table public.chat_messages
  add constraint chat_messages_body_check check (deleted_at is not null or char_length(body) between 1 and 2000);

-- Edit: only the sender, only for 15 minutes, never a deleted or hidden message.
create or replace function public.edit_message(p_id uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare v_body text := btrim(coalesce(p_body, '')); v_msg public.chat_messages;
begin
  if v_body = '' then raise exception 'ERR_MESSAGE'; end if;
  if char_length(v_body) > 2000 then raise exception 'ERR_TOO_LONG'; end if;
  select * into v_msg from public.chat_messages
   where id = p_id and sender_id = auth.uid() and deleted_at is null and not hidden;
  if not found then raise exception 'ERR_NOT_FOUND'; end if;
  if now() - v_msg.created_at > interval '15 minutes' then raise exception 'ERR_EDIT_EXPIRED'; end if;
  update public.chat_messages set body = v_body, edited_at = now() where id = p_id;
end;
$$;
grant execute on function public.edit_message(uuid, text) to authenticated;

-- Delete: the sender at any time, or an admin with the messages permission (logged).
create or replace function public.delete_message(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_msg public.chat_messages;
begin
  select * into v_msg from public.chat_messages where id = p_id and deleted_at is null;
  if not found then raise exception 'ERR_NOT_FOUND'; end if;
  if v_msg.sender_id is distinct from auth.uid() then
    if not public.has_admin('messages') then raise exception 'ERR_FORBIDDEN'; end if;
    insert into public.audit_log (actor_id, action, entity, details)
    values (auth.uid(), 'chat.delete', 'chat_messages', jsonb_build_object('id', p_id));
  end if;
  update public.chat_messages
     set deleted_at = now(), body = '', pinned = false, pinned_at = null, pinned_by = null
   where id = p_id;
end;
$$;
grant execute on function public.delete_message(uuid) to authenticated;

-- Residents can choose separately whether public channel messages notify them.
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
             when 'chat' then case when p_url like '/messages?c=%' then coalesce(np.chat_public, true) else coalesce(np.chat, true) end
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

-- New message: direct messages notify the other flat (or the board). A public channel notifies every
-- active resident, but only once until they have read it (no flood of 28 flats x every message).
create or replace function public.on_chat_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_room public.chat_rooms;
  v_users uuid[];
  v_from text;
  v_url text;
  v_label text;
begin
  update public.chat_rooms set last_message_at = new.created_at, status = 'open' where id = new.room_id returning * into v_room;
  v_from := coalesce('Flat ' || new.sender_flat::text, 'The board');
  if v_room.is_public then
    v_url := '/messages?c=' || v_room.channel;
    v_label := replace(v_room.channel, '-', ' ');
    v_users := array(
      select p.id from public.profiles p
      where p.status = 'active' and p.id is distinct from new.sender_id
        and not exists (select 1 from public.notifications n where n.user_id = p.id and n.url = v_url and n.read_at is null));
    perform public.enqueue_notification(v_users, 'chat',
      'Chat room · ' || v_label, 'Chattrum · ' || v_label,
      v_from || ': ' || left(new.body, 120), coalesce('Lägenhet ' || new.sender_flat::text, 'Styrelsen') || ': ' || left(new.body, 120), v_url);
    return new;
  end if;
  v_users := array(
    select p.id from public.profiles p
    where p.status = 'active' and p.id is distinct from new.sender_id
      and (p.flat_id = any (v_room.flat_ids) and p.flat_id is distinct from new.sender_flat
           or (v_room.includes_board and p.role in ('board', 'treasurer', 'admin') and new.sender_flat is not null)));
  perform public.enqueue_notification(v_users, 'chat',
    v_from, coalesce('Lägenhet ' || new.sender_flat::text, 'Styrelsen'),
    left(new.body, 140), left(new.body, 140), '/messages?dm=' || new.room_id::text);
  return new;
end;
$$;
