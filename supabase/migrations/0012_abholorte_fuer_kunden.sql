-- Kunden sehen je Tag, wo ihr eigener Hund geholt und gebracht wird. Nur eigene Hunde, nur Veroeffentlichtes,
-- dieselbe Woche wie customer_week. Regeln wie in trip_candidates.
create function public.my_week_places(p_monday date)
returns table (day date, dog_name text, status text,
  morning_handover text, morning_station text, afternoon_handover text, afternoon_station text)
language sql stable security definer set search_path = '' as $$
  with me as (select public.my_customer_id() as id),
  wk as (select date_trunc('week', public.today_de() + 2)::date as current_monday),
  mine as (
    select r.day, d.id as dog_id, d.name, r.pub_status, p.period, h.handover, st.label
    from me, wk, public.plan_calc(p_monday, p_monday + 4) r
    join public.dogs d on d.id = r.dog_id
    cross join (values ('morning'), ('afternoon')) p(period)
    left join public.dog_rules ru on ru.dog_id = d.id and ru.period = p.period
    left join public.dog_day_rules dr on dr.dog_id = d.id and dr.period = p.period
      and dr.weekday = extract(isodow from r.day)::int
    cross join lateral (
      select coalesce(
        case p.period when 'morning' then r.pub_handover_morning else r.pub_handover_afternoon end,
        dr.handover, ru.handover, 'station') as handover
    ) h
    left join public.stations st on st.id = coalesce(
      case when h.handover = 'apartment' then public.apartment_station(d.id) end,
      case p.period when 'morning' then r.pub_station_id else r.pub_station_id_afternoon end,
      dr.station_id, ru.station_id)
    where d.customer_id = me.id
      and extract(isodow from p_monday) = 1
      and p_monday between wk.current_monday and wk.current_monday + 7
      and r.pub_status in ('registered', 'cancelled_billed')
  )
  select m.day, m.name, m.pub_status,
    max(m.handover) filter (where m.period = 'morning'), max(m.label) filter (where m.period = 'morning'),
    max(m.handover) filter (where m.period = 'afternoon'), max(m.label) filter (where m.period = 'afternoon')
  from mine m
  group by m.day, m.dog_id, m.name, m.pub_status
  order by m.day, m.name
$$;

revoke execute on function public.my_week_places(date) from public, anon;
grant execute on function public.my_week_places(date) to authenticated;
