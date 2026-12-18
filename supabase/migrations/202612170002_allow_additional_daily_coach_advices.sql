alter table public.coach_advice
  drop constraint if exists coach_advice_position_check;

alter table public.coach_advice
  add constraint coach_advice_position_check
  check (position > 0);
