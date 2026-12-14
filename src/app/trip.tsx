// Routenplanung und Fahrbildschirm
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Location from 'expo-location';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { AddressSheet, type Place } from '@/components/AddressSheet';
import { DriveMap } from '@/components/DriveMap';
import type { DriveMapHandle } from '@/components/driveMapTypes';
import { RouteMap } from '@/components/RouteMap';
import { Btn, Card, Chip, Dropdown, Grow, H2, IconBtn, Row, Screen, Sheet, Spinner, SwitchRow, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { confirmDialog, notify } from '@/lib/dialog';
import { dayLabel, iso, parseIso, timeLabel } from '@/lib/dates';
import { useLive } from '@/lib/live';
import { askAlwaysLocationOnce } from '@/lib/locationPermission';
import { bestLeg, planRoute, type Leg, type RouteSource } from '@/lib/route';
import { supabase } from '@/lib/supabase';
import { PERIOD_LABEL, useTheme } from '@/lib/theme';
import { startTracking, stopTracking, stopTrackingFor } from '@/lib/tracking';
import { apartmentExtra, distKm, type Pt } from '@/lib/trip';
import { arriveStop, isConfirmed, loadStops, recomputeEtas, type RunStop, type Trip } from '@/lib/tripOps';

type Direction = 'morning' | 'afternoon';
type Cand = {
  dog_id: string;
  dog_name: string;
  customer_id: string;
  station_id: string | null;
  station_label: string | null;
  lat: number | null;
  lng: number | null;
  handover: 'station' | 'apartment' | 'self';
  apartment_minutes: number;
};
type PlanStop = Pt & { station_id: string; label: string; dogs: Cand[]; extra: number };
type Point = Place & { is_end: boolean; is_custom: boolean };

const NEW_ADDRESS = 'new';

async function currentPosition(): Promise<Pt | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const p = await Location.getCurrentPositionAsync({});
    return { lat: p.coords.latitude, lng: p.coords.longitude };
  } catch {
    return null;
  }
}

async function loadPlaces() {
  const { data } = await supabase.from('stations').select('id, label, address, lat, lng, is_end, is_custom').eq('archived', false).eq('is_home', false).order('label');
  return (data as Point[]) ?? [];
}

export default function TripScreen() {
  const params = useLocalSearchParams<{ direction?: string; day?: string }>();
  const direction: Direction = params.direction === 'afternoon' ? 'afternoon' : 'morning';
  const today = iso(new Date());
  const day = params.day || today;
  const { session } = useAuth();

  const [trip, setTrip] = useState<Trip | null | undefined>(undefined);
  const [stops, setStops] = useState<RunStop[]>([]);
  // Nach einer beendeten Fahrt eine weitere planen
  const [again, setAgain] = useState(false);

  const load = useCallback(async () => {
    // Die zuletzt gestartete Fahrt dieser Richtung (eine laufende ist immer die neueste)
    const { data, error } = await supabase
      .from('trips')
      .select('*')
      .eq('day', day)
      .eq('direction', direction)
      // Beendete Testfahrten werden nicht mehr angezeigt
      .or('is_test.eq.false,state.eq.running')
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return;
    const t = (data as Trip | null) ?? null;
    if (t) {
      const s = await loadStops(t.id);
      if (s) setStops(s);
    } else setStops([]);
    setTrip(t);
  }, [day, direction]);

  useLive(load, ['trips', 'trip_stops', 'trip_dogs'], 8000);

  const title = `${PERIOD_LABEL[direction]} ${dayLabel(parseIso(day))}`;

  if (trip === undefined) return <Spinner />;
  return (
    <>
      <Stack.Screen options={{ title }} />
      {trip?.state === 'running' ? (
        // Standort, Navigation und Weiterschalten gibt es nur auf dem Handy der Person, die faehrt
        trip.driver_id === session?.user.id ? (
          <Drive trip={trip} stops={stops} reload={load} />
        ) : (
          <Watch trip={trip} stops={stops} reload={load} />
        )
      ) : trip?.state === 'done' && !again ? (
        <Done trip={trip} stops={stops} onAgain={() => setAgain(true)} />
      ) : (
        <Planning
          day={day}
          direction={direction}
          isToday={day === today}
          onStarted={async () => {
            await load();
            setAgain(false);
          }}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------- Planung

function Planning({ day, direction, isToday, onStarted }: { day: string; direction: Direction; isToday: boolean; onStarted: () => Promise<void> }) {
  const [points, setPoints] = useState<Point[]>([]);
  const [candidates, setCandidates] = useState<Cand[] | null>(null);
  const [endId, setEndId] = useState<string | null>(null);
  // Start ist immer der aktuelle Standort
  const [here, setHere] = useState<Pt | null>(null);
  const [noLocation, setNoLocation] = useState(false);
  // Zusaetzliche Punkte ohne Hunde
  const [extras, setExtras] = useState<Place[]>([]);
  const [adding, setAdding] = useState<'end' | 'stop' | null>(null);
  // Nur fuer diese Fahrt herausgenommene Hunde (Wochenplan und Regeln bleiben unveraendert)
  const [skipped, setSkipped] = useState<string[]>([]);
  // Von Hand gewaehlte Reihenfolge, bleibt beim Entfernen und Hinzufuegen erhalten
  const order = useRef<string[] | null>(null);
  const [plan, setPlan] = useState<PlanStop[]>([]);
  const [etas, setEtas] = useState<Date[]>([]);
  const [source, setSource] = useState<RouteSource>('estimate');
  const [manual, setManual] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState(false);
  const [line, setLine] = useState<string | null>(null);
  const [bigMap, setBigMap] = useState(false);
  const { height } = useWindowDimensions();
  const { colors } = useTheme();
  const request = useRef(0);

  const load = useCallback(async () => {
    const [c, s] = await Promise.all([supabase.rpc('trip_candidates', { p_day: day, p_direction: direction }), loadPlaces()]);
    if (c.error) return notify('Fehler', c.error.message);
    setCandidates((prev) => {
      const next = (c.data as Cand[]) ?? [];
      return prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
    });
    setPoints(s);
  }, [day, direction]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const locate = useCallback(async () => {
    setNoLocation(false);
    const p = await currentPosition();
    if (p) setHere(p);
    else setNoLocation(true);
  }, []);
  useEffect(() => {
    locate();
  }, [locate]);

  const start = here ? { ...here, label: 'Aktueller Standort' } : null;
  const end = points.find((p) => p.id === endId) ?? null;

  // Stationen mit ihren Hunden. Selbstabholer und Hunde ohne Station sind nicht in der Route.
  const group = useCallback((): PlanStop[] => {
    const by = new Map<string, PlanStop>();
    for (const c of candidates ?? []) {
      if (c.handover === 'self' || !c.station_id || c.lat == null || c.lng == null || skipped.includes(c.dog_id)) continue;
      const stop = by.get(c.station_id) ?? { station_id: c.station_id, label: c.station_label ?? '', lat: c.lat, lng: c.lng, dogs: [], extra: 0 };
      stop.dogs.push(c);
      stop.extra = apartmentExtra(stop.dogs);
      by.set(c.station_id, stop);
    }
    for (const e of extras) {
      if (!by.has(e.id)) by.set(e.id, { station_id: e.id, label: e.label, lat: e.lat, lng: e.lng, dogs: [], extra: 0 });
    }
    return [...by.values()];
  }, [candidates, extras, skipped]);

  const calculate = useCallback(async (list: PlanStop[], from: Pt, to: Pt, optimize: boolean) => {
    const me = ++request.current;
    setCalculating(true);
    const r = await planRoute(from, to, list, optimize);
    if (me !== request.current) return;
    setPlan(r.ordered);
    setEtas(r.etas);
    setSource(r.source);
    setLine(r.polyline);
    setCalculating(false);
  }, []);

  // Sobald Start, Ziel und Hunde bekannt sind: beste Reihenfolge vorschlagen
  const startKey = start ? `${start.lat},${start.lng}` : '';
  const endKey = end ? `${end.lat},${end.lng}` : '';
  useEffect(() => {
    if (!start || !end || candidates === null) return;
    const kept = order.current;
    const list = group();
    const at = (id: string) => (kept!.includes(id) ? kept!.indexOf(id) : kept!.length);
    if (kept) list.sort((a, b) => at(a.station_id) - at(b.station_id));
    calculate(list, start, end, !kept);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startKey, endKey, group, calculate]);

  async function picked(place: Place) {
    const target = adding;
    setAdding(null);
    setPoints(await loadPlaces());
    if (target === 'end') setEndId(place.id);
    else setExtras((list) => (list.some((e) => e.id === place.id) ? list : [...list, place]));
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (!start || !end || j < 0 || j >= plan.length) return;
    const list = [...plan];
    [list[i], list[j]] = [list[j], list[i]];
    setPlan(list);
    setLine(null);
    setManual(true);
    order.current = list.map((s) => s.station_id);
    calculate(list, start, end, false);
  }

  function remove(stop: PlanStop) {
    if (stop.dogs.length === 0) setExtras(extras.filter((e) => e.id !== stop.station_id));
    else setSkipped([...skipped, ...stop.dogs.map((d) => d.dog_id)]);
  }

  async function startTrip() {
    if (!start || !end) return;
    setBusy(true);
    // Zeiten ab jetzt und ab dem jetzigen Standort rechnen, die Reihenfolge bleibt wie angezeigt
    const from = (await currentPosition()) ?? start;
    const fresh = await planRoute(from, end, plan, false);
    const { error } = await supabase.rpc('start_trip', {
      p_day: day,
      p_direction: direction,
      p_test: test,
      p_start_label: start.label,
      p_start_lat: from.lat,
      p_start_lng: from.lng,
      p_end_label: end.label,
      p_end_lat: end.lat,
      p_end_lng: end.lng,
      p_stops: fresh.ordered.map((s, i) => ({
        station_id: s.station_id,
        eta: fresh.etas[i].toISOString(),
        dogs: s.dogs.map((d) => ({ dog_id: d.dog_id, handover: d.handover, apartment_minutes: d.apartment_minutes })),
      })),
    });
    if (error) notify('Start nicht möglich', error.message);
    await onStarted();
    setBusy(false);
  }

  if (candidates === null) return <Spinner />;
  const self = candidates.filter((c) => c.handover === 'self').map((c) => c.dog_name);
  const noStation = candidates.filter((c) => c.handover !== 'self' && !c.station_id).map((c) => c.dog_name);
  const ends = points.filter((p) => p.is_end || p.is_custom);
  const left = candidates.filter((c) => skipped.includes(c.dog_id));

  // Die Karte steht fest ueber der Liste, damit Schieben und Zoomen nicht die Seite scrollt
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {start && end && plan.length > 0 && (
        <>
          <View style={{ height: Math.round(height * (bigMap ? 0.68 : 0.36)) }}>
            <RouteMap
              start={start}
              stops={plan.map((s) => ({ lat: s.lat, lng: s.lng, label: s.label, dogs: s.dogs.map((d) => d.dog_name).join(', ') }))}
              end={end}
              line={line}
            />
          </View>
          <Btn kind="ghost" title={bigMap ? 'Karte verkleinern' : 'Karte vergrößern'} icon={bigMap ? 'contract' : 'expand'} onPress={() => setBigMap(!bigMap)} />
        </>
      )}
    <Screen>
      <T small muted>
        Start: {here ? 'aktueller Standort' : noLocation ? 'Standort nicht gefunden' : 'Standort wird gesucht.'}
      </T>
      {noLocation && (
        <>
          <T>Bitte den Standort für die App erlauben.</T>
          <Btn kind="secondary" title="Standort erneut suchen" icon="locate" onPress={locate} />
        </>
      )}
      <Dropdown
        label="Ziel"
        value={endId ?? ''}
        options={[...ends.map((p) => ({ value: p.id, title: p.label })), { value: NEW_ADDRESS, title: 'Eigene Adresse eingeben' }]}
        onChange={(id) => (id === NEW_ADDRESS ? setAdding('end') : setEndId(id))}
      />

      {!end && <T muted>Wähle das Ziel, dann wird die Route vorgeschlagen.</T>}
      {start && end && (
        <>
          <H2>{manual ? 'Reihenfolge (von Hand)' : 'Vorgeschlagene Route'}</H2>
          <T small muted>
            {calculating
              ? 'Route wird berechnet.'
              : source === 'google'
                ? 'Berechnet mit aktuellen Verkehrsdaten.'
                : 'Näherung ohne Verkehrsdaten (Reihenfolge nach Entfernung, Zeiten geschätzt).'}
          </T>
          {plan.length === 0 && !calculating && <T muted>Für diese Fahrt gibt es keinen Stopp.</T>}
          {plan.map((s, i) => (
            <Card key={s.station_id}>
              <Row>
                <Grow>
                  <T bold>
                    {i + 1}. {s.label}
                  </T>
                  <T small muted>
                    {s.dogs.length ? s.dogs.map((d) => `${d.dog_name}${d.handover === 'apartment' ? ' (Wohnung)' : ''}`).join(', ') : 'Extra-Stopp'}
                  </T>
                  {etas[i] && !calculating && (
                    <T small muted>
                      Ankunft gegen {timeLabel(etas[i])} Uhr
                      {s.extra ? `, plus ${s.extra} Minuten für die Wohnung` : ''}
                    </T>
                  )}
                </Grow>
                <IconBtn icon="trash-outline" label={`${s.label} aus dieser Fahrt entfernen`} onPress={() => remove(s)} />
                <IconBtn icon="arrow-up" label={`${s.label} nach oben`} onPress={() => move(i, -1)} disabled={i === 0} />
                <IconBtn icon="arrow-down" label={`${s.label} nach unten`} onPress={() => move(i, 1)} disabled={i === plan.length - 1} />
              </Row>
              {s.dogs.length > 1 && (
                <Row wrap>
                  {s.dogs.map((d) => (
                    <Chip key={d.dog_id} title={`${d.dog_name}  ✕`} onPress={() => setSkipped([...skipped, d.dog_id])} />
                  ))}
                </Row>
              )}
            </Card>
          ))}
          {manual && (
            <Btn
              kind="ghost"
              title="Beste Reihenfolge neu vorschlagen"
              onPress={() => {
                setManual(false);
                order.current = null;
                calculate(group(), start, end, true);
              }}
            />
          )}
        </>
      )}
      {left.length > 0 && (
        <Card>
          <T bold>Heute nicht angefahren</T>
          <T small muted>
            Nur für diese Fahrt. Antippen nimmt den Hund wieder auf.
          </T>
          <Row wrap>
            {left.map((c) => (
              <Chip key={c.dog_id} title={`${c.dog_name}  +`} onPress={() => setSkipped(skipped.filter((id) => id !== c.dog_id))} />
            ))}
          </Row>
        </Card>
      )}
      <Btn kind="secondary" title="Eigene Adresse als Stopp" icon="add" onPress={() => setAdding('stop')} />
      {self.length > 0 && (
        <T small muted>
          Selbstabholung, nicht in der Route: {self.join(', ')}
        </T>
      )}
      {noStation.length > 0 && (
        <Card>
          <T bold>Ohne Station, nicht in der Route</T>
          <T>{noStation.join(', ')}</T>
          <T small muted>
            Station oder Wohnadresse beim Hund eintragen (Kunden), oder eine Station nur für diesen Tag in der Wochentabelle wählen.
          </T>
        </Card>
      )}
      <SwitchRow label="Testfahrt" hint="Kunden bekommen keine Nachricht und sehen nichts von der Fahrt." value={test} onChange={setTest} />
      <Btn big title={test ? 'Testfahrt starten' : 'Fahrt starten'} icon="play" onPress={startTrip} busy={busy} disabled={!isToday || !start || !end || plan.length === 0 || calculating} />
      {!isToday && (
        <T small muted center>
          Starten geht erst am Fahrtag.
        </T>
      )}
    </Screen>
      <AddressSheet
        visible={adding !== null}
        title={adding === 'end' ? 'Eigenes Ziel' : 'Extra-Stopp'}
        saved={points.filter((p) => p.is_custom)}
        onClose={() => setAdding(null)}
        onPick={picked}
      />
    </View>
  );
}

// ---------------------------------------------------------------- Fahrt

type Offer = Leg & { saved: number };

function Drive({ trip, stops, reload }: { trip: Trip; stops: RunStop[]; reload: () => Promise<void> }) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const wide = width > height && width > 560;
  const map = useRef<DriveMapHandle>(null);
  const [vehicle, setVehicle] = useState<Pt | null>(trip.start_lat != null ? { lat: trip.start_lat, lng: trip.start_lng! } : null);
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [offer, setOffer] = useState<Offer | null>(null);
  const [locationHint, setLocationHint] = useState('');
  const [adding, setAdding] = useState(false);
  const [places, setPlaces] = useState<Point[]>([]);
  const lastShift = useRef(0);

  const current = stops.find((s) => !s.arrived_at) ?? null;
  // Sind alle Stopps erledigt, fuehrt die Navigation noch zum Ziel
  const goal = trip.end_lat != null ? { id: 'end', lat: trip.end_lat, lng: trip.end_lng!, label: trip.end_label ?? 'Ziel' } : null;
  const currentRef = useRef(current);
  currentRef.current = current;
  const vehicleRef = useRef(vehicle);
  vehicleRef.current = vehicle;

  // Standort fuer die Ankunftszeiten (auch im Hintergrund), Display bleibt an, Querformat erlaubt
  useEffect(() => {
    startTracking(trip.id).then((r) => {
      if (r === 'denied') setLocationHint('Standort ist nicht erlaubt. Die Ankunftszeiten der Kunden sind dann nur geschätzt.');
      if (r === 'ok') askAlwaysLocationOnce();
    });
  }, [trip.id]);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    activateKeepAwakeAsync('huta-fahrt').catch(() => {});
    ScreenOrientation.unlockAsync().catch(() => {});
    return () => {
      deactivateKeepAwake('huta-fahrt').catch(() => {});
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    };
  }, []);

  // Eigene Position fuer Karte und Neuberechnung
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let sub: Location.LocationSubscription | undefined;
    let alive = true;
    Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 20, timeInterval: 5000 }, (p) =>
      setVehicle({ lat: p.coords.latitude, lng: p.coords.longitude }),
    )
      .then((s) => (alive ? (sub = s) : s.remove()))
      .catch(() => {});
    return () => {
      alive = false;
      sub?.remove();
    };
  }, []);

  // Ankunftszeit der naechsten Station weitergeben, wenn sie sich um mindestens eine Minute aendert
  const publishEta = useCallback(async (seconds: number, targetId?: string) => {
    const stop = currentRef.current;
    if (!stop) return;
    // Nach "Naechster Stopp" meldet die Navigation kurz noch die Restzeit zum alten Ziel (etwa 0):
    // nur Zeiten zum aktuellen Stopp annehmen, und nichts, was fuer die Entfernung unmoeglich ist
    if (targetId && targetId.split(':')[0] !== stop.id) return;
    const from = vehicleRef.current;
    if (from && stop.stations) {
      const km = distKm(from, stop.stations);
      if (km > 0.3 && seconds < (km / 120) * 3600) return;
    }
    const eta = Date.now() + seconds * 1000;
    if (Math.abs(eta - new Date(stop.eta).getTime()) < 60_000 || Date.now() - lastShift.current < 20_000) return;
    lastShift.current = Date.now();
    await supabase.rpc('shift_etas', { p_stop: stop.id, p_eta: new Date(eta).toISOString() });
  }, []);

  // Laufend die Strecke zum naechsten Stopp pruefen
  const stopId = current?.id;
  useEffect(() => {
    setOffer(null);
    if (!stopId) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    let seconds = 120;
    let ask = 1;
    let auto = 4;
    const check = async () => {
      const stop = currentRef.current;
      const from = vehicleRef.current;
      if (stop?.stations && from) {
        const remaining = await map.current?.remainingSeconds();
        const leg = await bestLeg(from, stop.stations);
        if (!alive) return;
        if (remaining != null && leg.routeToken) {
          const saved = Math.round((remaining - leg.seconds) / 60);
          if (saved >= auto) {
            if (await map.current?.applyRoute(leg.routeToken)) {
              setNotice(`Bessere Strecke gewählt, etwa ${saved} Minuten schneller.`);
              await publishEta(leg.seconds);
            }
          } else if (saved >= ask) {
            setOffer({ ...leg, saved });
          } else setOffer(null);
        } else if (remaining == null && Platform.OS !== 'web') {
          // ohne Navigation wenigstens die Ankunftszeit aktuell halten
          await publishEta(leg.seconds);
        }
      }
      if (alive) timer = setTimeout(check, seconds * 1000);
    };
    (async () => {
      const { data } = await supabase.from('app_settings').select('key, value').like('key', 'reroute_%');
      const get = (k: string, d: number) => Number(data?.find((x) => x.key === k)?.value) || d;
      seconds = Math.max(30, get('reroute_check_seconds', 120));
      ask = Math.max(1, get('reroute_ask_minutes', 1));
      auto = Math.max(ask, get('reroute_auto_minutes', 4));
      if (alive) timer = setTimeout(check, seconds * 1000);
    })();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [stopId, publishEta]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 12_000);
    return () => clearTimeout(t);
  }, [notice]);

  // Neuer Wohnungs-Wunsch waehrend der Fahrt: kurz hinweisen
  const requests = stops.flatMap((s) => s.trip_dogs.filter((d) => d.apartment_requested_at && !s.arrived_at).map((d) => `${d.dogs?.name} (${s.stations?.label})`));
  const known = useRef<string | null>(null);
  const requestKey = requests.join(', ');
  useEffect(() => {
    if (known.current !== null) {
      const fresh = requests.filter((r) => !known.current!.includes(r));
      if (fresh.length) {
        setNotice(`${trip.direction === 'morning' ? 'In der Wohnung abholen' : 'In die Wohnung bringen'}: ${fresh.join(', ')}`);
        // Die Wohnung ist ein neues Ziel: Zeiten mit der echten Strecke neu rechnen
        if (vehicleRef.current) recomputeEtas(trip.id, vehicleRef.current).then(reload).catch(() => {});
      }
    }
    known.current = requestKey;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  async function next() {
    if (!current) return;
    setBusy(true);
    try {
      const finished = await arriveStop(trip.id, current);
      if (finished) await stopTracking();
      if (finished && trip.is_test) notify('Testfahrt beendet', 'Die Kunden haben nichts davon mitbekommen.');
      await reload();
    } catch (e) {
      notify('Das hat nicht geklappt', e instanceof Error ? e.message : 'Bitte noch einmal tippen.');
    } finally {
      setBusy(false);
    }
  }

  async function accept() {
    if (!offer?.routeToken) return;
    if (await map.current?.applyRoute(offer.routeToken)) await publishEta(offer.seconds);
    else notify('Wechsel nicht möglich', 'Die Navigation bleibt auf der bisherigen Strecke.');
    setOffer(null);
  }

  async function end() {
    setMenu(false);
    const { error } = await supabase.rpc('finish_trip', { p_trip: trip.id });
    if (error) return notify('Fehler', error.message);
    await stopTracking();
    if (trip.is_test) notify('Testfahrt beendet', 'Die Kunden haben nichts davon mitbekommen.');
    await reload();
  }

  // Zeiten neu rechnen, nachdem sich die offenen Stopps geaendert haben
  async function replan() {
    await reload();
    const from = vehicleRef.current;
    if (from) await recomputeEtas(trip.id, from).then(reload).catch(() => {});
  }

  async function back() {
    setBusy(true);
    const { error } = await supabase.rpc('undo_arrive', { p_trip: trip.id });
    if (error) notify('Das hat nicht geklappt', error.message);
    else await replan();
    setBusy(false);
  }

  async function openAdd() {
    setMenu(false);
    setPlaces(await loadPlaces());
    // Erst das eine Fenster schliessen, dann das naechste oeffnen (sonst haengt iOS)
    setTimeout(() => setAdding(true), 400);
  }

  async function addStop(place: Place, nextUp: boolean) {
    setAdding(false);
    const { error } = await supabase.rpc('add_trip_stop', { p_trip: trip.id, p_station: place.id, p_next: nextUp });
    if (error) return notify('Das hat nicht geklappt', error.message);
    await replan();
  }

  async function removeStop(id: string) {
    const { error } = await supabase.from('trip_stops').delete().eq('id', id);
    if (error) return notify('Das hat nicht geklappt', error.message);
    await replan();
  }

  const dogs = current?.trip_dogs ?? [];
  const confirmed = dogs.filter(isConfirmed).length;
  const apartment = dogs.filter((d) => d.handover === 'apartment').length;
  const last = !!current && stops.filter((s) => !s.arrived_at).length === 1;
  // Mit dem Ort in der Kennung fuehrt die Navigation neu, wenn aus der Station die Wohnung wird
  const target = current?.stations ? { id: `${current.id}:${current.stations.lat},${current.stations.lng}`, ...current.stations } : current ? null : goal;
  const arrivedBefore = stops.some((s) => s.arrived_at);
  const sketch = stops.map((s, i) => ({
    lat: s.stations?.lat ?? 0,
    lng: s.stations?.lng ?? 0,
    label: s.stations?.label ?? '',
    number: i + 1,
    done: !!s.arrived_at,
    current: s.id === current?.id,
  }));
  if (goal) sketch.push({ lat: goal.lat, lng: goal.lng, label: `Ziel: ${goal.label}`, number: sketch.length + 1, done: false, current: !current });

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.bg, flexDirection: wide ? 'row' : 'column' }}>
      <View style={{ flex: 1 }}>
        <DriveMap ref={map} target={target} stops={sketch} vehicle={vehicle} onRemaining={publishEta} />
      </View>
      <View style={{ padding: 12, gap: 8, width: wide ? 340 : undefined, backgroundColor: colors.card, justifyContent: 'flex-end' }}>
        {trip.is_test && <T bold>Testfahrt: Die Kunden bekommen nichts.</T>}
        {notice !== '' && (
          <View style={{ backgroundColor: colors.primarySoft, borderRadius: 8, padding: 10 }}>
            <T bold>{notice}</T>
          </View>
        )}
        {offer && (
          <View style={{ backgroundColor: colors.primarySoft, borderRadius: 8, padding: 10, gap: 8 }}>
            <T bold>
              Andere Strecke ist {offer.saved} {offer.saved === 1 ? 'Minute' : 'Minuten'} schneller. Wechseln?
            </T>
            <Row>
              <Grow>
                <Btn title="Wechseln" onPress={accept} />
              </Grow>
              <Grow>
                <Btn kind="ghost" title="Bleiben" onPress={() => setOffer(null)} />
              </Grow>
            </Row>
          </View>
        )}
        {locationHint !== '' && <T small muted>{locationHint}</T>}
        {current ? (
          <>
            <Row>
              <Grow>
                <H2>{current.stations?.label}</H2>
                <T bold>
                  {dogs.length ? `${dogs.length} ${dogs.length === 1 ? 'Hund' : 'Hunde'}, ${confirmed} bestätigt` : 'Extra-Stopp'}
                  {apartment ? `, ${apartment} in die Wohnung` : ''}
                </T>
                <T small muted>
                  {dogs.map((d) => `${d.dogs?.name}${d.handover === 'apartment' ? ' (Wohnung)' : d.thumb_at ? ' (bestätigt)' : ''}`).join(', ')}
                </T>
                <HandoverNotes dogs={dogs} />
              </Grow>
              <View style={{ alignItems: 'flex-end' }}>
                <T small muted>
                  Ankunft
                </T>
                <H2>{timeLabel(current.eta)}</H2>
              </View>
              <IconBtn icon="menu" label="Alle Stopps und Fahrt beenden" onPress={() => setMenu(true)} />
            </Row>
            <Btn big title={last ? (goal ? 'Weiter zum Ziel' : 'Übergeben, Fahrt beenden') : 'Nächster Stopp'} icon="checkmark" onPress={next} busy={busy} />
          </>
        ) : (
          <>
            <Row>
              <Grow>
                <T small muted>
                  Alle Stopps erledigt, weiter zum Ziel
                </T>
                <H2>{goal?.label ?? 'Ziel'}</H2>
              </Grow>
              <IconBtn icon="menu" label="Alle Stopps und Fahrt beenden" onPress={() => setMenu(true)} />
            </Row>
            <Btn big title="Angekommen, Fahrt beenden" icon="flag" onPress={end} />
          </>
        )}
        {arrivedBefore && <Btn kind="ghost" title="Zurück zum letzten Stopp" icon="arrow-undo" onPress={back} disabled={busy} />}
      </View>

      <Sheet visible={menu} onClose={() => setMenu(false)} title="Alle Stopps">
        <StopList stops={stops} onRemove={removeStop} />
        <Btn kind="secondary" title="Eigene Adresse einfügen" icon="add" onPress={openAdd} />
        <Btn
          kind="danger"
          title="Fahrt abbrechen"
          onPress={() => confirmDialog('Fahrt beenden?', 'Der Countdown bei den Kunden verschwindet.', 'Beenden', end, true)}
        />
      </Sheet>
      <AddressSheet visible={adding} title="Extra-Stopp" askNext saved={places.filter((p) => p.is_custom)} onClose={() => setAdding(false)} onPick={addStop} />
    </SafeAreaView>
  );
}

// Hinweise zum Abholen und Bringen der Hunde an einem Stopp
function HandoverNotes({ dogs }: { dogs: RunStop['trip_dogs'] }) {
  return (
    <>
      {dogs
        .filter((d) => d.dogs?.handover_note)
        .map((d) => (
          <T key={d.id} bold>
            {d.dogs!.name}: {d.dogs!.handover_note}
          </T>
        ))}
    </>
  );
}

function StopList({ stops, onRemove }: { stops: RunStop[]; onRemove?: (id: string) => void }) {
  return (
    <>
      {stops.map((s, i) => (
        <Card key={s.id} style={{ opacity: s.arrived_at ? 0.55 : 1 }}>
          <Row>
            <Grow>
              <T bold>
                {i + 1}. {s.stations?.label}
              </T>
              <T small muted>
                {s.trip_dogs.length
                  ? s.trip_dogs.map((d) => `${d.dogs?.name}${d.handover === 'apartment' ? ' (Wohnung)' : d.thumb_at ? ' (bestätigt)' : ''}`).join(', ')
                  : 'Extra-Stopp'}
              </T>
              <HandoverNotes dogs={s.trip_dogs} />
            </Grow>
            <T small muted>
              {s.arrived_at ? `erledigt ${timeLabel(s.arrived_at)}` : `gegen ${timeLabel(s.eta)}`}
            </T>
            {onRemove && !s.arrived_at && s.trip_dogs.length === 0 && (
              <IconBtn icon="trash-outline" label={`${s.stations?.label} entfernen`} onPress={() => onRemove(s.id)} />
            )}
          </Row>
        </Card>
      ))}
    </>
  );
}

// ---------------------------------------------------------------- Zuschauen (jemand anderes faehrt)

function Watch({ trip, stops, reload }: { trip: Trip; stops: RunStop[]; reload: () => Promise<void> }) {
  const { session } = useAuth();
  const [driver, setDriver] = useState('');

  useEffect(() => {
    stopTrackingFor(trip.id);
    if (!trip.driver_id) return;
    supabase
      .from('profiles')
      .select('name, email')
      .eq('id', trip.driver_id)
      .maybeSingle()
      .then(({ data }) => setDriver(data?.name || data?.email || ''));
  }, [trip.id, trip.driver_id]);

  return (
    <Screen>
      <H2>{trip.is_test ? 'Die Testfahrt läuft' : 'Die Fahrt läuft'}</H2>
      <T muted>{driver ? `${driver} fährt gerade.` : 'Gerade fährt jemand anderes.'} Du siehst hier den Stand mit.</T>
      <Btn
        kind="secondary"
        title="Fahrt auf diesem Handy übernehmen"
        onPress={() =>
          confirmDialog('Fahrt übernehmen?', 'Dann liefert dieses Handy die Ankunftszeiten und führt die Navigation.', 'Übernehmen', async () => {
            const { error } = await supabase.from('trips').update({ driver_id: session!.user.id }).eq('id', trip.id);
            if (error) notify('Fehler', error.message);
            reload();
          })
        }
      />
      <StopList stops={stops} />
    </Screen>
  );
}

// ---------------------------------------------------------------- Beendet

function Done({ trip, stops, onAgain }: { trip: Trip; stops: RunStop[]; onAgain: () => void }) {
  const router = useRouter();
  const today = iso(new Date());
  const [toEnd, setToEnd] = useState(false);

  useEffect(() => {
    stopTrackingFor(trip.id);
  }, [trip.id]);

  if (toEnd && trip.end_lat != null) {
    const end = { id: 'end', lat: trip.end_lat, lng: trip.end_lng!, label: trip.end_label ?? 'Ziel' };
    return (
      <SafeAreaView edges={['bottom', 'left', 'right']} style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          <DriveMap target={end} stops={[{ ...end, current: true }]} vehicle={null} />
        </View>
        <View style={{ padding: 12 }}>
          <Btn big title="Angekommen" onPress={() => setToEnd(false)} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <Screen>
      <H2>Die Fahrt ist beendet</H2>
      {trip.day === today && <Btn kind="secondary" title="Neue Route planen" icon="add" onPress={onAgain} />}
      {trip.end_label && trip.day === today && <Btn title={`Zum Ziel navigieren: ${trip.end_label}`} icon="navigate" onPress={() => setToEnd(true)} />}
      {trip.direction === 'morning' && (
        <Btn kind="secondary" title="Weiter zur Nachmittagsfahrt" onPress={() => router.replace(`/trip?direction=afternoon&day=${trip.day}`)} />
      )}
      <Btn kind="ghost" title="Zur Tagesliste" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <StopList stops={stops} />
    </Screen>
  );
}
