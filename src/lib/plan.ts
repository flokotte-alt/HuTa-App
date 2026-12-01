// Wochenplan der Dienstleister: feste Tage plus Ausnahmen. Aenderungen werden erst am Handy gesammelt,
// dann mit "Speichern" fuer alle Dienstleister gesichert und je Woche fuer die Kunden veroeffentlicht.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

export type Status = 'registered' | 'cancelled_billed' | 'removed';

// Zeile aus plan_rows: w_ ist der gespeicherte Stand, pub_ der veroeffentlichte
export type PlanRow = {
  dog_id: string;
  day: string;
  draft: boolean;
  w_status: Status | null;
  w_station_id: string | null;
  w_station_id_afternoon: string | null;
  w_handover_morning: string | null;
  w_handover_afternoon: string | null;
  pub_status: Status | null;
  pub_station_id: string | null;
  pub_station_id_afternoon: string | null;
  pub_handover_morning: string | null;
  pub_handover_afternoon: string | null;
};
export type ViewRow = PlanRow & { unsaved: boolean };

export type Values = {
  status: Status;
  station_morning: string | null;
  station_afternoon: string | null;
  handover_morning: string | null;
  handover_afternoon: string | null;
};

// Noch nicht gespeichert. target null: zurueck zum veroeffentlichten Stand.
// base ist der gespeicherte Stand, auf dem die Aenderung aufbaut (damit niemand ungefragt ueberschrieben wird).
export type Change = { dog_id: string; day: string; target: Values | null; base: Values; published: Values };
export type Pending = Record<string, Change>;

export const keyOf = (dogId: string, day: string) => `${dogId}|${day}`;

const NONE: Values = { status: 'removed', station_morning: null, station_afternoon: null, handover_morning: null, handover_afternoon: null };

export const savedValues = (r: PlanRow | undefined): Values =>
  !r?.w_status || r.w_status === 'removed'
    ? NONE
    : {
        status: r.w_status,
        station_morning: r.w_station_id,
        station_afternoon: r.w_station_id_afternoon,
        handover_morning: r.w_handover_morning,
        handover_afternoon: r.w_handover_afternoon,
      };

const publishedValues = (r: PlanRow | undefined): Values =>
  !r?.pub_status || r.pub_status === 'removed'
    ? NONE
    : {
        status: r.pub_status,
        station_morning: r.pub_station_id,
        station_afternoon: r.pub_station_id_afternoon,
        handover_morning: r.pub_handover_morning,
        handover_afternoon: r.pub_handover_afternoon,
      };

const same = (a: Values, b: Values) =>
  a.status === b.status &&
  (a.status === 'removed' ||
    (a.station_morning === b.station_morning &&
      a.station_afternoon === b.station_afternoon &&
      a.handover_morning === b.handover_morning &&
      a.handover_afternoon === b.handover_afternoon));

// Eine Aenderung vormerken. Entspricht sie dem gespeicherten Stand, faellt die Vormerkung weg.
export function withChange(pending: Pending, server: PlanRow | undefined, dogId: string, day: string, target: Values | null): Pending {
  const key = keyOf(dogId, day);
  const next = { ...pending };
  const published = publishedValues(server);
  const saved = savedValues(server);
  if (same(target ?? published, saved)) delete next[key];
  else next[key] = { dog_id: dogId, day, target, base: pending[key]?.base ?? saved, published };
  return next;
}

// Gespeicherter Stand plus eigene Vormerkungen, so wie die Tabelle ihn zeigt
export function viewRows(rows: PlanRow[], pending: Pending): ViewRow[] {
  const result = new Map<string, ViewRow>(rows.map((r) => [keyOf(r.dog_id, r.day), { ...r, unsaved: false }]));
  for (const [key, c] of Object.entries(pending)) {
    const old = result.get(key);
    const v = c.target ?? (old ? publishedValues(old) : c.published);
    result.set(key, {
      dog_id: c.dog_id,
      day: c.day,
      draft: old?.draft ?? false,
      pub_status: old?.pub_status ?? null,
      pub_station_id: old?.pub_station_id ?? null,
      pub_station_id_afternoon: old?.pub_station_id_afternoon ?? null,
      pub_handover_morning: old?.pub_handover_morning ?? null,
      pub_handover_afternoon: old?.pub_handover_afternoon ?? null,
      w_status: v.status,
      w_station_id: v.station_morning,
      w_station_id_afternoon: v.station_afternoon,
      w_handover_morning: v.handover_morning,
      w_handover_afternoon: v.handover_afternoon,
      unsaved: true,
    });
  }
  return [...result.values()];
}

// Hat jemand anderes inzwischen dasselbe gespeichert, ist die eigene Vormerkung erledigt
export function dropDone(pending: Pending, rows: PlanRow[], days: string[]): Pending {
  const byKey = new Map(rows.map((r) => [keyOf(r.dog_id, r.day), r]));
  const done = Object.entries(pending).filter(([key, c]) => {
    if (!days.includes(c.day)) return false;
    const server = byKey.get(key);
    return same(c.target ?? publishedValues(server), savedValues(server));
  });
  if (!done.length) return pending;
  const next = { ...pending };
  for (const [key] of done) delete next[key];
  return next;
}

// Fuer die Datenbankfunktion save_plan
export const toSave = (c: Change) => ({ dog_id: c.dog_id, day: c.day, ...(c.target ?? { status: null }), base: c.base });

// Vormerkungen ueberleben einen Neustart der App (zum Beispiel durch ein Update)
export function usePending(userId: string | undefined) {
  const [pending, setPending] = useState<Pending>({});
  const ref = useRef<Pending>({});
  const storage = userId ? `huta:plan-pending:${userId}` : null;

  const update = useCallback(
    (change: (p: Pending) => Pending) => {
      const next = change(ref.current);
      if (next === ref.current) return;
      ref.current = next;
      setPending(next);
      if (storage) AsyncStorage.setItem(storage, JSON.stringify(next)).catch(() => {});
    },
    [storage],
  );

  useEffect(() => {
    if (!storage) return;
    AsyncStorage.getItem(storage)
      .then((raw) => {
        if (raw) update((p) => ({ ...(JSON.parse(raw) as Pending), ...p }));
      })
      .catch(() => {});
  }, [storage, update]);

  return { pending, pendingRef: ref, update };
}

// Steht der Hund an dem Tag in der Liste?
export const isPresent = (row: PlanRow | undefined) => row?.w_status === 'registered' || row?.w_status === 'cancelled_billed';

export type Rule = { dog_id: string; period: 'morning' | 'afternoon'; handover: string; station_id: string | null };
export type DayRule = Rule & { weekday: number };

// Feste Regeln, die an diesem Datum gelten: Abweichungen des Wochentags gehen vor (wie in der Datenbank)
export function rulesForDay(day: Date, rules: Rule[], dayRules: DayRule[]): Rule[] {
  const result = new Map(rules.map((r) => [`${r.dog_id}|${r.period}`, r]));
  for (const d of dayRules) {
    if (d.weekday !== day.getDay()) continue;
    const key = `${d.dog_id}|${d.period}`;
    result.set(key, { ...d, station_id: d.station_id ?? result.get(key)?.station_id ?? null });
  }
  return [...result.values()];
}
