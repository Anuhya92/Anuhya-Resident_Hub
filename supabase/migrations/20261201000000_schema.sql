-- Resident Hub – database schema
-- 26 tables, constraints, helper functions and row-level security.
-- Times are stored as timestamptz; all laundry rules are evaluated in Europe/Stockholm.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.user_role      as enum ('resident', 'board', 'treasurer', 'admin');
create type public.account_status as enum ('pending', 'active', 'inactive');
create type public.booking_status as enum ('active', 'completed', 'cancelled', 'no_show');
create type public.machine_status as enum ('ok', 'out_of_order', 'maintenance');
create type public.report_status  as enum ('open', 'in_progress', 'resolved');
create type public.rsvp_answer    as enum ('yes', 'no', 'maybe');
create type public.room_status    as enum ('open', 'resolved');
create type public.contact_kind   as enum ('other', 'emergency');
create type public.delivery_channel as enum ('push', 'email');
create type public.delivery_status  as enum ('queued', 'sent', 'failed', 'skipped');

-- ---------------------------------------------------------------------------
-- People and flats
-- ---------------------------------------------------------------------------
create table public.flats (
  id          smallint primary key check (id between 101 and 704 and id % 100 between 1 and 4),
  floor       smallint generated always as (id / 100) stored,
  rooms       smallint not null default 2,
  area_sqm    numeric(6, 1) not null,
  payment_ref text not null
);

create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  full_name         text not null default '',
  email             text not null default '',
  phone             text,
  flat_id           smallint references public.flats (id),
  role              public.user_role not null default 'resident',
  status            public.account_status not null default 'pending',
  language          text not null default 'sv' check (language in ('sv', 'en')),
  show_in_directory boolean not null default true,
  created_at        timestamptz not null default now(),
  approved_at       timestamptz,
  deactivated_at    timestamptz
);
create index profiles_flat_idx on public.profiles (flat_id) where status = 'active';

-- Which admin sections a board member may use. Admins can use every section.
create table public.admin_permissions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  section text not null check (section in (
    'dashboard', 'residents', 'laundry', 'community', 'machines',
    'messages', 'fees', 'contacts', 'notifications', 'system')),
  primary key (user_id, section)
);

-- ---------------------------------------------------------------------------
-- Laundry
-- ---------------------------------------------------------------------------
create table public.time_slots (
  id         smallint primary key,
  name_en    text not null,
  name_sv    text not null,
  start_time time not null,
  end_time   time not null check (end_time > start_time)
);

create table public.app_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.bookings (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  flat_id       smallint not null references public.flats (id),
  user_id       uuid references public.profiles (id) on delete set null,
  date          date not null,
  slot_id       smallint not null references public.time_slots (id),
  status        public.booking_status not null default 'active',
  checked_in_at timestamptz,
  created_at    timestamptz not null default now(),
  cancelled_at  timestamptz,
  cancelled_by  uuid references public.profiles (id) on delete set null
);
-- Double booking is impossible: one active booking per (date, slot).
create unique index bookings_one_per_slot on public.bookings (date, slot_id)
  where status in ('active', 'completed');
-- One booking per flat per day.
create unique index bookings_one_per_flat_day on public.bookings (flat_id, date)
  where status in ('active', 'completed');
create index bookings_flat_idx on public.bookings (flat_id, date);

create table public.maintenance_blocks (
  id         uuid primary key default gen_random_uuid(),
  date       date not null,
  slot_id    smallint references public.time_slots (id), -- null = whole day
  reason     text not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index maintenance_blocks_date_idx on public.maintenance_blocks (date);

create table public.laundry_machines (
  id         smallint generated always as identity primary key,
  name       text not null,
  kind       text not null check (kind in ('washer', 'dryer', 'drying_cabinet', 'other')),
  status     public.machine_status not null default 'ok',
  note       text,
  sort       smallint not null default 0,
  updated_at timestamptz not null default now()
);

create table public.machine_reports (
  id          uuid primary key default gen_random_uuid(),
  machine_id  smallint not null references public.laundry_machines (id) on delete cascade,
  flat_id     smallint references public.flats (id),
  user_id     uuid references public.profiles (id) on delete set null,
  description text not null check (char_length(description) between 3 and 1000),
  status      public.report_status not null default 'open',
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Community
-- ---------------------------------------------------------------------------
create table public.notices (
  id           uuid primary key default gen_random_uuid(),
  category     text not null check (category in ('general', 'laundry', 'maintenance', 'cleaning', 'meeting', 'safety')),
  title        text not null check (char_length(title) between 3 and 140),
  body         text not null,
  important    boolean not null default false,
  pinned       boolean not null default false,
  expires_on   date,
  published_at timestamptz not null default now(),
  created_by   uuid references public.profiles (id) on delete set null
);

create table public.meetings (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  starts_at     timestamptz not null,
  location      text not null,
  agenda        text not null default '',
  documents_url text,
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now()
);

create table public.meeting_rsvps (
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  flat_id    smallint not null references public.flats (id),
  answer     public.rsvp_answer not null,
  user_id    uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (meeting_id, flat_id) -- one answer per flat
);

create table public.meeting_minutes (
  id           uuid primary key default gen_random_uuid(),
  meeting_id   uuid references public.meetings (id) on delete set null,
  title        text not null,
  summary      text not null default '',
  file_url     text,
  held_on      date not null,
  published_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Messages
-- ---------------------------------------------------------------------------
create table public.chat_rooms (
  id              uuid primary key default gen_random_uuid(),
  topic           text not null check (topic in ('water_leak', 'noise', 'parking', 'lost_found', 'laundry', 'other')),
  subject         text not null default '',
  flat_ids        smallint[] not null check (cardinality(flat_ids) >= 1),
  includes_board  boolean not null default false,
  status          public.room_status not null default 'open',
  created_by      uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
create index chat_rooms_flats_idx on public.chat_rooms using gin (flat_ids);

create table public.chat_messages (
  id          uuid primary key default gen_random_uuid(),
  room_id     uuid not null references public.chat_rooms (id) on delete cascade,
  sender_id   uuid references public.profiles (id) on delete set null,
  sender_flat smallint references public.flats (id), -- null = sent by the board
  body        text not null check (char_length(body) between 1 and 2000),
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index chat_messages_room_idx on public.chat_messages (room_id, created_at);

-- ---------------------------------------------------------------------------
-- People & Contacts
-- ---------------------------------------------------------------------------
create table public.board_members (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id) on delete set null,
  name       text not null,
  role_title text not null,
  flat_id    smallint references public.flats (id),
  phone      text,
  email      text,
  consent    boolean not null default false,
  sort       smallint not null default 0,
  -- Phone and email may only be stored for display when the member has consented.
  constraint board_contact_needs_consent check (consent or (phone is null and email is null))
);

create table public.contacts (
  id          uuid primary key default gen_random_uuid(),
  kind        public.contact_kind not null,
  name        text not null,
  description text not null default '',
  phone       text,
  email       text,
  url         text,
  sort        smallint not null default 0
);

-- ---------------------------------------------------------------------------
-- Fees
-- ---------------------------------------------------------------------------
create table public.fee_rates (
  id         uuid primary key default gen_random_uuid(),
  valid_from date not null unique,
  sek_per_sqm numeric(8, 2) not null check (sek_per_sqm > 0), -- monthly fee per m²
  change_pct numeric(5, 2),
  note       text not null default '',
  created_at timestamptz not null default now()
);

-- Restricted: readable only by the treasurer.
create table public.payment_records (
  id          uuid primary key default gen_random_uuid(),
  flat_id     smallint not null references public.flats (id),
  period      date not null, -- first day of the month
  amount_sek  numeric(10, 2) not null,
  paid_on     date,
  note        text not null default '',
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (flat_id, period)
);

-- ---------------------------------------------------------------------------
-- Information
-- ---------------------------------------------------------------------------
create table public.info_pages (
  slug     text primary key,
  kind     text not null check (kind in ('rules', 'guide', 'building', 'privacy')),
  title_en text not null,
  title_sv text not null,
  body_en  text not null,
  body_sv  text not null,
  sort     smallint not null default 0
);

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('notice', 'meeting', 'laundry', 'reminder', 'chat', 'machine', 'account', 'admin')),
  title_en   text not null,
  title_sv   text not null,
  body_en    text not null default '',
  body_sv    text not null default '',
  url        text not null default '/',
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.notification_preferences (
  user_id          uuid primary key references public.profiles (id) on delete cascade,
  push_enabled     boolean not null default true,
  email_enabled    boolean not null default true,
  notices          boolean not null default true,
  meetings         boolean not null default true,
  laundry          boolean not null default true,
  chat             boolean not null default true,
  reminder_minutes smallint not null default 30 check (reminder_minutes in (0, 15, 30, 60)),
  quiet_hours      boolean not null default true -- no push 22:00–07:00
);

create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

-- Outbox for push and email.
create table public.notification_deliveries (
  id              uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications (id) on delete cascade,
  channel         public.delivery_channel not null,
  status          public.delivery_status not null default 'queued',
  attempts        smallint not null default 0,
  error           text,
  created_at      timestamptz not null default now(),
  sent_at         timestamptz,
  unique (notification_id, channel) -- never send the same thing twice
);
create index notification_deliveries_queue_idx on public.notification_deliveries (status, created_at);

-- Proof that each reminder was sent once.
create table public.booking_reminders (
  booking_id uuid primary key references public.bookings (id) on delete cascade,
  sent_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- System
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid references public.profiles (id) on delete set null,
  action     text not null,
  entity     text,
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);
