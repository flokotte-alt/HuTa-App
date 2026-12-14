// Home der Kunden: oben die laufende Fahrt und Schliesszeiten, darunter diese und die kommende Woche (nur lesen).
// Der eigene Hund steht in jeder Spalte oben und ist gruen. Darunter, wo er geholt und gebracht wird.
// Alles zeigt nur den veroeffentlichten Stand.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CustomerMap } from '@/components/CustomerMap';
import { Badge, Btn, Card, Grow, H2, IconBtn, Row, Screen, Spinner, T } from '@/components/ui';
import { addDays, currentWeekMonday, iso, parseIso, rangeLabel, shortDate, shortDay, timeLabel, weekNo } from '@/lib/dates';
import { notify } from '@/lib/dialog';
import { useLive } from '@/lib/live';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';

type TripRow = {
  trip_dog_id: string;
  stop_id: string;
  dog_name: string;
  direction: 'morning' | 'afternoon';
  stops_before: number;
  eta: string;
  handover: 'station' | 'apartment';
  thumb_at: string | null;
  thumb_open: boolean;
  apartment_open: boolean;
  apartment_requested: boolean;
  arrived: boolean;
  station_label: string;
  lat: number;
  lng: number;
};
type WeekRow = { day: string; dog_name: string; own: boolean; status: 'registered' | 'cancelled_billed' };
type Place = {
  day: string;
  dog_name: string;
  status: 'registered' | 'cancelled_billed';
  morning_handover: Handover;
  morning_station: string | null;
  afternoon_handover: Handover;
  afternoon_station: string | null;
};
type Handover = 'station' | 'apartment' | 'self';
type Closure = { id: string; date_from: string; date_to: string; note: string | null };

const PLACES_SHORT = 3;

type Week = { monday: string; rows: WeekRow[]; places: Place[] };

const names = (rows: TripRow[]) => rows.map((r) => r.dog_name).join(' und ');

export default function CustomerHome() {
  const [trips, setTrips] = useState<TripRow[]>([]);
  const [weeks, setWeeks] = useState<Week[] | null>(null);
  const [closures, setClosures] = useState<Closure[]>([]);
  const [dogs, setDogs] = useState<string[] | null>(null);
  const [updated, setUpdated] = useState<string | null>(null);

  const load = useCallback(async () => {
    // Diese und die kommende Woche (mehr gibt die Datenbank Kunden nicht)
    const mondays = [0, 7].map((n) => iso(addDays(currentWeekMonday(), n)));
    const [t, c, d, u, ...w] = await Promise.all([
      supabase.rpc('my_trip_status'),
      supabase.from('closures').select('*').gte('date_to', iso(new Date())).lte('date_from', iso(addDays(new Date(), 28))).order('date_from'),
      supabase.rpc('my_dogs'),
      supabase.from('app_settings').select('value').eq('key', 'published_at').maybeSingle(),
      ...mondays.map((p_monday) =>
        Promise.all([supabase.rpc('customer_week', { p_monday }), supabase.rpc('my_week_places', { p_monday })]),
      ),
    ] as const);
    if (!t.error) setTrips((t.data as TripRow[]) ?? []);
    if (!c.error) setClosures((c.data as Closure[]) ?? []);
    if (!d.error) setDogs(((d.data as { name: string }[]) ?? []).map((x) => x.name));
    if (!u.error) setUpdated((u.data as { value: string } | null)?.value ?? null);
    const loaded = w as unknown as [{ data: unknown; error: unknown }, { data: unknown }][];
    if (loaded.every(([week]) => !week.error)) {
      setWeeks(loaded.map(([week, places], i) => ({ monday: mondays[i], rows: (week.data as WeekRow[]) ?? [], places: (places.data as Place[]) ?? [] })));
    }
  }, []);

  const live = useLive(load, ['app_settings'], 15000);

  const stops = Array.from(new Set(trips.map((t) => t.stop_id))).map((id) => trips.filter((t) => t.stop_id === id));
  const closed = (day: string) => closures.some((c) => c.date_from <= day && c.date_to >= day);

  return (
    <Screen safeTop onRefresh={live.onRefresh} refreshing={live.refreshing}>
      {stops.map((rows) => (
        <LiveBanner key={rows[0].stop_id} rows={rows} reload={load} />
      ))}

      {closures.map((c) => (
        <ClosureNotice key={c.id} closure={c} />
      ))}

      {dogs?.length === 0 && (
        <Card>
          <T>Deinem Konto ist noch kein Hund zugeordnet. Bitte melde dich bei Dogworker.</T>
        </Card>
      )}

      {weeks === null ? (
        <View style={{ height: 200 }}>
          <Spinner />
        </View>
      ) : (
        <>
          {updated && <Updated at={updated} />}
          {weeks.map((week, i) => (
            <WeekCard key={week.monday} title={i === 0 ? 'Diese Woche' : 'Nächste Woche'} week={week} closed={closed} />
          ))}
          <Places places={weeks.flatMap((w) => w.places)} severalDogs={(dogs?.length ?? 0) > 1} />
        </>
      )}
    </Screen>
  );
}

function Updated({ at }: { at: string }) {
  const { colors } = useTheme();
  const d = new Date(at);
  const day = iso(d) === iso(new Date()) ? 'heute' : `${shortDay(d)} ${shortDate(d)}`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5, marginBottom: -4 }}>
      <Ionicons name="time-outline" size={14} color={colors.muted} />
      <Text style={{ color: colors.muted, fontSize: 13 }}>
        Zuletzt aktualisiert: {day}, {timeLabel(d)} Uhr
      </Text>
    </View>
  );
}

// Montag bis Freitag in Spalten. Je Tag zuerst die eigenen Hunde, dann die anderen nach Namen.
function WeekCard({ title, week, closed }: { title: string; week: Week; closed: (day: string) => boolean }) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const today = iso(new Date());
  const days = Array.from({ length: 5 }, (_, i) => iso(addDays(parseIso(week.monday), i)));

  return (
    <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 }}>
        <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 19, fontWeight: '800', flexGrow: 1 }}>
          {title}
        </Text>
        <Text style={{ color: colors.muted, fontSize: 13 }}>
          KW {weekNo(parseIso(week.monday))} · {shortDate(parseIso(days[0]))} bis {shortDate(parseIso(days[4]))}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', paddingHorizontal: 2, paddingBottom: 8 }}>
        {days.map((day) => {
          const isToday = day === today;
          const list = week.rows
            .filter((r) => r.day === day)
            .sort((a, b) => Number(b.own) - Number(a.own) || a.dog_name.localeCompare(b.dog_name));
          return (
            <View
              key={day}
              style={{ flex: 1, marginHorizontal: 1, borderRadius: 10, paddingBottom: 4, backgroundColor: isToday ? colors.primarySoft : 'transparent' }}
            >
              <View style={{ alignItems: 'center', paddingVertical: 6, borderRadius: 10, backgroundColor: isToday ? colors.primary : 'transparent' }}>
                <Text style={{ color: isToday ? colors.onPrimary : colors.muted, fontSize: 12, fontWeight: '600' }}>{shortDay(parseIso(day))}</Text>
                <Text style={{ color: isToday ? colors.onPrimary : colors.text, fontSize: 17, fontWeight: '800' }}>{parseIso(day).getDate()}.</Text>
              </View>
              <View style={{ paddingHorizontal: 1, paddingTop: 4, gap: 4 }}>
                {list.length === 0 && (
                  <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center', paddingTop: 6 }}>{closed(day) ? 'zu' : '–'}</Text>
                )}
                {list.map((r) => {
                  const cancelled = r.status === 'cancelled_billed';
                  const color = cancelled ? colors.cancelledText : r.own ? colors.onOwn : colors.text;
                  return (
                    <View
                      key={r.dog_name + String(r.own)}
                      accessible
                      accessibilityLabel={`${r.dog_name}${r.own ? ', dein Hund' : ''}${cancelled ? ', abgesagt' : ''}`}
                      style={{
                        minHeight: (r.own ? 36 : 30) * Math.max(1, fontScale),
                        borderRadius: 8,
                        backgroundColor: cancelled ? colors.cancelledBg : r.own ? colors.own : colors.bg,
                        alignItems: 'center',
                        justifyContent: 'center',
                        paddingHorizontal: 0,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.75}
                        style={{ color, fontSize: r.dog_name.length > 7 ? 11.5 : 13, fontWeight: r.own ? '800' : '500',textDecorationLine: cancelled ? 'line-through' : 'none' }}
                      >
                        {r.dog_name}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

const placeText = (period: 'morning' | 'afternoon', handover: Handover, station: string | null, dog: string) => {
  const morning = period === 'morning';
  if (handover === 'apartment') return morning ? `Wir holen ${dog} in der Wohnung ab` : `Wir bringen ${dog} in die Wohnung`;
  if (handover === 'self') return morning ? `Du bringst ${dog} selbst` : `Du holst ${dog} selbst ab`;
  return `Abholstation ${station ?? 'noch offen'}`;
};

// Die eigenen Tage ab heute, mit Ort fuer morgens und nachmittags. Erst die naechsten, der Rest auf Wunsch.
function Places({ places, severalDogs }: { places: Place[]; severalDogs: boolean }) {
  const { colors } = useTheme();
  const [all, setAll] = useState(false);
  const today = iso(new Date());
  const upcoming = places.filter((p) => p.day >= today);
  if (upcoming.length === 0) return null;
  const shown = all ? upcoming : upcoming.slice(0, PLACES_SHORT);
  const line = (icon: 'sunny-outline' | 'moon-outline', text: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
      <Ionicons name={icon} size={16} color={colors.primary} style={{ marginTop: 2 }} />
      <Grow>
        <T>{text}</T>
      </Grow>
    </View>
  );
  return (
    <Card>
      <H2>Holen und Bringen</H2>
      {shown.map((p, i) => (
        <View key={p.day + p.dog_name} style={{ flexDirection: 'row', gap: 12, paddingTop: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
          <View style={{ minWidth: 52, alignItems: 'center' }}>
            <Text style={{ color: p.day === today ? colors.primary : colors.muted, fontSize: 12, fontWeight: '700' }}>
              {p.day === today ? 'heute' : shortDay(parseIso(p.day))}
            </Text>
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>{shortDate(parseIso(p.day))}</Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            {severalDogs && <T bold>{p.dog_name}</T>}
            {p.status === 'cancelled_billed' ? (
              <T muted>Abgesagt</T>
            ) : (
              <>
                {line('sunny-outline', placeText('morning', p.morning_handover, p.morning_station, p.dog_name))}
                {line('moon-outline', placeText('afternoon', p.afternoon_handover, p.afternoon_station, p.dog_name))}
              </>
            )}
          </View>
        </View>
      ))}
      {upcoming.length > PLACES_SHORT && (
        <Btn kind="ghost" small title={all ? 'Weniger anzeigen' : 'Alle Tage anzeigen'} onPress={() => setAll(!all)} />
      )}
    </Card>
  );
}

function ClosureNotice({ closure }: { closure: Closure }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.primary, borderRadius: 14, padding: 14 }}>
      <Ionicons name="calendar-outline" size={28} color={colors.onPrimary} />
      <View style={{ flex: 1, gap: 2 }}>
        <T bold color={colors.onPrimary}>
          Wir haben geschlossen
        </T>
        <T color={colors.onPrimary}>
          {rangeLabel(closure.date_from, closure.date_to)}
          {closure.note ? `, ${closure.note}` : ''}
        </T>
      </View>
    </View>
  );
}

function LiveBanner({ rows, reload }: { rows: TripRow[]; reload: () => Promise<void> }) {
  const { colors } = useTheme();
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState('');
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  const first = rows[0];
  const morning = first.direction === 'morning';
  const toDoor = rows.filter((r) => r.handover === 'apartment');
  const atStation = rows.filter((r) => r.handover === 'station');
  const arrived = rows.every((r) => r.arrived);
  const minutes = Math.max(1, Math.round((new Date(first.eta).getTime() - now) / 60000));
  const apartment = rows.find((r) => r.apartment_open);
  const toConfirm = atStation.find((r) => r.thumb_open);
  const confirmed = atStation.length > 0 && atStation.every((r) => r.thumb_at);
  const n = first.stops_before + 1;

  async function call(name: 'customer_thumb' | 'customer_apartment', id: string) {
    setBusy(name);
    const { error } = await supabase.rpc(name, { p_trip_dog: id });
    if (error) notify('Nicht möglich', error.message);
    await reload();
    setBusy('');
  }

  return (
    <Card style={{ borderColor: colors.primary, borderWidth: 2, gap: 10 }}>
      <Row>
        <Grow>
          <T bold color={colors.primary}>
            {morning ? 'Abholung' : 'Rückfahrt'} läuft: {names(rows)}
          </T>
        </Grow>
        <Badge text="live" background={colors.primary} color={colors.onPrimary} />
      </Row>
      {arrived ? (
        <H2>Erledigt, bis bald</H2>
      ) : (
        <>
          <H2>{first.stops_before === 0 ? 'Du bist als Nächstes dran' : `In ${n} Stopps sind wir bei dir`}</H2>
          <T bold>
            ca. {minutes} {minutes === 1 ? 'Minute' : 'Minuten'}, Ankunft gegen {timeLabel(first.eta)} Uhr
          </T>
          {toDoor.length > 0 && (
            <T>
              {morning ? 'Wir holen' : 'Wir bringen'} {names(toDoor)} {morning ? 'in der Wohnung ab.' : 'in die Wohnung.'}
              {toDoor.some((r) => r.apartment_requested) ? ' Dein Wunsch ist angekommen.' : ''}
            </T>
          )}
          {apartment && (
            <Btn
              kind="secondary"
              icon="home-outline"
              title={morning ? 'Bitte in der Wohnung abholen' : 'Bitte in die Wohnung bringen'}
              busy={busy === 'customer_apartment'}
              onPress={() => call('customer_apartment', apartment.trip_dog_id)}
            />
          )}
          {toConfirm ? (
            <Btn
              big
              icon="thumbs-up"
              title="Bestätigen"
              busy={busy === 'customer_thumb'}
              onPress={() => call('customer_thumb', toConfirm.trip_dog_id)}
            />
          ) : confirmed ? (
            <T bold color={colors.primary}>
              Bestätigt, danke.
            </T>
          ) : atStation.length > 0 ? (
            <T small muted>
              Kurz vor der Ankunft bitten wir dich um eine Bestätigung.
            </T>
          ) : null}
          {atStation.length > 0 && (
            <>
              <T small muted>
                Treffpunkt: {first.station_label}
              </T>
              <CustomerMap station={{ lat: first.lat, lng: first.lng, label: first.station_label }} />
            </>
          )}
        </>
      )}
    </Card>
  );
}
