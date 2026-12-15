// Home der Kunden (mit Fahrer je Tag unter dem Datum): oben die laufende Fahrt und Schliesszeiten, darunter die Woche (nur lesen), umschaltbar auf die naechste.
// Der eigene Hund hat eine eigene, groessere Zeile (gruen) mit dem Ort fuer morgens und nachmittags, darunter die
// anderen Hunde. Antippen zeigt den eigenen Tag ausfuehrlich.
// Alles zeigt nur den veroeffentlichten Stand.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CustomerMap } from '@/components/CustomerMap';
import { Badge, Btn, Card, Grow, H2, Row, Screen, Sheet, Spinner, T } from '@/components/ui';
import { addDays, currentWeekMonday, dayLabel, iso, parseIso, rangeLabel, shortDate, shortDay, timeLabel, weekNo } from '@/lib/dates';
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

type Week = { monday: string; rows: WeekRow[]; places: Place[]; drivers: Record<string, string> };

const names = (rows: TripRow[]) => rows.map((r) => r.dog_name).join(' und ');

export default function CustomerHome() {
  const [trips, setTrips] = useState<TripRow[]>([]);
  const [weeks, setWeeks] = useState<Week[] | null>(null);
  // 0 = diese Woche, 1 = naechste
  const [offset, setOffset] = useState(0);
  const [closures, setClosures] = useState<Closure[]>([]);
  const [dogs, setDogs] = useState<string[] | null>(null);
  const [updated, setUpdated] = useState<string | null>(null);
  // Angetippter Tag des eigenen Hundes
  const [detail, setDetail] = useState<Place | null>(null);

  const load = useCallback(async () => {
    // Diese und die kommende Woche (mehr gibt die Datenbank Kunden nicht)
    const mondays = [0, 7].map((n) => iso(addDays(currentWeekMonday(), n)));
    const [t, c, d, u, ...w] = await Promise.all([
      supabase.rpc('my_trip_status'),
      // ab Wochenanfang, damit auch schon vergangene Tage der Woche als "zu" erscheinen
      supabase.from('closures').select('*').gte('date_to', mondays[0]).lte('date_from', iso(addDays(new Date(), 28))).order('date_from'),
      supabase.rpc('my_dogs'),
      supabase.from('app_settings').select('value').eq('key', 'published_at').maybeSingle(),
      ...mondays.map((p_monday) =>
        Promise.all([supabase.rpc('customer_week', { p_monday }), supabase.rpc('my_week_places', { p_monday }), supabase.rpc('my_week_drivers', { p_monday })]),
      ),
    ] as const);
    if (!t.error) setTrips((t.data as TripRow[]) ?? []);
    if (!c.error) setClosures((c.data as Closure[]) ?? []);
    if (!d.error) setDogs(((d.data as { name: string }[]) ?? []).map((x) => x.name));
    if (!u.error) setUpdated((u.data as { value: string } | null)?.value ?? null);
    const loaded = w as unknown as [{ data: unknown; error: unknown }, { data: unknown }, { data: unknown }][];
    if (loaded.every(([week]) => !week.error)) {
      setWeeks(
        loaded.map(([week, places, drivers], i) => ({
          monday: mondays[i],
          rows: (week.data as WeekRow[]) ?? [],
          places: (places.data as Place[]) ?? [],
          drivers: Object.fromEntries(((drivers.data as { day: string; driver: string }[]) ?? []).map((d) => [d.day, d.driver])),
        })),
      );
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

      {closures.filter((c) => c.date_to >= iso(new Date())).map((c) => (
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
          <WeekSwitch value={offset} onChange={setOffset} />
          <WeekCard week={weeks[offset]} dogs={dogs ?? []} closed={closed} onDetail={setDetail} />
          <T small muted center>
            Tippe auf einen Tag in deiner Zeile für alle Einzelheiten.
          </T>
        </>
      )}
      <DayDetail place={detail} onClose={() => setDetail(null)} />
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

function WeekSwitch({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card }}>
      {['Diese Woche', 'Nächste Woche'].map((title, i) => (
        <Pressable
          key={title}
          accessibilityRole="button"
          accessibilityState={{ selected: value === i }}
          onPress={() => onChange(i)}
          style={{ flex: 1, minHeight: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: value === i ? colors.primary : 'transparent' }}
        >
          <Text style={{ color: value === i ? colors.onPrimary : colors.text, fontSize: 15, fontWeight: '700' }}>{title}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// Montag bis Freitag in Spalten: oben je eigenem Hund eine Zeile, darunter die anderen nach Namen.
function WeekCard({
  week,
  dogs,
  closed,
  onDetail,
}: {
  week: Week;
  dogs: string[];
  closed: (day: string) => boolean;
  onDetail: (place: Place) => void;
}) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const today = iso(new Date());
  const days = Array.from({ length: 5 }, (_, i) => iso(addDays(parseIso(week.monday), i)));
  const cell = { flex: 1, marginHorizontal: 2 } as const;
  const row = { flexDirection: 'row', paddingHorizontal: 4 } as const;

  return (
    <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 }}>
        <Text accessibilityRole="header" style={{ color: colors.muted, fontSize: 13, fontWeight: '600', flexGrow: 1, textAlign: 'center' }}>
          KW {weekNo(parseIso(week.monday))} · {shortDate(parseIso(days[0]))} bis {shortDate(parseIso(days[4]))}
        </Text>
      </View>

      <View style={row}>
        {days.map((day) => {
          const isToday = day === today;
          return (
            <View key={day} style={[cell, { alignItems: 'center', paddingVertical: 6, borderRadius: 10, backgroundColor: isToday ? colors.primary : 'transparent' }]}>
              <Text style={{ color: isToday ? colors.onPrimary : colors.muted, fontSize: 12, fontWeight: '600' }}>{shortDay(parseIso(day))}</Text>
              <Text style={{ color: isToday ? colors.onPrimary : colors.text, fontSize: 17, fontWeight: '800' }}>{parseIso(day).getDate()}.</Text>
              {week.drivers[day] && !closed(day) ? (
                <View accessible accessibilityLabel={`Es fährt ${week.drivers[day]}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 2 }}>
                  <Ionicons name="car-outline" size={11} color={isToday ? colors.onPrimary : colors.muted} />
                  <Text style={{ color: isToday ? colors.onPrimary : colors.muted, fontSize: 11, fontWeight: '600' }}>{week.drivers[day]}</Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      {dogs.map((dog) => (
        <View key={dog}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 }}>
            <Ionicons name="paw" size={15} color={colors.own} />
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>{dog}</Text>
          </View>
          <View style={row}>
            {days.map((day) => {
              const entry = week.rows.find((r) => r.own && r.day === day && r.dog_name === dog);
              const place = week.places.find((x) => x.day === day && x.dog_name === dog);
              const cancelled = entry?.status === 'cancelled_billed';
              const there = !!entry && !cancelled;
              const color = there ? colors.onOwn : colors.cancelledText;
              const morning = there && place ? shortPlace(place.morning_handover, place.morning_station) : null;
              const afternoon = there && place ? shortPlace(place.afternoon_handover, place.afternoon_station) : null;
              return (
                <Pressable
                  key={day}
                  accessible
                  accessibilityRole={place ? 'button' : undefined}
                  accessibilityLabel={`${dog}, ${dayLabel(parseIso(day))}: ${
                    there ? `dabei${morning ? `, morgens ${morning}, nachmittags ${afternoon}` : ''}` : cancelled ? 'abgesagt' : 'nicht dabei'
                  }`}
                  disabled={!place}
                  onPress={() => place && onDetail(place)}
                  style={({ pressed }) => [
                    cell,
                    {
                      minHeight: 92 * Math.max(1, fontScale),
                      borderRadius: 10,
                      alignItems: 'center',
                      justifyContent: 'center',
                      paddingVertical: 6,
                      paddingHorizontal: 1,
                      backgroundColor: there ? colors.own : cancelled ? colors.cancelledBg : colors.bg,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  {there ? (
                    <>
                      <Short icon="sunny" value={morning ?? 'dabei'} color={color} />
                      {afternoon !== null && (
                        <>
                          <View style={{ height: 1, alignSelf: 'stretch', marginHorizontal: 8, marginVertical: 5, backgroundColor: color, opacity: 0.35 }} />
                          <Short icon="moon" value={afternoon} color={color} />
                        </>
                      )}
                    </>
                  ) : (
                    <Text style={{ color: colors.cancelledText, fontSize: 11 }}>{cancelled ? 'abgesagt' : closed(day) ? 'zu' : '–'}</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}

      <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '600', paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4, borderTopWidth: 0 }}>
        Auch dabei
      </Text>
      <View style={[row, { paddingBottom: 8 }]}>
        {days.map((day) => {
          const others = week.rows.filter((r) => !r.own && r.day === day).sort((a, b) => a.dog_name.localeCompare(b.dog_name));
          return (
            <View key={day} style={[cell, { gap: 3 }]}>
              {others.length === 0 && (
                <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>{closed(day) ? 'zu' : '–'}</Text>
              )}
              {others.map((r) => (
                <View key={r.dog_name} style={{ minHeight: 26 * Math.max(1, fontScale), borderRadius: 6, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color: colors.muted, fontSize: r.dog_name.length > 7 ? 11 : 12.5 }}>
                    {r.dog_name}
                  </Text>
                </View>
              ))}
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

// Kurzform fuer die schmale Spalte: Strasse ohne Hausnummer, "Strasse" abgekuerzt
const shortPlace = (handover: Handover, station: string | null) => {
  if (handover === 'apartment') return 'Wohnung';
  if (handover === 'self') return 'selbst';
  if (!station) return 'offen';
  return station.replace(/\s+\d+\s*[a-z]?$/i, '').replace(/(s)traße\b/gi, '$1tr.');
};

function Short({ icon, value, color }: { icon: 'sunny' | 'moon'; value: string; color: string }) {
  return (
    <View style={{ alignItems: 'center', alignSelf: 'stretch' }}>
      <Ionicons name={icon} size={11} color={color} style={{ opacity: 0.85 }} />
      <Text numberOfLines={3} style={{ color, fontSize: 10.5, lineHeight: 13, fontWeight: '700', textAlign: 'center' }}>
        {value}
      </Text>
    </View>
  );
}

// Ein Tag des eigenen Hundes ausfuehrlich
function DayDetail({ place, onClose }: { place: Place | null; onClose: () => void }) {
  const { colors } = useTheme();
  const line = (icon: 'sunny-outline' | 'moon-outline', title: string, text: string) => (
    <Card>
      <Row>
        <Ionicons name={icon} size={24} color={colors.primary} />
        <Grow>
          <T small muted>
            {title}
          </T>
          <T bold>{text}</T>
        </Grow>
      </Row>
    </Card>
  );
  return (
    <Sheet visible={!!place} onClose={onClose} title={place ? `${place.dog_name}, ${dayLabel(parseIso(place.day))}` : ''}>
      {place &&
        (place.status === 'cancelled_billed' ? (
          <T>Dieser Tag ist abgesagt.</T>
        ) : (
          <>
            {line('sunny-outline', 'Morgens', placeText('morning', place.morning_handover, place.morning_station, place.dog_name))}
            {line('moon-outline', 'Nachmittags', placeText('afternoon', place.afternoon_handover, place.afternoon_station, place.dog_name))}
          </>
        ))}
    </Sheet>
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
