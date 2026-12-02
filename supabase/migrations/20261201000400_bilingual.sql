-- Resident Hub – Swedish text for notices, meetings and minutes.
-- The existing columns hold the default text; the *_sv columns are the optional Swedish version.
-- Residents see the text in their app language and fall back to the default text.

alter table public.notices         add column if not exists title_sv text, add column if not exists body_sv text;
alter table public.meetings        add column if not exists title_sv text, add column if not exists agenda_sv text;
alter table public.meeting_minutes add column if not exists title_sv text, add column if not exists summary_sv text;

-- Notifications use the Swedish title when there is one.
create or replace function public.on_notice_published()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.enqueue_notification(public.active_user_ids(), 'notice',
    case when new.important then 'Important notice' else 'New notice' end,
    case when new.important then 'Viktigt anslag' else 'Nytt anslag' end,
    new.title, coalesce(nullif(new.title_sv, ''), new.title), '/community', new.important);
  return new;
end;
$$;

create or replace function public.on_meeting_created()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_when text := to_char(new.starts_at at time zone 'Europe/Stockholm', 'YYYY-MM-DD HH24:MI') || ' · ' || new.location;
begin
  perform public.enqueue_notification(public.active_user_ids(), 'meeting',
    'New meeting: ' || new.title, 'Nytt möte: ' || coalesce(nullif(new.title_sv, ''), new.title),
    v_when, v_when, '/community/meetings');
  return new;
end;
$$;

create or replace function public.on_meeting_changed()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_when text := to_char(new.starts_at at time zone 'Europe/Stockholm', 'YYYY-MM-DD HH24:MI') || ' · ' || new.location;
begin
  if new.starts_at is distinct from old.starts_at or new.location is distinct from old.location then
    perform public.enqueue_notification(public.active_user_ids(), 'meeting',
      'Meeting changed: ' || new.title, 'Mötet har ändrats: ' || coalesce(nullif(new.title_sv, ''), new.title),
      v_when, v_when, '/community/meetings');
  end if;
  return new;
end;
$$;
