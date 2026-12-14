// Feste Regeln eines Hundes. Nur hier aendern sich die Regeln, die Wochentabelle gilt immer fuer einzelne Tage.
import { useEffect, useRef, useState } from 'react';
import { notify, confirmDialog } from '@/lib/dialog';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Btn, Card, Chip, Divider, Dropdown, Field, H2, Row, Screen, Spinner, SwitchRow, T } from '@/components/ui';
import { geocode } from '@/lib/geo';
import { supabase } from '@/lib/supabase';
import { HANDOVER_LABEL, PERIOD_LABEL } from '@/lib/theme';

type Station = { id: string; label: string };
type Rule = { handover: 'station' | 'apartment' | 'self'; station_id: string | null };
type Period = 'morning' | 'afternoon';
// Abweichungen je Wochentag, Schluessel "3|morning"
type DayRules = Record<string, Rule>;
const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr'];
const WD_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag'];
const PERIODS = ['morning', 'afternoon'] as const;

export default function DogScreen() {
  const { id, customer } = useLocalSearchParams<{ id?: string; customer?: string }>();
  const router = useRouter();
  const [loading, setLoading] = useState(!!id);
  const [customerId, setCustomerId] = useState<string | null>(customer ?? null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [handoverNote, setHandoverNote] = useState('');
  const [apartmentButton, setApartmentButton] = useState(false);
  const [buttonOn, setButtonOn] = useState({ morning: true, afternoon: true });
  const [hasKey, setHasKey] = useState(false);
  const [bufferOn, setBufferOn] = useState(true);
  const [buffer, setBuffer] = useState('');
  const [standard, setStandard] = useState('5');
  const [active, setActive] = useState(true);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [morning, setMorning] = useState<Rule>({ handover: 'station', station_id: null });
  const [afternoon, setAfternoon] = useState<Rule>({ handover: 'station', station_id: null });
  const [dayRules, setDayRules] = useState<DayRules>({});
  const [openDay, setOpenDay] = useState<number | null>(null);
  const [stations, setStations] = useState<Station[]>([]);
  const [busy, setBusy] = useState(false);
  // Zuletzt gespeicherte Adresse mit Koordinaten: nur bei Aenderung neu suchen
  const saved = useRef<{ address: string; lat: number | null; lng: number | null }>({ address: '', lat: null, lng: null });
  const savedId = useRef(id);

  useEffect(() => {
    (async () => {
      const [s, set] = await Promise.all([
        supabase.from('stations').select('id, label').eq('archived', false).eq('is_home', false).eq('is_custom', false).order('label'),
        supabase.from('app_settings').select('value').eq('key', 'apartment_extra_minutes').maybeSingle(),
      ]);
      setStations((s.data as Station[]) ?? []);
      if (set.data) setStandard(set.data.value);
      if (!id) return;
      const [{ data: d }, { data: rules }, days] = await Promise.all([
        supabase.from('dogs').select('*').eq('id', id).maybeSingle(),
        supabase.from('dog_rules').select('*').eq('dog_id', id),
        supabase.from('dog_day_rules').select('*').eq('dog_id', id),
      ]);
      // Ohne vollstaendig geladene Regeln darf nicht gespeichert werden, sonst gingen Abweichungen verloren
      if (!d || !rules || days.error) return notify('Fehler', 'Der Hund konnte nicht geladen werden.');
      setCustomerId(d.customer_id);
      setName(d.name);
      setAddress(d.address ?? '');
      saved.current = { address: d.address ?? '', lat: d.home_lat, lng: d.home_lng };
      setNotes(d.notes ?? '');
      setHandoverNote(d.handover_note ?? '');
      setApartmentButton(d.apartment_allowed);
      setButtonOn({ morning: d.apartment_morning, afternoon: d.apartment_afternoon });
      setHasKey(d.has_key);
      setBufferOn(d.apartment_buffer_enabled);
      setBuffer(d.apartment_buffer_minutes == null ? '' : String(d.apartment_buffer_minutes));
      setActive(d.active);
      setWeekdays(d.weekdays ?? []);
      for (const r of rules) {
        const v: Rule = { handover: r.handover, station_id: r.station_id };
        if (r.period === 'morning') setMorning(v);
        else setAfternoon(v);
      }
      setDayRules(Object.fromEntries((days.data ?? []).map((r) => [`${r.weekday}|${r.period}`, { handover: r.handover, station_id: r.station_id }])));
      setLoading(false);
    })();
  }, [id]);

  // Koordinaten zur Wohnadresse. Ohne Koordinaten faehrt die Route die Wohnung nicht an.
  async function locate(text: string) {
    if (!text) return { lat: null, lng: null };
    if (text === saved.current.address && saved.current.lat != null) return { lat: saved.current.lat, lng: saved.current.lng };
    try {
      return (await geocode(text)) ?? { lat: null, lng: null };
    } catch {
      return { lat: null, lng: null };
    }
  }

  async function save() {
    if (!customerId) return;
    const minutes = buffer.trim() === '' ? null : Number(buffer);
    if (minutes !== null && (!Number.isInteger(minutes) || minutes < 0 || minutes > 120)) {
      return notify('Wohnungs-Puffer prüfen', 'Bitte eine Zahl von 0 bis 120 Minuten eingeben oder das Feld leer lassen.');
    }
    setBusy(true);
    const home = address.trim();
    const point = await locate(home);
    const payload = {
      customer_id: customerId,
      name: name.trim(),
      address: home || null,
      home_lat: point.lat,
      home_lng: point.lng,
      notes: notes.trim() || null,
      handover_note: handoverNote.trim() || null,
      apartment_allowed: apartmentButton,
      apartment_morning: buttonOn.morning,
      apartment_afternoon: buttonOn.afternoon,
      has_key: hasKey,
      apartment_buffer_enabled: bufferOn,
      apartment_buffer_minutes: minutes,
      active,
      weekdays: [...weekdays].sort(),
    };
    const result = savedId.current
      ? await supabase.from('dogs').update(payload).eq('id', savedId.current).select('id').single()
      : await supabase.from('dogs').insert(payload).select('id').single();
    if (result.error || !result.data) {
      setBusy(false);
      return notify('Fehler', result.error?.message ?? 'Unbekannter Fehler');
    }
    const dogId = result.data.id as string;
    // Scheitern die Regeln, legt ein zweites Speichern den Hund nicht doppelt an
    savedId.current = dogId;
    saved.current = { address: home, lat: point.lat, lng: point.lng };
    const clean = (r: Rule) => ({ handover: r.handover, station_id: r.handover === 'self' ? null : r.station_id });
    const rules = PERIODS.map((period) => ({ dog_id: dogId, period, ...clean(period === 'morning' ? morning : afternoon) }));
    const days = Object.entries(dayRules).map(([key, r]) => {
      const [weekday, period] = key.split('|');
      return { dog_id: dogId, weekday: Number(weekday), period, ...clean(r) };
    });
    let { error } = await supabase.from('dog_rules').upsert(rules, { onConflict: 'dog_id,period' });
    if (!error && days.length) ({ error } = await supabase.from('dog_day_rules').upsert(days, { onConflict: 'dog_id,weekday,period' }));
    // Entfernte Abweichungen loeschen
    for (let weekday = 1; weekday <= 5 && !error; weekday++) {
      for (const period of PERIODS) {
        if (error || dayRules[`${weekday}|${period}`]) continue;
        ({ error } = await supabase.from('dog_day_rules').delete().match({ dog_id: dogId, weekday, period }));
      }
    }
    setBusy(false);
    if (error) return notify('Fehler', error.message);
    if (home && point.lat == null) {
      notify('Gespeichert, Adresse nicht gefunden', 'Die Wohnung wird so nicht angefahren. Bitte die Adresse prüfen (Straße, Nummer, Ort) und erneut speichern.');
    }
    router.back();
  }

  const choices = (rule: Rule, set: (r: Rule) => void) => (
    <>
      <Dropdown
        label="Übergabe"
        value={rule.handover}
        options={(['station', 'apartment', 'self'] as const).map((h) => ({ value: h, title: HANDOVER_LABEL[h] }))}
        onChange={(h) => set({ ...rule, handover: h as Rule['handover'] })}
      />
      {rule.handover === 'apartment' && (
        <T small muted>
          {address.trim() ? `Angefahren wird die Wohnadresse: ${address.trim()}` : 'Bitte unten die Wohnadresse eintragen.'}
        </T>
      )}
      {rule.handover === 'station' && (
        <>
          <Dropdown
            label="Abholstation"
            value={rule.station_id ?? ''}
            options={[{ value: '', title: 'Keine Station' }, ...stations.map((s) => ({ value: s.id, title: s.label }))]}
            onChange={(id) => set({ ...rule, station_id: id || null })}
          />
          {!rule.station_id && (
            <T small muted>
              Ohne Station erscheint der Hund nicht in der Route.
            </T>
          )}
        </>
      )}
    </>
  );

  const ruleEditor = (period: Period, rule: Rule, set: (r: Rule) => void) => (
    <Card>
      <H2>{PERIOD_LABEL[period]}</H2>
      {choices(rule, set)}
    </Card>
  );

  const setDayRule = (key: string, rule: Rule | null) =>
    setDayRules((all) => {
      const next = { ...all };
      if (rule) next[key] = rule;
      else delete next[key];
      return next;
    });

  if (loading) return <Spinner />;

  // Waehlbar sind feste Tage und Tage, die schon eine Abweichung haben
  const different = (day: number) => PERIODS.some((p) => dayRules[`${day}|${p}`]);
  const dayChoices = [1, 2, 3, 4, 5].filter((d) => weekdays.includes(d) || different(d));

  return (
    <Screen>
      <Stack.Screen options={{ title: id ? name || 'Hund' : 'Neuer Hund' }} />
      <Field label="Name des Hundes" value={name} onChangeText={setName} autoCapitalize="words" />
      <H2>Feste Wochentage</H2>
      <Row wrap>
        {WD.map((w, i) => (
          <Chip
            key={w}
            title={w}
            active={weekdays.includes(i + 1)}
            onPress={() => setWeekdays(weekdays.includes(i + 1) ? weekdays.filter((x) => x !== i + 1) : [...weekdays, i + 1])}
          />
        ))}
      </Row>
      {ruleEditor('morning', morning, (r) => {
        setMorning(r);
        // Meist ist nachmittags dieselbe Station: vorbelegen, solange dort noch nichts gewaehlt ist
        if (r.station_id && !afternoon.station_id) setAfternoon({ ...afternoon, station_id: r.station_id });
      })}
      {ruleEditor('afternoon', afternoon, setAfternoon)}
      {dayChoices.length > 0 && (
        <Card>
          <H2>Abweichende Tage</H2>
          <T small muted>
            Nur nötig, wenn an einem Wochentag etwas anderes gilt als oben. * = hat eine Abweichung.
          </T>
          <Row wrap>
            {dayChoices.map((d) => (
              <Chip
                key={d}
                title={`${WD[d - 1]}${different(d) ? ' *' : ''}`}
                active={openDay === d}
                onPress={() => setOpenDay(openDay === d ? null : d)}
              />
            ))}
          </Row>
          {openDay !== null &&
            PERIODS.map((period) => {
              const key = `${openDay}|${period}`;
              const own = dayRules[key];
              const base = period === 'morning' ? morning : afternoon;
              return (
                <Card key={key}>
                  <Divider />
                  <T bold>
                    {WD_LONG[openDay - 1]}, {PERIOD_LABEL[period]}
                  </T>
                  <Row wrap>
                    <Chip title="Wie oben" active={!own} onPress={() => setDayRule(key, null)} />
                    <Chip title="Anders" active={!!own} onPress={() => setDayRule(key, own ?? { ...base })} />
                  </Row>
                  {own && choices(own, (r) => setDayRule(key, r))}
                </Card>
              );
            })}
        </Card>
      )}
      <Card>
        <SwitchRow
          label={'Wohnungs-Button anzeigen'}
          hint="Während der Fahrt: Bitte in die Wohnung bringen (morgens: abholen). Dann wird die Wohnadresse angefahren."
          value={apartmentButton}
          onChange={setApartmentButton}
        />
        {apartmentButton && (
          <Row wrap>
            {PERIODS.map((p) => (
              <Chip key={p} title={PERIOD_LABEL[p]} active={buttonOn[p]} onPress={() => setButtonOn({ ...buttonOn, [p]: !buttonOn[p] })} />
            ))}
          </Row>
        )}
        <SwitchRow label="Wir haben einen Schlüssel" value={hasKey} onChange={setHasKey} />
        <SwitchRow label="Wohnungs-Puffer zählt" hint="Zeit für Parkplatz, Wohnung und zurück zum Auto." value={bufferOn} onChange={setBufferOn} />
        {bufferOn && (
          <Field
            label={`Puffer in Minuten (leer = Standard, ${standard} Minuten)`}
            value={buffer}
            onChangeText={setBuffer}
            keyboardType="number-pad"
            placeholder={standard}
          />
        )}
      </Card>
      <Field label="Wohnadresse (nur für Dienstleister sichtbar)" value={address} onChangeText={setAddress} placeholder="Straße und Nummer, Ort" />
      <Field
        label="Hinweis zum Abholen und Bringen (Tagesliste und Navi)"
        value={handoverNote}
        onChangeText={setHandoverNote}
        placeholder="z. B. 6. Etage, linke Tür"
        maxLength={120}
      />
      <Field label="Notizen (nur für Dienstleister)" value={notes} onChangeText={setNotes} multiline />
      {id && (
        <Card>
          <SwitchRow label="Hund ist aktiv" hint="Ausgeschaltet erscheint er in keiner Liste mehr." value={active} onChange={setActive} />
        </Card>
      )}
      <Btn title="Speichern" onPress={save} busy={busy} disabled={!name.trim()} />
      <Btn kind="ghost" title="Abbrechen" onPress={() => router.back()} />
      {id && (
        <Btn
          kind="ghost"
          title="Hund löschen"
          onPress={() =>
            confirmDialog(`${name} endgültig löschen?`, 'Der Hund und sein Wochenplan werden gelöscht.', 'Endgültig löschen', async () => {
              const { error } = await supabase.from('dogs').delete().eq('id', id);
              if (error) return notify('Fehler', error.message);
              router.back();
            }, true)
          }
        />
      )}
    </Screen>
  );
}
