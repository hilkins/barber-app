create table public.shop_closures (
  id uuid primary key default uuid_generate_v4(),
  salon_id uuid references public.salons(id) on delete cascade not null,
  start_date date not null,
  end_date date not null,
  note text,
  created_at timestamptz default now(),
  constraint shop_closures_dates_check check (end_date >= start_date)
);

create index shop_closures_salon_id_idx on public.shop_closures(salon_id);
create index shop_closures_start_date_idx on public.shop_closures(start_date);
