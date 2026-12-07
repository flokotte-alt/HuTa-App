-- 1. Hinweis zum Abholen und Bringen je Hund (z. B. "6. Etage, linke Tuer"). Nur Dienstleister (Regel dogs_provider).
alter table public.dogs add column handover_note text;

-- 2. Kunden sehen keinen Live-Standort mehr. Die Spalten vehicle_* bleiben leer bestehen,
--    damit aeltere App-Staende weiter funktionieren.
drop policy location_customer on public.trip_location;

create or replace function public.my_trip_status()
returns table (trip_dog_id uuid, stop_id uuid, dog_name text, direction text, stops_before integer,
  eta timestamptz, handover text, thumb_at timestamptz, thumb_open boolean, apartment_open boolean,
  apartment_requested boolean, arrived boolean, station_label text, lat double precision, lng double precision,
  vehicle_lat double precision, vehicle_lng double precision, vehicle_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with k as (select public.setting_int('apartment_deadline_minutes', 20) as mins)
  select td.id, s.id, d.name, t.direction,
    (select count(*)::int from public.trip_stops s2
       where s2.trip_id = t.id and s2.position < s.position and s2.arrived_at is null),
    s.eta, td.handover, td.thumb_at,
    (td.handover = 'station' and td.thumb_at is null and s.arrived_at is null
       and (s.ready_notified_at is not null or now() >= s.eta - make_interval(mins => k.mins))),
    (d.apartment_allowed
       and case t.direction when 'morning' then d.apartment_morning else d.apartment_afternoon end
       and s.arrived_at is null and td.handover = 'station' and td.thumb_at is null
       and now() < s.eta - make_interval(mins => k.mins)),
    td.apartment_requested_at is not null,
    s.arrived_at is not null,
    st.label, st.lat, st.lng,
    null::double precision, null::double precision, null::timestamptz
  from k, public.trip_dogs td
  join public.trip_stops s on s.id = td.stop_id
  join public.trips t on t.id = s.trip_id
  join public.dogs d on d.id = td.dog_id
  join public.stations st on st.id = s.station_id
  where d.customer_id = public.my_customer_id()
    and t.day = public.today_de() and t.state = 'running'
  order by s.position, d.name
$$;
