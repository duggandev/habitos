select cron.unschedule(jobid)
from cron.job
where jobname = 'habit-notifications-every-five-minutes';

-- Always issue the request. If the Vault secret is missing, the Edge Function
-- returns 401 and the failure is visible in pg_net instead of the cron silently
-- reporting "0 rows" without calling anything.
select cron.schedule(
  'habit-notifications-every-five-minutes',
  '*/5 * * * *',
  $job$
    select net.http_post(
      url := 'https://dcugzlaqlnhkxansxxkq.supabase.co/functions/v1/habit-notifications',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', coalesce(
          (
            select secret.decrypted_secret
            from vault.decrypted_secrets as secret
            where secret.name = 'HABIT_NOTIFICATION_CRON_SECRET'
            limit 1
          ),
          ''
        )
      ),
      body := '{"action":"run_reminders"}'::jsonb
    );
  $job$
);
