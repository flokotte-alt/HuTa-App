-- Kunden sehen, wann der Wochenplan zuletzt veroeffentlicht wurde.
do $$
declare def text; f text;
  old text := 'if n > 0 then perform public.bump_stamp(''plan_stamp''); end if;';
  neu text := 'if n > 0 then perform public.bump_stamp(''plan_stamp''); insert into public.app_settings (key, value) values (''published_at'', to_char(now() at time zone ''UTC'', ''YYYY-MM-DD"T"HH24:MI:SS"Z"'')) on conflict (key) do update set value = excluded.value; end if;';
begin
  foreach f in array array['public.publish_days(date, date)', 'public.publish_plan()'] loop
    def := pg_get_functiondef(f::regprocedure);
    if position(old in def) = 0 then raise exception '% sieht anders aus als erwartet', f; end if;
    execute replace(def, old, neu);
  end loop;
end $$;

insert into public.app_settings (key, value) values ('published_at', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
on conflict (key) do nothing;
