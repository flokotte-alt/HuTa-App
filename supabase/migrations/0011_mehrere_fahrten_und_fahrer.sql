-- 1. Mehrere Fahrten je Tag und Richtung: Eindeutigkeit entfaellt, start_trip loescht die alte Fahrt nicht mehr.
--    Es laeuft weiterhin immer nur eine Fahrt gleichzeitig.
alter table public.trips drop constraint trips_day_direction_key;

do $$
declare def text;
begin
  def := pg_get_functiondef('public.start_trip(date, text, text, double precision, double precision, text, double precision, double precision, jsonb)'::regprocedure);
  if position('delete from public.trips where day = p_day and direction = p_direction;' in def) = 0 then
    raise exception 'start_trip sieht anders aus als erwartet';
  end if;
  execute replace(def, 'delete from public.trips where day = p_day and direction = p_direction;', '');
end $$;

-- 2. Die Startseite zeigt den heutigen Tag, auch wenn schon gefahren wurde (nur Wochenende und Schliesstage weiter).
create or replace function public.home_day() returns date
language plpgsql stable security definer set search_path = '' as $$
declare d date := public.today_de(); i int := 0;
begin
  if not public.is_provider() then raise exception 'Nicht erlaubt'; end if;
  while i < 400 loop
    exit when extract(isodow from d)::int <= 5 and not public.is_closed(d);
    d := d + 1;
    i := i + 1;
  end loop;
  return d;
end $$;

-- 3. Wer faehrt: nur Abweichungen von der Wochenregel (die steht in der App). Nur Dienstleister.
create table public.day_drivers (
  day date primary key,
  driver text not null
);
alter table public.day_drivers enable row level security;
create policy day_drivers_provider on public.day_drivers for all to authenticated
  using (public.is_provider()) with check (public.is_provider());
revoke all on public.day_drivers from anon;
alter publication supabase_realtime add table public.day_drivers;
