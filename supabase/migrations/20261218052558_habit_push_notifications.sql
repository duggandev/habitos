create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create table if not exists public.habit_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.habit_push_subscriptions enable row level security;
revoke all on public.habit_push_subscriptions from anon, authenticated;
grant all on public.habit_push_subscriptions to service_role;

create index if not exists habit_push_subscriptions_user_id_idx
  on public.habit_push_subscriptions(user_id);

create table if not exists public.habit_notification_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  logical_date date not null,
  reminder_offset smallint not null check (reminder_offset in (1, 6, 12)),
  status text not null check (status in ('processing', 'sent', 'failed')),
  attempts smallint not null default 1,
  claimed_at timestamptz not null default now(),
  sent_at timestamptz,
  primary key (user_id, logical_date, reminder_offset)
);

alter table public.habit_notification_deliveries enable row level security;
revoke all on public.habit_notification_deliveries from anon, authenticated;
grant all on public.habit_notification_deliveries to service_role;

create or replace function public.claim_habit_notification_delivery(
  p_user_id uuid,
  p_logical_date date,
  p_reminder_offset smallint
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.habit_notification_deliveries (
    user_id, logical_date, reminder_offset, status, attempts, claimed_at
  )
  values (
    p_user_id, p_logical_date, p_reminder_offset, 'processing', 1, now()
  )
  on conflict (user_id, logical_date, reminder_offset) do update
    set status = 'processing',
        attempts = public.habit_notification_deliveries.attempts + 1,
        claimed_at = now(),
        sent_at = null
    where public.habit_notification_deliveries.status = 'failed'
       or (
         public.habit_notification_deliveries.status = 'processing'
         and public.habit_notification_deliveries.claimed_at < now() - interval '15 minutes'
       );

  return found;
end;
$$;

revoke all on function public.claim_habit_notification_delivery(uuid, date, smallint)
  from public, anon, authenticated;
grant execute on function public.claim_habit_notification_delivery(uuid, date, smallint)
  to service_role;

select cron.unschedule(jobid)
from cron.job
where jobname = 'habit-notifications-every-five-minutes';

select cron.schedule(
  'habit-notifications-every-five-minutes',
  '*/5 * * * *',
  $job$
    select net.http_post(
      url := 'https://dcugzlaqlnhkxansxxkq.supabase.co/functions/v1/habit-notifications',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', secret.decrypted_secret
      ),
      body := '{"action":"run_reminders"}'::jsonb
    )
    from vault.decrypted_secrets as secret
    where secret.name = 'HABIT_NOTIFICATION_CRON_SECRET';
  $job$
);
