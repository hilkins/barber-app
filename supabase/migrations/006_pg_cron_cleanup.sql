-- Enable pg_cron extension (requires Supabase Pro or pg_cron enabled in project settings)
create extension if not exists pg_cron with schema extensions;

-- Cancel pending bookings whose slot lock has expired (every 5 minutes)
select cron.schedule(
  'cancel-expired-locks',
  '*/5 * * * *',
  $$
    update bookings
    set status = 'cancelled'
    where status = 'pending'
      and lock_expires_at < now()
  $$
);
