create extension if not exists "uuid-ossp";

create table public.users (
  id uuid references auth.users(id) on delete cascade primary key,
  email text not null unique,
  full_name text,
  phone text,
  roles text[] not null default '{"client"}',
  sms_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.salons (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  description text,
  address text,
  phone text,
  opening_hours jsonb not null default '{}',
  cancellation_window_hours int not null default 24,
  owner_id uuid references public.users(id),
  created_at timestamptz not null default now()
);

create table public.barbers (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.users(id) on delete cascade,
  salon_id uuid references public.salons(id) on delete cascade,
  bio text,
  photo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default uuid_generate_v4(),
  salon_id uuid references public.salons(id) on delete cascade,
  name text not null,
  duration_min int not null,
  price_cents int not null,
  is_active boolean not null default true
);

create table public.barber_services (
  barber_id uuid references public.barbers(id) on delete cascade,
  service_id uuid references public.services(id) on delete cascade,
  primary key (barber_id, service_id)
);

create table public.availabilities (
  id uuid primary key default uuid_generate_v4(),
  barber_id uuid references public.barbers(id) on delete cascade,
  day_of_week int not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null
);

create table public.availability_exceptions (
  id uuid primary key default uuid_generate_v4(),
  barber_id uuid references public.barbers(id) on delete cascade,
  date date not null,
  unavailable_all_day boolean not null default true,
  start_time time,
  end_time time,
  note text
);

create table public.bookings (
  id uuid primary key default uuid_generate_v4(),
  salon_id uuid references public.salons(id) on delete restrict,
  client_id uuid references public.users(id) on delete set null,
  barber_id uuid references public.barbers(id) on delete restrict,
  service_id uuid references public.services(id) on delete restrict,
  guest_email text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending','confirmed','completed','cancelled','no_show','no_show_failed')),
  sumup_checkout_id text,
  sumup_authorized_amount_cents int,
  sumup_auth_expires_at timestamptz,
  lock_expires_at timestamptz,
  cancellation_reason text,
  cancelled_by uuid references public.users(id),
  sms_reminder_sent boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.loyalty_cards (
  id uuid primary key default uuid_generate_v4(),
  client_id uuid references public.users(id) on delete cascade,
  salon_id uuid references public.salons(id) on delete cascade,
  stamp_count int not null default 0,
  total_visits int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, salon_id)
);

create table public.loyalty_rewards (
  id uuid primary key default uuid_generate_v4(),
  salon_id uuid references public.salons(id) on delete cascade,
  stamps_required int not null,
  reward_description text not null,
  is_active boolean not null default true
);

create table public.loyalty_redemptions (
  id uuid primary key default uuid_generate_v4(),
  loyalty_card_id uuid references public.loyalty_cards(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete restrict,
  reward_id uuid references public.loyalty_rewards(id) on delete restrict,
  validated_by uuid references public.users(id),
  redeemed_at timestamptz not null default now()
);

create table public.loyalty_stamp_events (
  id uuid primary key default uuid_generate_v4(),
  booking_id uuid references public.bookings(id) on delete cascade unique,
  loyalty_card_id uuid references public.loyalty_cards(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.sms_logs (
  id uuid primary key default uuid_generate_v4(),
  booking_id uuid references public.bookings(id) on delete cascade,
  phone_hash text,
  provider text,
  message_id text,
  status text not null default 'sent' check (status in ('sent','delivered','failed')),
  sent_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  error text
);

create or replace function update_updated_at()
returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;

create trigger users_updated_at before update on public.users
  for each row execute function update_updated_at();
create trigger loyalty_cards_updated_at before update on public.loyalty_cards
  for each row execute function update_updated_at();
create trigger sms_logs_updated_at before update on public.sms_logs
  for each row execute function update_updated_at();
