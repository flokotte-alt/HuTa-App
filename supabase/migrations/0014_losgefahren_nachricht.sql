-- Beim Start einer echten Fahrt bekommen die Kunden dieser Fahrt eine Nachricht (Testfahrten nie, siehe 0013).
-- Abschaltbar in der App unter den Voreinstellungen (push_trip_started).
do $$
declare
  def text;
  title_old text := 'case when p_direction = ''morning'' then ''Die Abholung hat begonnen'' else ''Die Rückfahrt hat begonnen'' end';
  body_old text := 'r.names || '': Ankunft gegen '' || to_char(r.eta at time zone ''Europe/Berlin'', ''HH24:MI'') || '' Uhr.''';
begin
  def := pg_get_functiondef('public.start_trip(date, text, text, double precision, double precision, text, double precision, double precision, jsonb, boolean)'::regprocedure);
  if position(title_old in def) = 0 or position(body_old in def) = 0 then
    raise exception 'start_trip sieht anders aus als erwartet';
  end if;
  def := replace(def, title_old, '''Wir sind losgefahren''');
  def := replace(def, body_old, '''In der App siehst du, wann wir bei dir sind.''');
  execute def;
end $$;

insert into public.app_settings (key, value) values ('push_trip_started', '1')
on conflict (key) do update set value = excluded.value;
