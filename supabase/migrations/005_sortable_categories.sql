-- Create service_categories table
create table public.service_categories (
  id uuid primary key default uuid_generate_v4(),
  salon_id uuid references public.salons(id) on delete cascade not null,
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz default now(),
  unique(salon_id, name)
);

-- Migrate existing category strings into service_categories
insert into public.service_categories (salon_id, name, sort_order)
select
  s.salon_id,
  s.category,
  (row_number() over (partition by s.salon_id order by s.category) - 1)::integer
from (
  select distinct salon_id, category
  from public.services
  where category is not null
) s;

-- Add category_id FK to services
alter table public.services
  add column category_id uuid references public.service_categories(id) on delete set null;

-- Populate category_id from existing category text
update public.services s
set category_id = sc.id
from public.service_categories sc
where s.salon_id = sc.salon_id
  and s.category = sc.name;

-- Add sort_order to all three entities
alter table public.services add column sort_order integer not null default 0;
alter table public.barbers add column sort_order integer not null default 0;
alter table public.loyalty_rewards add column sort_order integer not null default 0;

-- Drop old category text column
alter table public.services drop column category;
