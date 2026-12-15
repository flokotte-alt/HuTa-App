-- Kunden sehen, wer an welchem Tag faehrt (Wochenregel: Mo/Di Sindy, Mi bis Fr Flo, Abweichungen aus day_drivers).
create or replace function public.my_week_drivers(p_monday date)
returns table(day date, driver text)
language sql stable security definer set search_path = ''
as $$
  with wk as (select date_trunc('week', public.today_de() + 2)::date as current_monday)
  select g::date, coalesce(
    (select x.driver from public.day_drivers x where x.day = g::date),
    case when extract(isodow from g) <= 2 then 'Sindy' else 'Flo' end)
  from wk, generate_series(p_monday::timestamp, (p_monday + 4)::timestamp, interval '1 day') g
  where public.my_customer_id() is not null
    and extract(isodow from p_monday) = 1
    and p_monday between wk.current_monday and wk.current_monday + 7
$$;
revoke all on function public.my_week_drivers(date) from public, anon;
grant execute on function public.my_week_drivers(date) to authenticated;
