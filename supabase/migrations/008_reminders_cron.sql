-- Enable pg_net for outbound HTTP requests
create extension if not exists pg_net with schema extensions;

-- Schedule daily J-1 reminder at 10:00 UTC
-- REQUIRED: set these two database settings before applying this migration:
--
--   alter database postgres set app.settings.app_url = 'https://your-app.railway.app';
--   alter database postgres set app.settings.cron_secret = 'your-secret-here';
--
select cron.schedule(
  'send-j1-reminders',
  '0 10 * * *',
  $$
  select extensions.http_post(
    url    := current_setting('app.settings.app_url') || '/api/cron/reminders',
    params := '{}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.cron_secret')
    )
  );
  $$
);
