-- Add category grouping and description to services
alter table public.services
  add column category text,
  add column description text;
