// Home der Dienstleister: oben die Tagesliste (heute oder der in der Woche angetippte Tag), darunter die Woche. Aenderungen werden gesammelt,
// mit "Speichern" fuer alle Dienstleister gesichert und mit "Veroeffentlichen" an die Kunden gegeben.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Btn, Badge, Chip, Grow, IconBtn, Row, Sheet, Spinner, T } from '@/components/ui';
import { DayEntrySheet, type Station } from '@/components/DayEntrySheet';
import { WeekTable, type Cell } from '@/components/WeekTable';
import { useAuth } from '@/lib/auth';
import { DRIVERS, driverOf } from '@/lib/drivers';
import { addDays, dayLabel, iso, longDay, mondayOf, parseIso, rangeLabel, shortDate, weekNo } from '@/lib/dates';
import { confirmDialog, notify } from '@/lib/dialog';
import { useLive } from '@/lib/live';
import {
  dropDone,
  isPresent,
  keyOf,
  rulesForDay,
  savedValues,
  toSave,
  usePending,
  viewRows,
  withChange,
  type DayRule,
  type PlanRow,
  type Rule,
  type Values,
} from '@/lib/plan';
import { supabase } from '@/lib/supabase';
import { PERIOD_LABEL, useTheme } from '@/lib/theme';

type Direction = 'morning' | 'afternoon';
type Cand = { dog_id: string; dog_name: string; station_label: string | null; handover: string };
type DayData = { day: string; morning: Cand[]; afternoon: Cand[]; trips: { direction: Direction; state: string; is_test: boolean }[] };
type Dog = { id: string; name: string; customer_id: string; address: string | null; home_station_id: string | null; handover_note: string | null };
type Vac = { customer_id: string; date_from: string; date_to: string };
type Closure = { date_from: string; date_to: string; note: string | null };
type WeekData = {
  monday: string;
  rows: PlanRow[];
  dogs: Dog[];
  rules: Rule[];
  dayRules: DayRule[];
  stations: Station[];
  vacations: Vac[];
  closures: Closure[];
  // Abweichungen von der Wochenregel, wer faehrt
  drivers: { day: string; driver: string }[];
  // Tage aller gespeicherten, noch nicht veroeffentlichten Eintraege (alle Wochen)
  draftDays: string[];
};

// Wohin an diesem Tag, in Kurzform fuer die Tagesliste: ohne Hausnummer, "Straße" abgekuerzt
const place = (c: Cand) =>
  c.handover === 'self'
    ? 'selbst'
    : c.handover === 'apartment'
      ? 'Wohnung'
      : (c.station_label ?? 'ohne Station')
          .replace(/ \d+\s?[a-z]?$/i, '')
          .replace(/straße/g, 'str.')
          .replace(/Straße/g, 'Str.');

const weekDays = (monday: string) => Array.from({ length: 5 }, (_, i) => iso(addDays(parseIso(monday), i)));
const mondayIso = (day: string) => iso(mondayOf(parseIso(day)));

export default function ProviderHome() {
  const router = useRouter();
  const { colors } = useTheme();
  const { session } = useAuth();
  const params = useLocalSearchParams<{ week?: string; t?: string }>();
  const [monday, setMonday] = useState<string | null>(null);
  const [today, setToday] = useState<DayData | null>(null);
  // In der Woche angetippter Tag. null: von selbst der heutige (am Wochenende der naechste Betriebstag)
  const [picked, setPicked] = useState<string | null>(null);
  const [choosingDriver, setChoosingDriver] = useState(false);
  const [week, setWeek] = useState<WeekData | null>(null);
  const [cell, setCell] = useState<Cell | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  // Im "+"-Fenster angehakte Hunde
  const [chosen, setChosen] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  // Fuer die Hoehe der Wochentabelle: sichtbare Hoehe und Beginn der Tabelle
  const [viewHeight, setViewHeight] = useState(0);
  const [tableTop, setTableTop] = useState(0);
  const { pending, pendingRef, update } = usePending(session?.user.id);

  // Aus der Urlaubsuebersicht direkt zu einer Woche springen
  useEffect(() => {
    if (params.week) setMonday(mondayIso(params.week));
    // t: derselbe Urlaub noch einmal angetippt springt wieder hin
  }, [params.week, params.t]);

  // Wird die App wieder geoeffnet, zaehlt wieder das aktuelle Datum. Nur kurz die Mitteilungen
  // herunterziehen zaehlt nicht, sonst springt die gewaehlte Woche weg.
  const left = useRef(false);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') left.current = true;
      if (state !== 'active' || !left.current) return;
      left.current = false;
      setPicked(null);
      setMonday(null);
    });
    return () => sub.remove();
  }, []);

  // Beim schnellen Blaettern darf eine spaete Antwort zur alten Wahl nichts ueberschreiben
  const pickedRef = useRef(picked);
  pickedRef.current = picked;
  const mondayRef = useRef(monday);
  mondayRef.current = monday;

  const loadDay = useCallback(async () => {
    const { data: home, error } = await supabase.rpc('home_day');
    if (error) return;
    const day = picked ?? (home as string);
    const [m, a, t] = await Promise.all([
      supabase.rpc('trip_candidates', { p_day: day, p_direction: 'morning' }),
      supabase.rpc('trip_candidates', { p_day: day, p_direction: 'afternoon' }),
      supabase.from('trips').select('direction, state, is_test').eq('day', day),
    ]);
    if (m.error || a.error || t.error || pickedRef.current !== picked) return;
    setToday({ day, morning: m.data as Cand[], afternoon: a.data as Cand[], trips: t.data as DayData['trips'] });
    setMonday((current) => current ?? mondayIso(day));
  }, [picked]);

  const loadWeek = useCallback(async () => {
    if (!monday) return;
    const friday = iso(addDays(parseIso(monday), 4));
    // Fuer "Verschieben" werden auch die Schliesstage der Folgewochen gebraucht
    const horizon = iso(addDays(parseIso(monday), 27));
    const [p, d, r, dr, s, v, c, n, fahrer] = await Promise.all([
      supabase.rpc('plan_rows', { p_from: monday, p_to: friday }),
      supabase.from('dogs').select('id, name, customer_id, address, home_station_id, handover_note').eq('active', true).order('name'),
      supabase.from('dog_rules').select('dog_id, period, handover, station_id'),
      supabase.from('dog_day_rules').select('dog_id, weekday, period, handover, station_id'),
      supabase.from('stations').select('id, label').eq('archived', false).eq('is_home', false).eq('is_custom', false).order('label'),
      supabase.from('vacations').select('customer_id, date_from, date_to').lte('date_from', friday).gte('date_to', monday),
      supabase.from('closures').select('date_from, date_to, note').lte('date_from', horizon).gte('date_to', monday).order('date_from'),
      supabase.from('week_entries').select('day').eq('published', false),
      supabase.from('day_drivers').select('day, driver').gte('day', monday).lte('day', friday),
    ]);
    if (p.error || d.error || n.error || mondayRef.current !== monday) return;
    const rows = p.data as PlanRow[];
    update((current) => dropDone(current, rows, weekDays(monday)));
    setWeek({
      monday,
      rows,
      dogs: d.data as Dog[],
      rules: (r.data as Rule[]) ?? [],
      dayRules: (dr.data as DayRule[]) ?? [],
      stations: (s.data as Station[]) ?? [],
      vacations: (v.data as Vac[]) ?? [],
      closures: (c.data as Closure[]) ?? [],
      drivers: (fahrer.data as WeekData['drivers']) ?? [],
      draftDays: ((n.data as { day: string }[]) ?? []).map((x) => x.day),
    });
  }, [monday, update]);

  const load = useCallback(async () => {
    await Promise.all([loadDay(), loadWeek()]);
  }, [loadDay, loadWeek]);

  // Speichert die andere Person, kommt das hier sofort an
  const live = useLive(load, ['week_entries', 'dogs', 'vacations', 'closures', 'trips', 'app_settings', 'day_drivers'], 15000);

  if (!today) return <Spinner />;

  // ---------- Tagesliste ----------
  // Je Richtung kann es mehrere Fahrten geben: eine laufende zaehlt vor den beendeten
  const stateOf = (d: Direction) => {
    // Beendete Testfahrten zaehlen nicht
    const states = today.trips.filter((t) => t.direction === d && !(t.is_test && t.state === 'done')).map((t) => t.state);
    return states.includes('running') ? 'running' : states.includes('done') ? 'done' : undefined;
  };
  const running = (['morning', 'afternoon'] as const).find((d) => stateOf(d) === 'running');
  const open = (d: Direction) => {
    setAsking(false);
    router.push(`/trip?direction=${d}&day=${today.day}`);
  };
  // Laeuft eine Fahrt, geht es direkt dorthin, sonst wird nach der Fahrtart gefragt
  const startPlanning = () => {
    if (running) open(running);
    else setAsking(true);
  };
  const date = parseIso(today.day);
  const isToday = today.day === iso(new Date());

  // Eine Liste fuer den ganzen Tag: jeder Hund einmal. Pfeil: frueh -> nachmittags
  const dayDogs = Array.from(new Map([...today.morning, ...today.afternoon].map((c) => [c.dog_id, c.dog_name])))
    .map(([id, name]) => {
      const m = today.morning.find((c) => c.dog_id === id);
      const a = today.afternoon.find((c) => c.dog_id === id);
      const where = m && a && place(m) !== place(a) ? `${place(m)} → ${place(a)}` : place((m ?? a)!);
      const note = week?.dogs.find((d) => d.id === id)?.handover_note;
      return { id, name, where, note };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  // ---------- Woche ----------
  const shownMonday = monday ?? mondayIso(today.day);
  const days = weekDays(shownMonday);
  const sunday = iso(addDays(parseIso(shownMonday), 6));
  const inShownWeek = (d: string) => d >= shownMonday && d <= sunday;
  const w = week?.monday === shownMonday ? week : null;
  const rows = w ? viewRows(w.rows, pending) : [];
  const rowOf = (dogId: string, d: string) => rows.find((r) => r.dog_id === dogId && r.day === d);
  const serverRow = (dogId: string, d: string) => w?.rows.find((r) => r.dog_id === dogId && r.day === d);
  const closed = (d: string) => !!week?.closures.some((c) => c.date_from <= d && c.date_to >= d);
  const vacationOf = (dogId: string, d: string) => {
    const customer = w?.dogs.find((x) => x.id === dogId)?.customer_id;
    return w?.vacations.find((v) => v.customer_id === customer && v.date_from <= d && v.date_to >= d);
  };
  const closureThisWeek = w?.closures.filter((c) => c.date_from <= days[4] && c.date_to >= days[0]) ?? [];
  const cellDog = cell && w?.dogs.find((d) => d.id === cell.dogId);
  const addable = adding ? (w?.dogs.filter((d) => !isPresent(rowOf(d.id, adding))) ?? []) : [];
  const thisMonday = mondayIso(iso(new Date()));
  // Wer an einem Tag faehrt: Abweichung aus der Datenbank, sonst die Wochenregel
  const driver = (d: string) => w?.drivers.find((x) => x.day === d)?.driver ?? driverOf(d);

  async function chooseDriver(day: string, name: string) {
    setChoosingDriver(false);
    const { error } =
      name === driverOf(day)
        ? await supabase.from('day_drivers').delete().eq('day', day)
        : await supabase.from('day_drivers').upsert({ day, driver: name });
    if (error) notify('Fehler', error.message);
    await load();
  }

  // ---------- Offene Aenderungen ----------
  const unsaved = Object.values(pending);
  const unsavedHere = unsaved.filter((c) => inShownWeek(c.day)).length;
  const draftDays = week?.draftDays ?? [];
  const draftsHere = draftDays.filter(inShownWeek).length;
  const otherWeeks = Array.from(new Set(draftDays.filter((d) => !inShownWeek(d)).map(mondayIso))).sort();
  const barVisible = unsaved.length > 0 || draftDays.length > 0;

  const edit = (dogId: string, d: string, target: Values | null) => update((p) => withChange(p, serverRow(dogId, d), dogId, d, target));
  const undo = (dogId: string, d: string) =>
    update((p) => {
      const next = { ...p };
      delete next[keyOf(dogId, d)];
      return next;
    });

  // "+" unter einem Tag. Wurde der Hund gerade erst gestrichen, wird nur diese Streichung zurueckgenommen.
  function add(dogId: string, d: string) {
    const row = rowOf(dogId, d);
    if (row?.w_status === 'removed' && row.unsaved) undo(dogId, d);
    else if (row?.w_status === 'removed' && row.draft) edit(dogId, d, null);
    else edit(dogId, d, { ...savedValues(undefined), status: 'registered' });
  }

  const closeAdding = () => {
    setAdding(null);
    setChosen([]);
  };

  function addChosen(d: string) {
    for (const dogId of chosen) add(dogId, d);
    closeAdding();
  }

  // Auf einen anderen Tag: am alten Tag gestrichen, am neuen eingetragen
  async function move(dogId: string, from: string, to: string) {
    let target = serverRow(dogId, to);
    if (!days.includes(to)) {
      const { data, error } = await supabase.rpc('plan_rows', { p_from: to, p_to: to });
      if (error) return notify('Fehler', error.message);
      target = (data as PlanRow[]).find((r) => r.dog_id === dogId);
    }
    const values = savedValues(rowOf(dogId, from));
    update((p) => {
      const there = viewRows(target ? [target] : [], p).find((r) => r.dog_id === dogId && r.day === to);
      const next = withChange(p, serverRow(dogId, from), dogId, from, { ...values, status: 'removed' });
      return there?.w_status === 'registered' ? next : withChange(next, target, dogId, to, { ...values, status: 'registered' });
    });
  }

  async function save(force = false) {
    const sent = Object.entries(pendingRef.current);
    if (!sent.length) return;
    setSaving(true);
    const { data, error } = await supabase.rpc('save_plan', { p_changes: sent.map(([, c]) => toSave(c)), p_force: force });
    if (error) {
      setSaving(false);
      return notify('Speichern nicht möglich', error.message);
    }
    const conflicts = (data ?? []) as { dog_id: string; day: string }[];
    if (!conflicts.length) {
      update((p) => {
        const next = { ...p };
        for (const [key, c] of sent) {
          if (next[key] === c) delete next[key];
          // waehrend des Speicherns weiter geaendert: baut jetzt auf dem Gespeicherten auf
          else if (next[key]) next[key] = { ...next[key], base: c.target ?? c.published };
        }
        return next;
      });
    }
    await load();
    setSaving(false);
    if (conflicts.length) {
      const list = conflicts
        .map((x) => `${week?.dogs.find((d) => d.id === x.dog_id)?.name ?? 'Hund'} (${dayLabel(parseIso(x.day))})`)
        .join(', ');
      confirmDialog(
        'Inzwischen anders gespeichert',
        `Jemand anderes hat das geändert: ${list}.\n\nNoch ist nichts gespeichert. Mit deinem Stand überschreiben? Sonst den Hund antippen und deine Änderung zurücknehmen.`,
        'Überschreiben',
        () => save(true),
        true,
      );
    }
  }

  async function publish() {
    setPublishing(true);
    const { error } = await supabase.rpc('publish_days', { p_from: shownMonday, p_to: sunday });
    if (error) notify('Fehler', error.message);
    await load();
    setPublishing(false);
  }

  function discard() {
    if (unsaved.length) {
      confirmDialog('Ungespeicherte Änderungen verwerfen?', 'Gespeichertes bleibt erhalten.', 'Verwerfen', () => update(() => ({})), true);
    } else {
      confirmDialog(
        'Gespeicherte Änderungen dieser Woche verwerfen?',
        'Die Woche geht zurück auf den veröffentlichten Stand, auch für alle anderen Dienstleister.',
        'Verwerfen',
        async () => {
          const { error } = await supabase.rpc('discard_days', { p_from: shownMonday, p_to: sunday });
          if (error) notify('Fehler', error.message);
          await load();
        },
        true,
      );
    }
  }

  const link = (title: string, onPress: () => void) => (
    <Pressable key={title} accessibilityRole="button" onPress={onPress} hitSlop={8}>
      <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '700' }}>{title}</Text>
    </Pressable>
  );
  const count = dayDogs.length;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        onLayout={(e) => setViewHeight(e.nativeEvent.layout.height)}
        contentContainerStyle={{ padding: 12, paddingTop: 4, paddingBottom: 6, gap: 6, width: '100%', maxWidth: 720, alignSelf: 'center' }}
        refreshControl={<RefreshControl refreshing={live.refreshing} onRefresh={live.onRefresh} tintColor={colors.primary} />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 28, fontWeight: '800', color: colors.text }}>
              {longDay(date)}, {shortDate(date)}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.primary }}>
              {count} {count === 1 ? 'Hund' : 'Hunde'}
              {isToday ? ' heute' : ''}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Es fährt ${driver(today.day)}. Ändern`}
              onPress={() => setChoosingDriver(true)}
              hitSlop={8}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Ionicons name="car-outline" size={18} color={colors.primary} />
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{driver(today.day)}</Text>
              <Ionicons name="chevron-down" size={16} color={colors.primary} />
            </Pressable>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={running ? 'Laufende Fahrt öffnen' : 'Route planen'}
            onPress={startPlanning}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              minHeight: 44,
              paddingHorizontal: 18,
              borderRadius: 22,
              backgroundColor: colors.primary,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Ionicons name="navigate" size={18} color={colors.onPrimary} />
            <Text style={{ color: colors.onPrimary, fontSize: 15, fontWeight: '700' }}>{running ? 'Fahrt läuft' : 'Route'}</Text>
          </Pressable>
        </View>

        <View style={{ backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line, paddingVertical: 3, paddingHorizontal: 10, gap: 4 }}>
          {(stateOf('morning') || stateOf('afternoon')) && (
            <Row wrap>
              {(['morning', 'afternoon'] as const).map((d) =>
                stateOf(d) === 'running' ? (
                  <Badge key={d} text={`${PERIOD_LABEL[d]} läuft`} background={colors.primary} color={colors.onPrimary} />
                ) : stateOf(d) === 'done' ? (
                  <Badge key={d} text={`${PERIOD_LABEL[d]} beendet`} />
                ) : null,
              )}
              {stateOf('morning') === 'done' && link('Morgenfahrt ansehen', () => open('morning'))}
            </Row>
          )}
          {dayDogs.length === 0 && <T muted>Keine Hunde eingetragen.</T>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {dayDogs.map((dog, i) => (
              <View key={dog.id} style={{ width: '50%', paddingRight: 8, paddingVertical: 2, borderTopWidth: i < 2 ? 0 : 1, borderTopColor: colors.line }}>
                <Text numberOfLines={1} style={{ fontSize: 15, color: colors.text }}>
                  <Text style={{ fontWeight: '700' }}>{dog.name}</Text>
                  <Text style={{ fontSize: 12, color: colors.muted }}>  {dog.where}</Text>
                </Text>
                {dog.note ? (
                  <Text numberOfLines={2} style={{ fontSize: 12, fontWeight: '600', color: colors.primary }}>
                    {dog.note}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: -4 }}>
          <IconBtn icon="chevron-back" label="Woche zurück" onPress={() => setMonday(iso(addDays(parseIso(shownMonday), -7)))} />
          <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
              KW {weekNo(parseIso(shownMonday))} · {shortDate(parseIso(days[0]))} – {shortDate(parseIso(days[4]))}
              {parseIso(days[0]).getFullYear() !== new Date().getFullYear() ? ` ${parseIso(days[0]).getFullYear()}` : ''}
            </Text>
            {(shownMonday !== thisMonday || picked !== null) &&
              link('Heute', () => {
                setPicked(null);
                setMonday(thisMonday);
              })}
          </View>
          <IconBtn icon="chevron-forward" label="Woche vor" onPress={() => setMonday(iso(addDays(parseIso(shownMonday), 7)))} />
        </View>

        {closureThisWeek.map((c) => (
          <T key={c.date_from} small bold>
            Geschlossen: {rangeLabel(c.date_from, c.date_to)}
            {c.note ? `, ${c.note}` : ''}
          </T>
        ))}

        {w ? (
          <View style={{ gap: 4 }} onLayout={(e) => setTableTop(e.nativeEvent.layout.y)}>
            <WeekTable
              // Platz bis zum unteren Rand, abzueglich Legende
              height={viewHeight && tableTop ? viewHeight - tableTop - 40 : undefined}
              days={days}
              today={today.day}
              driver={driver}
              onDay={setPicked}
              dogs={w.dogs}
              rows={rows}
              closed={closed}
              onVacation={(dogId, d) => !!vacationOf(dogId, d)}
              onPress={setCell}
              onAdd={setAdding}
            />
            <Text style={{ fontSize: 11, color: colors.muted, textAlign: 'center' }}>
              Gestrichelt: nicht gespeichert · Gelb: nicht veröffentlicht · Grau: abgesagt · U: Urlaub · *: abweichend
            </Text>
          </View>
        ) : (
          <T muted>Woche wird geladen.</T>
        )}
      </ScrollView>

      {barVisible && (
        <View style={{ backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 12, paddingVertical: 6, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            {unsaved.length > 0 && <Badge text={`${unsaved.length} nicht gespeichert`} />}
            {draftsHere > 0 && <Badge text={`${draftsHere} noch nicht veröffentlicht`} background={colors.draftBg} color={colors.draftText} />}
            {otherWeeks.map((m) => link(`KW ${weekNo(parseIso(m))} noch offen`, () => setMonday(m)))}
            <View style={{ flex: 1 }} />
            {(unsaved.length > 0 || draftsHere > 0) && link('Verwerfen', discard)}
          </View>
          <Row>
            <Grow>
              <Btn
                small
                kind={unsaved.length ? 'primary' : 'secondary'}
                title="Speichern"
                icon="save-outline"
                busy={saving}
                disabled={!unsaved.length}
                onPress={() => save()}
              />
            </Grow>
            <Grow>
              <Btn
                small
                kind={draftsHere && !unsavedHere ? 'primary' : 'secondary'}
                title="Veröffentlichen"
                icon="send-outline"
                busy={publishing}
                disabled={!draftsHere || unsavedHere > 0 || saving}
                onPress={publish}
              />
            </Grow>
          </Row>
        </View>
      )}

      {cell && cellDog && w && (
        <DayEntrySheet
          dog={cellDog}
          day={cell.day}
          row={rowOf(cell.dogId, cell.day)}
          rules={rulesForDay(parseIso(cell.day), w.rules, w.dayRules)}
          stations={w.stations}
          vacation={vacationOf(cell.dogId, cell.day)}
          closed={closed}
          onDay={(day) => setCell({ ...cell, day })}
          onEdit={(target) => edit(cell.dogId, cell.day, target)}
          onUndo={() => undo(cell.dogId, cell.day)}
          onMove={(to) => move(cell.dogId, cell.day, to)}
          onClose={() => setCell(null)}
        />
      )}

      <Sheet visible={!!adding} onClose={closeAdding} title={adding ? `Hinzufügen am ${dayLabel(parseIso(adding))}` : ''}>
        {adding && closed(adding) && <T bold>An diesem Tag ist geschlossen.</T>}
        {adding && addable.length === 0 && <T muted>Alle Hunde sind an diesem Tag schon eingetragen.</T>}
        <Row wrap>
          {adding &&
            addable.map((d) => {
              const row = rowOf(d.id, adding);
              const justRemoved = row?.w_status === 'removed' && (row.unsaved || row.draft);
              return (
                <Chip
                  key={d.id}
                  title={`${d.name}${vacationOf(d.id, adding) ? ' (Urlaub)' : ''}${justRemoved ? ' (gerade gestrichen)' : ''}`}
                  active={chosen.includes(d.id)}
                  onPress={() => setChosen((c) => (c.includes(d.id) ? c.filter((x) => x !== d.id) : [...c, d.id]))}
                />
              );
            })}
        </Row>
        {adding && addable.length > 0 && (
          <Btn
            title={chosen.length === 0 ? 'Hunde antippen' : chosen.length === 1 ? '1 Hund hinzufügen' : `${chosen.length} Hunde hinzufügen`}
            icon="add"
            disabled={chosen.length === 0}
            onPress={() => addChosen(adding)}
          />
        )}
      </Sheet>

      <Sheet visible={choosingDriver} onClose={() => setChoosingDriver(false)} title={`Wer fährt am ${dayLabel(date)}?`}>
        {DRIVERS.map((name) => (
          <Btn key={name} kind={driver(today.day) === name ? 'primary' : 'secondary'} title={name} onPress={() => chooseDriver(today.day, name)} />
        ))}
      </Sheet>

      <Sheet visible={asking} onClose={() => setAsking(false)} title="Welche Fahrt?">
        <Btn big title="Morgenfahrt" onPress={() => open('morning')} />
        <Btn big kind="secondary" title="Nachmittagsfahrt" onPress={() => open('afternoon')} />
      </Sheet>
    </SafeAreaView>
  );
}
