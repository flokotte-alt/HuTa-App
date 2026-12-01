// Auswahl zu einem Hund an einem Tag. Alles hier gilt nur fuer diesen Tag. Es wird erst vorgemerkt und
// mit "Speichern" auf der Startseite gesichert.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Btn, Chip, Divider, Row, Sheet, T } from './ui';
import { addDays, dayLabel, iso, mondayOf, parseIso, rangeLabel } from '@/lib/dates';
import { isPresent, savedValues, type Rule, type Values, type ViewRow } from '@/lib/plan';
import { HANDOVER_LABEL, PERIOD_LABEL, useTheme } from '@/lib/theme';

export type Station = { id: string; label: string };

export function DayEntrySheet({
  dog,
  day,
  row,
  rules,
  stations,
  vacation,
  closed,
  onDay,
  onEdit,
  onUndo,
  onMove,
  onClose,
}: {
  dog: { id: string; name: string; address: string | null; home_station_id: string | null };
  day: string;
  row: ViewRow | undefined;
  rules: Rule[];
  stations: Station[];
  vacation: { date_from: string; date_to: string } | undefined;
  closed: (day: string) => boolean;
  onDay: (day: string) => void;
  // null: zurueck zum veroeffentlichten Stand
  onEdit: (target: Values | null) => void;
  // ungespeicherte Aenderung zuruecknehmen
  onUndo: () => void;
  onMove: (toDay: string) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const [moving, setMoving] = useState(false);
  useEffect(() => setMoving(false), [dog.id, day]);

  const status = row?.w_status ?? null;
  const present = isPresent(row);
  const values = savedValues(row);
  const done = (action: () => void) => {
    action();
    onClose();
  };
  const set = (change: Partial<Values>) =>
    onEdit({ ...values, status: status === 'cancelled_billed' ? status : 'registered', ...change });

  const monday = mondayOf(parseIso(day));
  const targets = Array.from({ length: 28 }, (_, i) => addDays(monday, i))
    .filter((d) => d.getDay() !== 0 && d.getDay() !== 6)
    .map(iso)
    .filter((d) => d !== day && !closed(d));

  // Nur diese Woche als schnelle Wahl beim Hinzufuegen
  const week = Array.from({ length: 5 }, (_, i) => iso(addDays(monday, i)));

  return (
    <Sheet visible title={`${dog.name}, ${dayLabel(parseIso(day))}`} onClose={onClose}>
      {row?.unsaved ? (
        <View style={{ backgroundColor: colors.primarySoft, borderRadius: 8, padding: 10, gap: 8 }}>
          <T bold>Noch nicht gespeichert</T>
          <Btn kind="ghost" title="Diese Änderung zurücknehmen" onPress={() => done(onUndo)} />
        </View>
      ) : row?.draft ? (
        <View style={{ backgroundColor: colors.draftBg, borderRadius: 8, padding: 10, gap: 8 }}>
          <T bold color={colors.draftText}>
            Gespeichert, noch nicht veröffentlicht
          </T>
          <Btn kind="ghost" title="Zurück zum veröffentlichten Stand" onPress={() => done(() => onEdit(null))} />
        </View>
      ) : null}
      {closed(day) && <T bold>An diesem Tag ist geschlossen.</T>}
      {vacation && present && (
        <T color={colors.vacation} bold>
          Urlaub eingetragen: {rangeLabel(vacation.date_from, vacation.date_to)}. Zum Austragen "Kostenlos stornieren" wählen.
        </T>
      )}

      {!present && (
        <>
          <T muted>{dog.name} ist an diesem Tag nicht eingetragen.</T>
          <Row wrap>
            {week.map((d) => (
              <Chip key={d} title={dayLabel(parseIso(d))} active={d === day} onPress={() => onDay(d)} />
            ))}
          </Row>
          <Btn
            title={`Am ${dayLabel(parseIso(day))} hinzufügen`}
            icon="add"
            onPress={() => done(() => onEdit({ ...values, status: 'registered' }))}
          />
        </>
      )}

      {present && (
        <>
          <Btn kind="secondary" title="Auf anderen Tag verschieben" icon="swap-horizontal" onPress={() => setMoving(!moving)} />
          {moving && (
            <Row wrap>
              {targets.map((d) => (
                <Chip key={d} title={dayLabel(parseIso(d))} onPress={() => done(() => onMove(d))} />
              ))}
            </Row>
          )}
          <Btn
            kind="secondary"
            title="Kostenlos stornieren (verschwindet)"
            icon="close"
            onPress={() => done(() => onEdit({ ...values, status: 'removed' }))}
          />
          {status === 'cancelled_billed' ? (
            <Btn
              kind="secondary"
              title="Doch dabei (Absage zurücknehmen)"
              icon="checkmark"
              onPress={() => done(() => onEdit({ ...values, status: 'registered' }))}
            />
          ) : (
            <Btn
              kind="secondary"
              title="Abgesagt, wird berechnet (bleibt grau)"
              icon="remove-circle-outline"
              onPress={() => done(() => onEdit({ ...values, status: 'cancelled_billed' }))}
            />
          )}
          <Divider />
          <T bold>Nur für diesen Tag</T>
          {(['morning', 'afternoon'] as const).map((period) => {
            const rule = rules.find((r) => r.dog_id === dog.id && r.period === period);
            const stationKey = period === 'morning' ? 'station_morning' : 'station_afternoon';
            const handoverKey = period === 'morning' ? 'handover_morning' : 'handover_afternoon';
            const handover = values[handoverKey] ?? rule?.handover ?? 'station';
            const ruleStation = stations.find((s) => s.id === rule?.station_id)?.label ?? 'keine Station';
            return (
              <View key={period} style={{ gap: 8 }}>
                <T bold>{PERIOD_LABEL[period]}</T>
                <T small muted>
                  Übergabe
                </T>
                <Row wrap>
                  <Chip
                    title={`Regel (${HANDOVER_LABEL[rule?.handover ?? 'station']})`}
                    active={!values[handoverKey]}
                    onPress={() => set({ [handoverKey]: null })}
                  />
                  {(['station', 'apartment', 'self'] as const).map((h) => (
                    <Chip key={h} title={HANDOVER_LABEL[h]} active={values[handoverKey] === h} onPress={() => set({ [handoverKey]: h })} />
                  ))}
                </Row>
                {handover === 'apartment' && dog.home_station_id && (
                  <T small muted>
                    Angefahren wird die Wohnung: {dog.address}
                  </T>
                )}
                {handover !== 'self' && !(handover === 'apartment' && dog.home_station_id) && (
                  <>
                    <T small muted>
                      Station
                    </T>
                    <Row wrap>
                      <Chip title={`Regel (${ruleStation})`} active={!values[stationKey]} onPress={() => set({ [stationKey]: null })} />
                      {stations.map((s) => (
                        <Chip key={s.id} title={s.label} active={values[stationKey] === s.id} onPress={() => set({ [stationKey]: s.id })} />
                      ))}
                    </Row>
                  </>
                )}
              </View>
            );
          })}
          <Btn title="Fertig" onPress={onClose} />
        </>
      )}
    </Sheet>
  );
}
