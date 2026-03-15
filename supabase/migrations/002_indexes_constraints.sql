create unique index bookings_slot_lock
  on public.bookings (barber_id, start_at)
  where status in ('pending', 'confirmed');

create index bookings_salon_status on public.bookings (salon_id, status);
create index bookings_client on public.bookings (client_id);
create index bookings_start_at on public.bookings (start_at);
create index availabilities_barber on public.availabilities (barber_id, day_of_week);
create index exceptions_barber_date on public.availability_exceptions (barber_id, date);
