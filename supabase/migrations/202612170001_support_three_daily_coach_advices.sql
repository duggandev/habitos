alter table public.coach_advice
  add column if not exists position smallint not null default 1;

alter table public.coach_advice
  drop constraint if exists coach_advice_user_id_advice_date_key;

alter table public.coach_advice
  add constraint coach_advice_position_check
  check (position between 1 and 3);

alter table public.coach_advice
  add constraint coach_advice_user_id_advice_date_position_key
  unique (user_id, advice_date, position);
