-- Huta: Wohnadressen als Fahrziel, Regeln je Wochentag, Wohnungs-Button je Fahrt (Auftrag vom 1.12.2026).
-- Aendert keine vorhandenen Daten.

-- 1. Neue Felder ------------------------------------------------------------

-- Wohnadressen liegen als versteckte Station vor, damit Fahrten, Karte und Zeiten sie wie Stationen behandeln
alter table public.stations add column is_home boolean not null default false;

alter table public.dogs
  add column home_lat double precision,
  add column home_lng double precision,
  add column home_station_id uuid references public.stations(id) on delete set null,
  add column apartment_morning boolean not null default true,
  add column apartment_afternoon boolean not null default true;

-- Abweichungen von der festen Regel an einzelnen Wochentagen (1 = Montag)
create table public.dog_day_rules (
  dog_id uuid not null references public.dogs(id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 5),
  period text not null check (period in ('morning', 'afternoon')),
  handover text not null check (handover in ('station', 'apartment', 'self')),
  station_id uuid references public.stations(id) on delete set null,
  primary key (dog_id, weekday, period)
);
alter table public.dog_day_rules enable row level security;
create policy day_rules_provider on public.dog_day_rules for all to authenticated
  using (public.is_provider()) with check (public.is_provider());

-- 2. Versteckte Station zur Wohnadresse pflegen -----------------------------

create function public.sync_home_station() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_label text; v_old uuid;
begin
  if tg_op = 'UPDATE' then v_old := old.home_station_id; end if;
  if new.home_lat is null or new.home_lng is null or coalesce(btrim(new.address), '') = '' then
    new.home_station_id := null;
  else
    v_label := btrim(split_part(new.address, ',', 1));
    new.home_station_id := v_old;
    if v_old is not null then
      update public.stations
      set label = v_label, address = new.address, lat = new.home_lat, lng = new.home_lng, archived = false
      where id = v_old and is_home;
      if not found then new.home_station_id := null; end if;
    end if;
    if new.home_station_id is null then
      insert into public.stations (label, address, lat, lng, is_home)
      values (v_label, new.address, new.home_lat, new.home_lng, true)
      returning id into new.home_station_id;
    end if;
  end if;
  if v_old is not null and v_old is distinct from new.home_station_id then
    update public.stations set archived = true where id = v_old and is_home;
  end if;
  return new;
end $$;

create trigger dogs_home_station before insert or update of address, home_lat, home_lng on public.dogs
  for each row execute function public.sync_home_station();

create function public.drop_home_station() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.stations s
  where s.id = old.home_station_id and s.is_home
    and not exists (select 1 from public.trip_stops t where t.station_id = s.id);
  update public.stations set archived = true where id = old.home_station_id and is_home;
  return null;
end $$;

create trigger dogs_home_station_drop after delete on public.dogs
  for each row execute function public.drop_home_station();

-- Wohin wird fuer die Wohnung gefahren? Eine Abholstation am selben Ort (rund 20 Meter) geht vor,
-- damit dort nicht zweimal gehalten wird. Geschwister landen so ebenfalls an einem Stopp.
create function public.apartment_station(p_dog uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select s.id
  from public.dogs d
  join public.stations h on h.id = d.home_station_id
  join public.stations s on s.id = h.id
    or (not s.archived and abs(s.lat - h.lat) < 0.0002 and abs(s.lng - h.lng) < 0.0003)
  where d.id = p_dog
  order by s.is_home, s.id
  limit 1
$$;

-- 3. Fahrt ------------------------------------------------------------------

-- Reihenfolge der Regeln: nur dieser Tag, dann Wochentag, dann feste Regel. "Wohnung" faehrt zur Wohnadresse.
create or replace function public.trip_candidates(p_day date, p_direction text)
returns table (
  dog_id uuid, dog_name text, customer_id uuid, station_id uuid, station_label text,
  lat double precision, lng double precision, handover text, apartment_minutes int
)
language sql stable security definer set search_path = '' as $$
  select d.id, d.name, d.customer_id, st.id, st.label, st.lat, st.lng, h.handover,
    case when h.handover = 'apartment' and d.apartment_buffer_enabled
      then coalesce(d.apartment_buffer_minutes, public.setting_int('apartment_extra_minutes', 5))
      else 0 end
  from public.plan_calc(p_day, p_day) r
  join public.dogs d on d.id = r.dog_id
  left join public.dog_rules ru on ru.dog_id = d.id and ru.period = p_direction
  left join public.dog_day_rules dr on dr.dog_id = d.id and dr.period = p_direction
    and dr.weekday = extract(isodow from p_day)::int
  cross join lateral (
    select coalesce(
      case p_direction when 'morning' then r.w_handover_morning else r.w_handover_afternoon end,
      dr.handover, ru.handover, 'station') as handover
  ) h
  left join public.stations st on st.id = coalesce(
    case when h.handover = 'apartment' then public.apartment_station(d.id) end,
    case p_direction when 'morning' then r.w_station_id else r.w_station_id_afternoon end,
    dr.station_id, ru.station_id)
  where public.is_provider() and r.w_status = 'registered'
  order by d.name
$$;

create or replace function public.my_trip_status()
returns table (
  trip_dog_id uuid, stop_id uuid, dog_name text, direction text, stops_before int, eta timestamptz,
  handover text, thumb_at timestamptz, thumb_open boolean, apartment_open boolean, apartment_requested boolean,
  arrived boolean, station_label text, lat double precision, lng double precision,
  vehicle_lat double precision, vehicle_lng double precision, vehicle_at timestamptz
)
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
    case when s.arrived_at is null then l.lat end,
    case when s.arrived_at is null then l.lng end,
    case when s.arrived_at is null then l.updated_at end
  from k, public.trip_dogs td
  join public.trip_stops s on s.id = td.stop_id
  join public.trips t on t.id = s.trip_id
  join public.dogs d on d.id = td.dog_id
  join public.stations st on st.id = s.station_id
  left join public.trip_location l on l.trip_id = t.id
  where d.customer_id = public.my_customer_id()
    and t.day = public.today_de() and t.state = 'running'
  order by s.position, d.name
$$;

-- Wohnungs-Knopf: Der Hund wandert zur Wohnadresse, der Puffer kommt dazu, folgende Zeiten verschieben sich.
-- Die genauen Zeiten rechnet danach das Handy der fahrenden Person neu.
create or replace function public.customer_apartment(p_trip_dog uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.my_customer_id();
  s public.trip_stops%rowtype;
  r record;
  target uuid;
  minutes int;
  first_pos int;
  n int;
begin
  select ts.* into s
  from public.trip_dogs td
  join public.trip_stops ts on ts.id = td.stop_id
  join public.trips t on t.id = ts.trip_id
  join public.dogs d on d.id = td.dog_id
  where td.id = p_trip_dog and d.customer_id = me and d.apartment_allowed
    and case t.direction when 'morning' then d.apartment_morning else d.apartment_afternoon end
    and t.state = 'running' and ts.arrived_at is null
  for update of ts;
  if s.id is null or now() >= s.eta - make_interval(mins => public.setting_int('apartment_deadline_minutes', 20)) then
    raise exception 'Dafür ist es zu spät';
  end if;
  perform 1 from public.trip_stops where trip_id = s.trip_id for update;

  update public.trip_dogs td set
    apartment_requested_at = now(),
    handover = 'apartment',
    apartment_minutes = case when d.apartment_buffer_enabled
      then coalesce(d.apartment_buffer_minutes, public.setting_int('apartment_extra_minutes', 5)) else 0 end
  from public.dogs d, public.trips t
  where d.id = td.dog_id and d.customer_id = me and d.apartment_allowed and t.id = s.trip_id
    and case t.direction when 'morning' then d.apartment_morning else d.apartment_afternoon end
    and td.stop_id = s.id and td.handover = 'station' and td.thumb_at is null;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Dafür ist es zu spät'; end if;

  select coalesce(max(td.apartment_minutes), 0) into minutes
  from public.trip_dogs td join public.dogs d on d.id = td.dog_id
  where d.customer_id = me and td.stop_id = s.id and td.apartment_requested_at = now();

  for r in
    select x.station_id, array_agg(x.id) as ids
    from (
      select td.id, public.apartment_station(td.dog_id) as station_id
      from public.trip_dogs td join public.dogs d on d.id = td.dog_id
      where d.customer_id = me and td.stop_id = s.id and td.apartment_requested_at = now()
    ) x
    where x.station_id is not null
    group by x.station_id
  loop
    continue when r.station_id = (select station_id from public.trip_stops where id = s.id);
    target := null;
    select id into target from public.trip_stops
    where trip_id = s.trip_id and station_id = r.station_id and arrived_at is null and position > s.position
    order by position limit 1;
    if target is null then
      -- Fährt sonst niemand diese Station an, wird aus ihr der Stopp an der Wohnung
      if not exists (select 1 from public.trip_dogs where stop_id = s.id and not (id = any (r.ids))) then
        update public.trip_stops set station_id = r.station_id where id = s.id;
        continue;
      end if;
      update public.trip_stops set position = position + 1, eta = eta + interval '3 minutes'
      where trip_id = s.trip_id and position > s.position;
      insert into public.trip_stops (trip_id, station_id, position, eta)
      values (s.trip_id, r.station_id, s.position + 1, s.eta + interval '3 minutes')
      returning id into target;
    end if;
    update public.trip_dogs set stop_id = target where id = any (r.ids);
  end loop;

  select min(ts.position) into first_pos
  from public.trip_dogs td
  join public.trip_stops ts on ts.id = td.stop_id
  join public.dogs d on d.id = td.dog_id
  where ts.trip_id = s.trip_id and d.customer_id = me and td.apartment_requested_at = now();

  update public.trip_stops set eta = eta + make_interval(mins => minutes)
  where trip_id = s.trip_id and position > first_pos and arrived_at is null;

  delete from public.trip_stops ts
  where ts.id = s.id and not exists (select 1 from public.trip_dogs where stop_id = ts.id);

  update public.trip_stops set extra_minutes = public.stop_extra_minutes(id)
  where trip_id = s.trip_id and arrived_at is null;
end $$;

-- 4. Rechte: neue Hilfsfunktionen sind von aussen nicht aufrufbar -------------

revoke execute on function
  public.sync_home_station(), public.drop_home_station(), public.apartment_station(uuid)
from public, anon, authenticated;
