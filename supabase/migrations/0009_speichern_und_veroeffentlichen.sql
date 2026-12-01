-- Huta: Wochenplan erst am Handy sammeln, dann "Speichern" (fuer alle Dienstleister) und je Woche
-- "Veroeffentlichen" (fuer die Kunden). Mehrere Personen koennen gleichzeitig arbeiten. Aendert keine Daten.

-- Vergleichswert eines Tages: "nicht dabei" ist gleich "gestrichen", dann zaehlen Station und Uebergabe nicht
create function public.plan_key(p_status text, p_sm uuid, p_sa uuid, p_hm text, p_ha text) returns text
language sql immutable set search_path = '' as $$
  select case when coalesce(p_status, 'removed') = 'removed' then 'removed'
    else concat_ws('|', p_status, coalesce(p_sm::text, ''), coalesce(p_sa::text, ''), coalesce(p_hm, ''), coalesce(p_ha, '')) end
$$;

-- Speichert mehrere Tage auf einmal. Jede Aenderung nennt in "base" den Stand, auf dem sie aufbaut.
-- Hat jemand anderes denselben Hund am selben Tag inzwischen anders gespeichert, wird nichts geschrieben und
-- die betroffenen Tage kommen zurueck. Mit p_force wird trotzdem ueberschrieben.
-- status null: zurueck zum veroeffentlichten Stand.
create function public.save_plan(p_changes jsonb, p_force boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c jsonb; r record; conflicts jsonb := '[]'::jsonb; now_key text; base_key text; want_key text;
begin
  if not public.is_provider() then raise exception 'Nicht erlaubt'; end if;
  -- Zwei gleichzeitige Speichervorgaenge laufen nacheinander
  perform pg_advisory_xact_lock(hashtext('huta-plan'));
  if not p_force then
    for c in select value from jsonb_array_elements(p_changes) loop
      select * into r from public.plan_calc((c->>'day')::date, (c->>'day')::date) x where x.dog_id = (c->>'dog_id')::uuid;
      now_key := public.plan_key(r.w_status, r.w_station_id, r.w_station_id_afternoon, r.w_handover_morning, r.w_handover_afternoon);
      base_key := public.plan_key(c->'base'->>'status', (c->'base'->>'station_morning')::uuid,
        (c->'base'->>'station_afternoon')::uuid, c->'base'->>'handover_morning', c->'base'->>'handover_afternoon');
      want_key := case when c->>'status' is null
        then public.plan_key(r.pub_status, r.pub_station_id, r.pub_station_id_afternoon, r.pub_handover_morning, r.pub_handover_afternoon)
        else public.plan_key(c->>'status', (c->>'station_morning')::uuid, (c->>'station_afternoon')::uuid,
          c->>'handover_morning', c->>'handover_afternoon') end;
      if now_key <> base_key and now_key <> want_key then
        conflicts := conflicts || jsonb_build_object('dog_id', c->>'dog_id', 'day', c->>'day');
      end if;
    end loop;
    if jsonb_array_length(conflicts) > 0 then return conflicts; end if;
  end if;
  for c in select value from jsonb_array_elements(p_changes) loop
    -- Ein inzwischen geloeschter Hund wird uebersprungen
    continue when not exists (select 1 from public.dogs d where d.id = (c->>'dog_id')::uuid);
    perform public.set_plan_entry((c->>'dog_id')::uuid, (c->>'day')::date, c->>'status',
      (c->>'station_morning')::uuid, (c->>'station_afternoon')::uuid, c->>'handover_morning', c->>'handover_afternoon');
  end loop;
  return conflicts;
end $$;

-- Veroeffentlicht die gespeicherten Aenderungen eines Zeitraums (in der App: die angezeigte Woche)
create function public.publish_days(p_from date, p_to date) returns int
language plpgsql security definer set search_path = '' as $$
declare r public.week_entries%rowtype; n int := 0; fixed boolean; plain boolean;
begin
  if not public.is_provider() then raise exception 'Nicht erlaubt'; end if;
  perform pg_advisory_xact_lock(hashtext('huta-plan'));
  for r in select * from public.week_entries where not published and day between p_from and p_to for update loop
    fixed := public.is_fixed_day(r.dog_id, r.day);
    plain := r.station_id is null and r.station_id_afternoon is null
      and r.handover_morning is null and r.handover_afternoon is null;
    delete from public.week_entries where dog_id = r.dog_id and day = r.day and published;
    if (fixed and r.status = 'registered' and plain) or (not fixed and r.status = 'removed') then
      delete from public.week_entries where id = r.id; -- entspricht der festen Regel, keine Ausnahme noetig
    else
      update public.week_entries set published = true where id = r.id;
    end if;
    n := n + 1;
  end loop;
  if n > 0 then perform public.bump_stamp('plan_stamp'); end if;
  return n;
end $$;

create function public.discard_days(p_from date, p_to date) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not public.is_provider() then raise exception 'Nicht erlaubt'; end if;
  perform pg_advisory_xact_lock(hashtext('huta-plan'));
  delete from public.week_entries where not published and day between p_from and p_to;
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function
  public.plan_key(text, uuid, uuid, text, text), public.save_plan(jsonb, boolean),
  public.publish_days(date, date), public.discard_days(date, date)
from public, anon, authenticated;
grant execute on function
  public.save_plan(jsonb, boolean), public.publish_days(date, date), public.discard_days(date, date)
to authenticated;
