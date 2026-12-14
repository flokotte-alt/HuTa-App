-- Eigene Adressen (Extra-Stopp oder Ziel), "Zurueck" waehrend der Fahrt und Weiterfahrt bis zum Ziel.

-- 1. Eigene Adressen: nur fuer Dienstleister sichtbar (wie alle Stationen), nicht bei den Hunden waehlbar.
alter table public.stations add column is_custom boolean not null default false;

-- Die Wohnung eines Hundes darf nie auf eine eigene Adresse zeigen.
do $$
declare def text;
begin
  def := pg_get_functiondef('public.apartment_station(uuid)'::regprocedure);
  if position('not s.archived and ' in def) = 0 then raise exception 'apartment_station sieht anders aus als erwartet'; end if;
  execute replace(def, 'not s.archived and ', 'not s.archived and not s.is_custom and ');
end $$;

-- 2. Nach dem letzten Stopp laeuft die Fahrt weiter bis zum Ziel und wird erst dort beendet.
create or replace function public.arrive_stop(p_trip uuid, p_stop uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare cur uuid;
begin
  if not public.is_provider() then raise exception 'Nicht erlaubt'; end if;
  select id into cur from public.trip_stops where trip_id = p_trip and arrived_at is null order by position limit 1 for update;
  if cur = p_stop then
    update public.trip_stops set arrived_at = now() where id = cur;
  end if;
  if not exists (select 1 from public.trip_stops where trip_id = p_trip and arrived_at is null)
     and not exists (select 1 from public.trips where id = p_trip and end_lat is not null) then
    perform public.finish_trip(p_trip);
    return true;
  end if;
  return false;
end $$;

-- 3. Zurueck: den zuletzt erledigten Stopp wieder oeffnen. Schon verschickte Nachrichten bleiben gemerkt,
--    Kunden bekommen also nichts doppelt.
create function public.undo_arrive(p_trip uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_provider() then raise exception 'Nicht erlaubt'; end if;
  if not exists (select 1 from public.trips where id = p_trip and state = 'running') then
    raise exception 'Die Fahrt läuft nicht mehr';
  end if;
  update public.trip_stops set arrived_at = null
  where id = (select id from public.trip_stops where trip_id = p_trip and arrived_at is not null
              order by position desc limit 1);
end $$;

-- 4. Extra-Stopp ohne Hunde in eine laufende Fahrt einfuegen (als naechstes oder nach dem letzten Stopp).
create function public.add_trip_stop(p_trip uuid, p_station uuid, p_next boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare pos int;
begin
  if not public.is_provider() then raise exception 'Nicht erlaubt'; end if;
  perform 1 from public.trips where id = p_trip and state = 'running' for update;
  if not found then raise exception 'Die Fahrt läuft nicht mehr'; end if;
  if p_next then
    select min(position) into pos from public.trip_stops where trip_id = p_trip and arrived_at is null;
  end if;
  if pos is null then
    select coalesce(max(position), -1) + 1 into pos from public.trip_stops where trip_id = p_trip;
  else
    update public.trip_stops set position = position + 1 where trip_id = p_trip and position >= pos;
  end if;
  insert into public.trip_stops (trip_id, station_id, position, eta) values (p_trip, p_station, pos, now());
end $$;

revoke execute on function public.undo_arrive(uuid) from public, anon;
grant execute on function public.undo_arrive(uuid) to authenticated;
revoke execute on function public.add_trip_stop(uuid, uuid, boolean) from public, anon;
grant execute on function public.add_trip_stop(uuid, uuid, boolean) to authenticated;
