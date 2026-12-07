-- Testfahrt: zum Ausprobieren starten, ohne dass Kunden etwas davon mitbekommen
-- (keine Nachrichten, kein Countdown auf ihrer Startseite).
alter table public.trips add column is_test boolean not null default false;

-- Neuer Parameter p_test. Mit Vorgabewert, damit App-Staende ohne ihn weiter starten koennen.
do $$
declare
  def text;
  sig_old text := 'p_stops jsonb)';
  cols_old text := 'end_label, end_lat, end_lng, state, started_at)';
  vals_old text := 'p_end_label, p_end_lat, p_end_lng, ''running'', now())';
  push_old text := 'if public.setting_int(''push_trip_started'', 0) = 1 then';
begin
  def := pg_get_functiondef('public.start_trip(date, text, text, double precision, double precision, text, double precision, double precision, jsonb)'::regprocedure);
  if position(sig_old in def) = 0 or position(cols_old in def) = 0 or position(vals_old in def) = 0 or position(push_old in def) = 0 then
    raise exception 'start_trip sieht anders aus als erwartet';
  end if;
  def := replace(def, sig_old, 'p_stops jsonb, p_test boolean DEFAULT false)');
  def := replace(def, cols_old, 'end_label, end_lat, end_lng, state, started_at, is_test)');
  def := replace(def, vals_old, 'p_end_label, p_end_lat, p_end_lng, ''running'', now(), p_test)');
  def := replace(def, push_old, 'if not p_test and public.setting_int(''push_trip_started'', 0) = 1 then');
  drop function public.start_trip(date, text, text, double precision, double precision, text, double precision, double precision, jsonb);
  execute def;

  -- Keine Ankunfts-Nachrichten
  def := pg_get_functiondef('public.notify_stop(uuid, integer)'::regprocedure);
  if position('where s.id = p_stop and ' in def) = 0 then raise exception 'notify_stop sieht anders aus als erwartet'; end if;
  execute replace(def, 'where s.id = p_stop and ', 'where s.id = p_stop and not t.is_test and ');

  -- Kein Banner bei den Kunden
  def := pg_get_functiondef('public.my_trip_status()'::regprocedure);
  if position('t.state = ''running''' in def) = 0 then raise exception 'my_trip_status sieht anders aus als erwartet'; end if;
  execute replace(def, 't.state = ''running''', 't.state = ''running'' and not t.is_test');
end $$;

revoke execute on function public.start_trip(date, text, text, double precision, double precision, text, double precision, double precision, jsonb, boolean) from public, anon;
grant execute on function public.start_trip(date, text, text, double precision, double precision, text, double precision, double precision, jsonb, boolean) to authenticated;
